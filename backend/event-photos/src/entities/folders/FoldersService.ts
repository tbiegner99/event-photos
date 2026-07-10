import { FoldersDatasource } from './FoldersDatasource';
import { Folder, FolderQueryOptions } from './models';
import { PageInfo, PageResult } from '../../models/types';
import { EventsDatasource } from '../events';
import { AnonymousFolderCreationNotAllowedError, FoldersNotEnabledError } from './errors';

export class FoldersService {
  constructor(
    private datasource: FoldersDatasource,
    private eventsDatasource: EventsDatasource
  ) {}

  async createFolder(eventId: string, name: string): Promise<Folder> {
    if (!name || name.trim().length === 0) {
      throw new Error('Folder name is required');
    }
    return this.datasource.createFolder(eventId, name);
  }

  async getFoldersIfEnabled(eventId: string): Promise<Folder[]> {
    const event = await this.eventsDatasource.getEventById(eventId);
    if (!event?.config?.foldersEnabled) {
      return [];
    }
    const result = await this.datasource.getFolders(eventId, { page: 0, pageSize: 500 });
    return result.data;
  }

  async createFolderIfAllowed(eventId: string, name: string): Promise<Folder> {
    if (!name || name.trim().length === 0) {
      throw new Error('Folder name is required');
    }
    const event = await this.eventsDatasource.getEventById(eventId);
    if (!event?.config?.foldersEnabled) {
      throw new FoldersNotEnabledError();
    }
    if (!event.config?.allowAnonymousFolderCreation) {
      throw new AnonymousFolderCreationNotAllowedError();
    }
    return this.datasource.createFolder(eventId, name);
  }

  async updateFolder(folderId: string, name: string): Promise<Folder> {
    if (!name || name.trim().length === 0) {
      throw new Error('Folder name is required');
    }
    return this.datasource.updateFolder(folderId, name);
  }

  async deleteFolder(folderId: string): Promise<void> {
    return this.datasource.deleteFolder(folderId);
  }

  async getFolders(
    eventId: string,
    pageInfo: PageInfo,
    options?: FolderQueryOptions
  ): Promise<PageResult<Folder>> {
    return this.datasource.getFolders(eventId, pageInfo, options);
  }

  async assignPhotosToFolder(folderId: string, photoIds: string[]): Promise<void> {
    return this.datasource.assignPhotosToFolder(folderId, photoIds);
  }

  async unassignPhotos(photoIds: string[]): Promise<void> {
    return this.datasource.unassignPhotos(photoIds);
  }

  async getFolderIdsForPhotos(photoIds: string[]): Promise<Record<string, string>> {
    return this.datasource.getFolderIdsForPhotos(photoIds);
  }
}
