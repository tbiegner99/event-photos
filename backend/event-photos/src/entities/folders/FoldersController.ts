import { HTTPStatus } from '../../utils/constants';
import { FoldersService } from './FoldersService';
import { Response, NextFunction } from 'express';
import { SessionRequest } from 'supertokens-node/framework/express';
import {
  AnonymousFolderCreationNotAllowedError,
  DuplicateFolderNameError,
  FoldersNotEnabledError,
} from './errors';
import { PageInfo } from '../../models/types';
import { FolderQueryOptions, FolderSortField, SortDirection } from './models';

const VALID_SORT_FIELDS: FolderSortField[] = ['name', 'createdDate'];

export class FoldersController {
  constructor(private foldersService: FoldersService) {}

  async getFolders(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { eventId } = req.params;
      const { page: qPage, limit, name, sortField, sortDirection } = req.query;
      const pageSize = parseInt((limit as string) || '25', 10);
      const page = parseInt((qPage as string) || '0', 10);
      const pageInfo: PageInfo = {
        pageSize: Number.isNaN(pageSize) ? 25 : pageSize,
        page: Number.isNaN(page) ? 0 : page,
      };
      const options: FolderQueryOptions = {
        name: Boolean(name) ? (name as string) : undefined,
        sortField: VALID_SORT_FIELDS.includes(sortField as FolderSortField)
          ? (sortField as FolderSortField)
          : undefined,
        sortDirection: sortDirection === 'desc' ? ('desc' as SortDirection) : undefined,
      };
      const folders = await this.foldersService.getFolders(eventId, pageInfo, options);
      res.status(HTTPStatus.OK).send(folders);
    } catch (e) {
      next(e);
    }
  }

  async createFolder(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { eventId } = req.params;
      const { name } = req.body;
      const folder = await this.foldersService.createFolder(eventId, name);
      res.status(HTTPStatus.CREATED).send(folder);
    } catch (e) {
      if (e instanceof DuplicateFolderNameError) {
        res.status(HTTPStatus.CONFLICT).send({ message: e.message });
        return;
      }
      next(e);
    }
  }

  async updateFolder(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { folderId } = req.params;
      const { name } = req.body;
      const folder = await this.foldersService.updateFolder(folderId, name);
      res.status(HTTPStatus.OK).send(folder);
    } catch (e) {
      if (e instanceof DuplicateFolderNameError) {
        res.status(HTTPStatus.CONFLICT).send({ message: e.message });
        return;
      }
      next(e);
    }
  }

  async deleteFolder(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { folderId } = req.params;
      await this.foldersService.deleteFolder(folderId);
      res.sendStatus(HTTPStatus.OK);
    } catch (e) {
      next(e);
    }
  }

  async assignPhotosToFolder(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
      const { folderId } = req.body;
      await this.foldersService.assignPhotosToFolder(folderId, photoIds);
      res.sendStatus(HTTPStatus.OK);
    } catch (e) {
      next(e);
    }
  }

  async unassignPhotos(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const photoIds: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds : [];
      await this.foldersService.unassignPhotos(photoIds);
      res.sendStatus(HTTPStatus.OK);
    } catch (e) {
      next(e);
    }
  }

  async getFoldersPublic(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { eventId } = req.params;
      const folders = await this.foldersService.getFoldersIfEnabled(eventId);
      res.status(HTTPStatus.OK).send(folders);
    } catch (e) {
      next(e);
    }
  }

  async createFolderPublic(req: SessionRequest, res: Response, next: NextFunction) {
    try {
      const { eventId } = req.params;
      const { name } = req.body;
      const folder = await this.foldersService.createFolderIfAllowed(eventId, name);
      res.status(HTTPStatus.CREATED).send(folder);
    } catch (e) {
      if (e instanceof DuplicateFolderNameError) {
        res.status(HTTPStatus.CONFLICT).send({ message: e.message });
        return;
      }
      if (
        e instanceof FoldersNotEnabledError ||
        e instanceof AnonymousFolderCreationNotAllowedError
      ) {
        res.status(HTTPStatus.FORBIDDEN).send({ message: e.message });
        return;
      }
      next(e);
    }
  }
}
