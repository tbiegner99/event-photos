import { HTTPStatus } from '../../utils/constants';
import { PhotosService } from './PhotosService';
import { Response, NextFunction } from 'express';
import { SessionRequest } from 'supertokens-node/framework/express';

import { PhotosMapper } from './PhotosMapper';
import supertokens from 'supertokens-node';
import UserMetadata from 'supertokens-node/recipe/usermetadata';
import { CommonFilter, PageInfo } from 'models/types';
import dayjs from 'dayjs';
import { PhotoFilter } from './models';
import { FoldersService } from '../folders/FoldersService';
import { parseStartUpload } from './uploads';

export class PhotosController {
  constructor(
    private eventsService: PhotosService,
    private foldersService: FoldersService
  ) {}

  async getUniqueTags(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const tags = await this.eventsService.getUniqueTags(eventId);
    res.status(HTTPStatus.OK).send(tags);
  }
  async getUniquePeople(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const people = await this.eventsService.getUniquePeople(eventId);
    res.status(HTTPStatus.OK).send(people);
  }
  async getUniqueAuthors(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const authors = await this.eventsService.getUniqueAuthors(eventId);
    res.status(HTTPStatus.OK).send(authors);
  }

  async deletePhoto(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId, photoId } = req.params;
    await this.eventsService.deletePhotos(eventId, [photoId]);
    res.sendStatus(HTTPStatus.OK);
  }
  async bulkDeletePhotos(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
    await this.eventsService.deletePhotos(eventId, photoIds);
    res.sendStatus(HTTPStatus.OK);
  }
  async searchPhotos(req: SessionRequest, res: Response, next: NextFunction) {
    const { page: qPage, limit, type, endDate, startDate, tag, author, folderId } = req.query;
    const { eventId } = req.params;
    const filter: PhotoFilter = {
      endDate: Boolean(endDate) ? dayjs(endDate as string).toISOString() : undefined,
      startDate: Boolean(startDate) ? dayjs(startDate as string).toISOString() : undefined,
      eventId,
      type: type as 'image' | 'video',
      role: 'event',
      tag: Boolean(tag) ? (tag as string) : undefined,
      author: Boolean(author) ? (author as string) : undefined,
      folderId: Boolean(folderId) ? (folderId as string) : undefined,
    };
    const pageSize = parseInt((limit as string) || '50', 10);
    const page = parseInt((qPage as string) || '0', 10);
    const pageInfo: PageInfo = {
      pageSize: Number.isNaN(pageSize) ? 50 : pageSize,
      page: Number.isNaN(page) ? 0 : page,
    };
    const result = await this.eventsService.getAllPhotos(filter, pageInfo);
    res.status(HTTPStatus.OK).send(result);
  }

  async downloadPhotosZip(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="event-${eventId}-photos.zip"`);
    await this.eventsService.streamPhotosZip(eventId, res);
  }
  async downloadSelectedPhotosZip(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="event-${eventId}-photos.zip"`);
    await this.eventsService.streamSelectedPhotosZip(eventId, photoIds, res);
  }
  async bulkAddTags(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
    const tags: string[] = Array.isArray(req.body?.tags) ? req.body.tags : [];
    await this.eventsService.bulkAddTags(eventId, photoIds, tags);
    res.sendStatus(HTTPStatus.OK);
  }
  async bulkUpdateAuthor(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
    const authorName: string = req.body?.authorName || '';
    await this.eventsService.bulkUpdateAuthor(eventId, photoIds, authorName);
    res.sendStatus(HTTPStatus.OK);
  }
  async loadPhoto(req: SessionRequest, res: Response, next: NextFunction) {
    const photoId = req.params.photoId;
    const photo = await this.eventsService.loadPhoto(photoId, {
      loadThumbnail: false,
    });

    res.set('Content-Type', photo.contentType).status(HTTPStatus.OK).send(photo.photoData);
  }
  async loadThumbnail(req: SessionRequest, res: Response, next: NextFunction) {
    const photoId = req.params.photoId;
    const photo = await this.eventsService.loadPhoto(photoId, {
      loadThumbnail: true,
    });

    res.set('Content-Type', photo.contentType).status(HTTPStatus.OK).send(photo.photoData);
  }
  async addPhoto(req: SessionRequest, res: Response, next: NextFunction) {
    const mapper = new PhotosMapper();

    const userId = req.session?.getUserId();
    let photo = mapper.fromRequestBody(req);
    if (!photo.author && userId) {
      let userInfo = await UserMetadata.getUserMetadata(userId);
      photo = {
        ...photo,
        author: userId,
        authorName: `${userInfo?.metadata.first_name || ''} ${userInfo?.metadata.last_name || ''}`,
      };
    }
    await this.eventsService.addPhoto(photo);
    if (photo.folderId) {
      await this.foldersService.assignPhotosToFolder(photo.folderId, [photo.photoId]);
    }
    res.sendStatus(HTTPStatus.CREATED);
  }
  /** Step 1 of a resumable upload: register the photo and get a session to send the bytes to. */
  async startUpload(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId } = req.params;
    const body = parseStartUpload(req.body);
    const userId = req.session?.getUserId();
    if (!body.author && userId) {
      const userInfo = await UserMetadata.getUserMetadata(userId);
      body.author = userId;
      body.authorName = `${userInfo?.metadata.first_name || ''} ${userInfo?.metadata.last_name || ''}`;
    }
    const result = await this.eventsService.startUpload(eventId, body, req.get('origin'));
    res.status(HTTPStatus.OK).send(result);
  }

  /** Step 3: the bytes are in the bucket; verify, thumbnail and publish. Safe to call twice. */
  async completeUpload(req: SessionRequest, res: Response, next: NextFunction) {
    const { eventId, photoId } = req.params;
    const folderId = typeof req.body?.folderId === 'string' ? req.body.folderId : undefined;
    await this.eventsService.completeUpload(eventId, photoId);
    if (folderId) {
      await this.foldersService.assignPhotosToFolder(folderId, [photoId]);
    }
    res.status(HTTPStatus.OK).send({ photoId, status: 'complete' });
  }

  async batchAddPhoto(req: SessionRequest, res: Response, next: NextFunction) {}
  async updatePhoto(req: SessionRequest, res: Response, next: NextFunction) {}
}
