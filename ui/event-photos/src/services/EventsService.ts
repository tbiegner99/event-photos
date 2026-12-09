import { UploadNetworkState } from '../uploads/resumableUpload';
import { EventsDatasource } from '../datasources/events/EventsDatasource';
import { PhotosDatasource } from '../datasources/photos/PhotosDatasource';
import { FoldersDatasource } from '../datasources/folders/FoldersDatasource';
import { EventData } from '../models/Event';
import { PageInfo } from '../models/Pagination';
import { Photo, PhotoFilters } from '../models/Photo';
import { FolderQueryOptions } from '../models/Folder';

export class EventsService {
    constructor(
        private eventsDatasource: EventsDatasource,
        private photosDatasource: PhotosDatasource,
        private foldersDatasource: FoldersDatasource
    ) {}

    async getEventById(eventId: string) {
        return this.eventsDatasource.getEventById(eventId);
    }

    async getUniquePeople(eventId: string) {
        return this.photosDatasource.getUniquePeople(eventId);
    }

    async getUniqueTags(eventId: string) {
        return this.photosDatasource.getUniqueTags(eventId);
    }

    async getUniqueAuthors(eventId: string) {
        return this.photosDatasource.getUniqueAuthors(eventId);
    }

    async addEvent(event: EventData) {
        if (event.heroImage) {
            await this.photosDatasource.addPhoto(event.heroImage!);
        }
        await this.eventsDatasource.addEvent({
            ...event,
            heroImageId: event.heroImage?.photoId || event.heroImageId || ''
        });
    }

    async loadEvents() {
        return this.eventsDatasource.loadEvents();
    }

    async loadEventPhotos(eventId: string, pageInfo: PageInfo, filters: PhotoFilters) {
        return this.photosDatasource.getPhotos({ ...filters, eventId }, pageInfo);
    }

    async downloadPhotosZip(eventId: string) {
        return this.photosDatasource.downloadPhotosZip(eventId);
    }

    async downloadSelectedPhotosZip(eventId: string, photoIds: string[]) {
        return this.photosDatasource.downloadSelectedPhotosZip(eventId, photoIds);
    }

    async bulkAddTags(eventId: string, photoIds: string[], tags: string[]) {
        return this.photosDatasource.bulkAddTags(eventId, photoIds, tags);
    }

    async bulkUpdateAuthor(eventId: string, photoIds: string[], authorName: string) {
        return this.photosDatasource.bulkUpdateAuthor(eventId, photoIds, authorName);
    }

    async bulkDeletePhotos(eventId: string, photoIds: string[]) {
        return this.photosDatasource.bulkDeletePhotos(eventId, photoIds);
    }

    async uploadPhoto(
        photo: Photo,
        onProgress?: (loaded: number, total: number) => void,
        signal?: AbortSignal,
        onNetworkState?: (state: UploadNetworkState) => void
    ) {
        await this.photosDatasource.uploadPhoto(photo, { onProgress, signal, onNetworkState });
    }
    async updatePhoto(photo: Photo) {
        await this.photosDatasource.addPhoto(photo);
    }

    async getFolders(eventId: string, pageInfo: PageInfo, options?: FolderQueryOptions) {
        return this.foldersDatasource.getFolders(eventId, pageInfo, options);
    }

    async createFolder(eventId: string, name: string) {
        return this.foldersDatasource.createFolder(eventId, name);
    }

    async updateFolder(eventId: string, folderId: string, name: string) {
        return this.foldersDatasource.updateFolder(eventId, folderId, name);
    }

    async deleteFolder(eventId: string, folderId: string) {
        return this.foldersDatasource.deleteFolder(eventId, folderId);
    }

    async assignPhotosToFolder(eventId: string, photoIds: string[], folderId: string) {
        return this.foldersDatasource.assignPhotosToFolder(eventId, photoIds, folderId);
    }

    async unassignPhotosFromFolder(eventId: string, photoIds: string[]) {
        return this.foldersDatasource.unassignPhotosFromFolder(eventId, photoIds);
    }

    async getFoldersPublic(eventId: string) {
        return this.foldersDatasource.getFoldersPublic(eventId);
    }

    async createFolderPublic(eventId: string, name: string) {
        return this.foldersDatasource.createFolderPublic(eventId, name);
    }
}
