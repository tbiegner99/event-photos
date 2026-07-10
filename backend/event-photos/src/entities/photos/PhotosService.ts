import { CommonFilter, PageInfo } from 'models/types';
import { Photo, PhotoFilter } from './models';
import { PhotosDatsource } from './PhotosDatasource';
import archiver from 'archiver';
import { Writable } from 'stream';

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
  constructor(private datasource: PhotosDatsource) {}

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
