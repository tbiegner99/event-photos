import { Folder, FolderQueryOptions } from '../../models/Folder';
import { PageInfo, PageResult } from '../../models/Pagination';
import BaseDatasource from '../BaseDatasource';

export class FoldersDatasource extends BaseDatasource {
    async getFolders(
        eventId: string,
        pageInfo: PageInfo,
        options: FolderQueryOptions = {}
    ): Promise<PageResult<Folder>> {
        const queryParams = new URLSearchParams();
        queryParams.append('page', pageInfo.page.toString());
        queryParams.append('limit', pageInfo.pageSize.toString());
        if (options.name) {
            queryParams.append('name', options.name);
        }
        if (options.sortField) {
            queryParams.append('sortField', options.sortField);
        }
        if (options.sortDirection) {
            queryParams.append('sortDirection', options.sortDirection);
        }
        const url = this.constructUrl(
            `/v0/secure/event/${eventId}/folders?${queryParams.toString()}`
        );
        const response = await this.client.get(url);
        return {
            ...response.data,
            hasMore: response.data.data.length === pageInfo.pageSize
        };
    }

    async createFolder(eventId: string, name: string): Promise<Folder> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/folders`);
        const response = await this.client.post(url, { name });
        return response.data;
    }

    async updateFolder(eventId: string, folderId: string, name: string): Promise<Folder> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/folders/${folderId}`);
        const response = await this.client.put(url, { name });
        return response.data;
    }

    async deleteFolder(eventId: string, folderId: string): Promise<void> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/folders/${folderId}`);
        await this.client.delete(url);
    }

    async assignPhotosToFolder(
        eventId: string,
        photoIds: string[],
        folderId: string
    ): Promise<void> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/bulk/folder`);
        await this.client.post(url, { photoIds, folderId });
    }

    async unassignPhotosFromFolder(eventId: string, photoIds: string[]): Promise<void> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/bulk/folder/unassign`);
        await this.client.post(url, { photoIds });
    }

    async getFoldersPublic(eventId: string): Promise<Folder[]> {
        const url = this.constructUrl(`/v0/public/events/${eventId}/folders`);
        const response = await this.client.get(url);
        return response.data;
    }

    async createFolderPublic(eventId: string, name: string): Promise<Folder> {
        const url = this.constructUrl(`/v0/public/events/${eventId}/folders`);
        const response = await this.client.post(url, { name });
        return response.data;
    }
}
