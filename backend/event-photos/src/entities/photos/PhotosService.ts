import { CommonFilter, PageInfo } from 'models/types';
import { Photo, PhotoFilter } from './models';
import { PhotosDatsource } from './PhotosDatasource';
import archiver from 'archiver';
import { Writable } from 'stream';
import dayjs from 'dayjs';
import { EventsDatasource } from '../events';
import { HTTPStatus } from '../../utils/constants';
import { HttpError } from '../../utils/HttpError';
import {
  kindOfContentType,
  sniffMediaKind,
  StartUploadRequest,
  UPLOAD_CHUNK_BYTES,
} from './uploads';

export interface StartUploadResult {
  photoId: string;
  status: 'pending' | 'complete';
  /** GCS resumable session the client PUTs the file to; absent once the photo is complete */
  uploadUrl?: string;
  chunkSize?: number;
}

const EXTENSIONS_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

export class PhotosService {
  constructor(
    private datasource: PhotosDatsource,
    private eventsDatasource?: EventsDatasource
  ) {}

  /**
   * Registers an upload and hands back a resumable session. Idempotent on photoId: repeating the
   * call returns the same session while pending, or `complete` once the photo is done.
   */
  async startUpload(
    eventId: string,
    request: StartUploadRequest,
    origin?: string
  ): Promise<StartUploadResult> {
    const event = await this.eventsDatasource?.getEventById(eventId);
    if (!event) {
      throw new HttpError(HTTPStatus.NOT_FOUND, 'Event not found');
    }
    const now = dayjs().toISOString();
    const row = await this.datasource.createPendingUpload({
      photoId: request.photoId,
      eventId,
      role: 'event',
      name: request.name || request.photoId,
      size: request.size,
      contentType: request.contentType,
      author: request.author || undefined,
      authorName: request.authorName || undefined,
      metadata: request.metadata,
      created: now,
      lastModified: now,
    });
    if (row.photo.eventId !== eventId) {
      throw new HttpError(HTTPStatus.CONFLICT, 'That photo id is already in use');
    }
    if (row.status === 'complete') {
      return { photoId: row.photo.photoId, status: 'complete' };
    }
    let uri = request.restart ? null : row.uploadSessionUri;
    if (!uri) {
      const created = await this.datasource.createUploadSession(row.photo, origin);
      if (request.restart) {
        await this.datasource.clearUploadSession(row.photo.photoId);
      }
      uri = await this.datasource.saveUploadSessionUri(row.photo.photoId, created);
    }
    return {
      photoId: row.photo.photoId,
      status: 'pending',
      uploadUrl: uri,
      chunkSize: UPLOAD_CHUNK_BYTES,
    };
  }

  /**
   * Verifies the uploaded object, makes its thumbnail and publishes the photo. Idempotent: calling
   * it again for a completed photo does nothing.
   */
  async completeUpload(eventId: string, photoId: string): Promise<Photo> {
    const row = await this.datasource.getUploadRow(photoId);
    if (!row || row.photo.eventId !== eventId) {
      throw new HttpError(HTTPStatus.NOT_FOUND, 'Upload not found');
    }
    const photo = row.photo;
    if (row.status === 'complete') {
      return photo;
    }
    const path = PhotosDatsource.objectPath(photo);
    const info = await this.datasource.getObjectInfo(path);
    if (!info) {
      throw new HttpError(HTTPStatus.CONFLICT, 'The upload is not finished yet');
    }
    const reject = async (message: string) => {
      // drop the bad object and its session so the client can start over
      await this.datasource.deleteObject(path);
      await this.datasource.clearUploadSession(photoId);
      throw new HttpError(HTTPStatus.BAD_REQUEST, message);
    };
    if (info.size !== photo.size) {
      await reject('The uploaded file does not match its declared size');
    }
    const kind = kindOfContentType(photo.contentType);
    if (sniffMediaKind(await this.datasource.readObjectHead(path)) !== kind) {
      await reject(`The uploaded file is not a valid ${kind}`);
    }
    await this.createThumbnail(photo, path, kind);
    await this.datasource.markUploadComplete(photoId, info.size);
    return { ...photo };
  }

  /** A missing thumbnail must never fail an upload, so any error falls back to a placeholder. */
  private async createThumbnail(photo: Photo, path: string, kind: 'image' | 'video') {
    try {
      if (kind === 'video') {
        const url = await this.datasource.createSignedReadUrl(path);
        const gif = await this.datasource.generateVideoThumbnailFromUrl(url);
        await this.datasource.saveThumbnail(photo, gif, 'image/gif');
      } else {
        const data = await this.datasource.downloadObject(path);
        const thumb = await this.datasource.generatePhotoThumbnail(data);
        await this.datasource.saveThumbnail(photo, thumb, 'image/jpeg');
      }
    } catch (err) {
      console.error(`Thumbnail failed for ${photo.photoId}; using placeholder`, err);
      await this.datasource.saveThumbnail(
        photo,
        await this.datasource.placeholderThumbnail(),
        'image/jpeg'
      );
    }
  }

  async streamPhotosZip(eventId: string, output: Writable): Promise<void> {
    const photos = await this.datasource.getAllPhotosForEvent(eventId);
    await this.buildPhotosZip(photos, output);
  }

  async streamSelectedPhotosZip(
    eventId: string,
    photoIds: string[],
    output: Writable
  ): Promise<void> {
    const photos = await this.datasource.getPhotosByIds(eventId, photoIds);
    await this.buildPhotosZip(photos, output);
  }

  private async buildPhotosZip(photos: Photo[], output: Writable): Promise<void> {
    const archive = archiver('zip', { zlib: { level: 9 } });
    let archiveError: Error | null = null;
    archive.on('error', (err) => {
      archiveError = err;
    });
    archive.on('warning', (err) => {
      console.warn('Archive warning while building photos zip', err);
    });
    archive.pipe(output);

    const usedNames = new Set<string>();
    for (const photo of photos) {
      if (archiveError) {
        break;
      }
      const objectPath = `events/${photo.eventId}/${photo.role}/photos/${photo.photoId}`;
      const [exists] = await this.datasource.photoObjectExists(objectPath);
      if (!exists) {
        console.warn('Skipping missing photo object while building zip', objectPath);
        continue;
      }
      const extension = EXTENSIONS_BY_CONTENT_TYPE[photo.contentType];
      const baseName = photo.name || photo.photoId;
      const hasExistingExtension = /\.[a-zA-Z0-9]{2,4}$/.test(baseName);
      let fileName = extension && !hasExistingExtension ? `${baseName}.${extension}` : baseName;
      if (usedNames.has(fileName)) {
        fileName = `${photo.photoId}-${fileName}`;
      }
      usedNames.add(fileName);
      const readStream = this.datasource.getPhotoReadStream({
        eventId: photo.eventId,
        photoId: photo.photoId,
        role: photo.role,
      });
      readStream.on('error', (err) => {
        console.warn('Read stream error while building zip, skipping', objectPath, err);
      });
      archive.append(readStream, { name: fileName });
    }

    if (archiveError) {
      throw archiveError;
    }

    await archive.finalize();
  }

  async addPhoto(photo: Photo) {
    return this.datasource.upsertPhoto(photo);
  }
  async getAllPhotos(filter: PhotoFilter, pageInfo: PageInfo) {
    return this.datasource.getPhotos(filter, pageInfo);
  }

  async getUniqueTags(eventId: string) {
    return this.datasource.getUniqueTags(eventId);
  }

  async getUniquePeople(eventId: string) {
    return this.datasource.getUniquePeople(eventId);
  }

  async getUniqueAuthors(eventId: string) {
    return this.datasource.getUniqueAuthors(eventId);
  }

  async bulkAddTags(eventId: string, photoIds: string[], tags: string[]) {
    return this.datasource.bulkAddTags(eventId, photoIds, tags);
  }

  async bulkUpdateAuthor(eventId: string, photoIds: string[], authorName: string) {
    return this.datasource.bulkUpdateAuthor(eventId, photoIds, authorName);
  }

  async deletePhotos(eventId: string, photoIds: string[]) {
    return this.datasource.deletePhotos(eventId, photoIds);
  }

  async loadPhoto(
    photoId: string,
    options: {
      loadThumbnail: boolean;
    } = { loadThumbnail: true }
  ) {
    const metadata = await this.datasource.getPhotoById(photoId);

    let photoData = await this.datasource.loadPhotoData({
      eventId: metadata.eventId,
      photoId: metadata.photoId,
      role: metadata.role,
      isThumbnail: options.loadThumbnail,
    });

    return { ...metadata, photoData };
  }
}
