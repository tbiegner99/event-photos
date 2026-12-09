import { PageInfo, PageResult } from '../../models/Pagination';
import { Photo, PhotoFilters } from '../../models/Photo';
import BaseDatasource from '../BaseDatasource';
import { PhotosMapper } from './PhotosMapper';
import {
    UploadNetworkState,
    UploadSessionExpiredError,
    uploadToSession
} from '../../uploads/resumableUpload';

export interface UploadOptions {
    onProgress?: (loaded: number, total: number) => void;
    onNetworkState?: (state: UploadNetworkState) => void;
    signal?: AbortSignal;
}

export class PhotosDatasource extends BaseDatasource {
    private mapper: PhotosMapper;
    constructor() {
        super();
        this.mapper = new PhotosMapper();
    }
    /**
     * Resumable upload straight to storage: register the photo, send the bytes (resuming after any
     * interruption), then confirm. Every step is safe to repeat for the same photoId.
     */
    async uploadPhoto(photo: Photo, options: UploadOptions = {}) {
        if (!photo.photoData) {
            throw new Error('Missing photo data');
        }
        const { onProgress, onNetworkState, signal } = options;
        const base = `/v0/public/events/${photo.eventId}/photos`;
        const startRequest = (restart: boolean) =>
            this.client.post(
                this.constructUrl(`${base}/uploads`),
                {
                    photoId: photo.photoId,
                    contentType: photo.contentType,
                    size: photo.photoData!.size,
                    name: photo.name,
                    metadata: photo.metadata,
                    author: photo.author,
                    authorName: photo.authorName,
                    restart
                },
                { signal }
            );
        const send = async (uploadUrl: string, chunkSize: number) =>
            uploadToSession({
                url: uploadUrl,
                blob: photo.photoData!,
                chunkSize,
                onProgress,
                onNetworkState,
                signal
            });

        let { data: session } = await startRequest(false);
        if (session.status !== 'complete') {
            try {
                await send(session.uploadUrl, session.chunkSize);
            } catch (error) {
                if (!(error instanceof UploadSessionExpiredError)) {
                    throw error;
                }
                ({ data: session } = await startRequest(true));
                await send(session.uploadUrl, session.chunkSize);
            }
        }
        onProgress?.(photo.photoData.size, photo.photoData.size);
        await this.confirmUpload(photo, signal);
    }

    private async confirmUpload(photo: Photo, signal?: AbortSignal) {
        const url = this.constructUrl(
            `/v0/public/events/${photo.eventId}/photos/${photo.photoId}/complete`
        );
        for (let attempt = 1; ; attempt++) {
            try {
                await this.client.post(url, { folderId: photo.folderId }, { signal });
                return;
            } catch (error: any) {
                // confirming is idempotent, so a dropped response is safe to retry
                const retryable = !error.response || error.response.status >= 500;
                if (!retryable || attempt >= 4 || signal?.aborted) {
                    throw error;
                }
                await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
            }
        }
    }

    async addPhoto(
        photo: Photo,
        onProgress?: (loaded: number, total: number) => void,
        signal?: AbortSignal
    ) {
        const url = this.constructUrl(`/v0/public/events/${photo.eventId}/photos`);
        return this.client.post(url, this.mapper.toAddRequest(photo), {
            signal,
            onUploadProgress: onProgress
                ? (progressEvent) => {
                      onProgress(progressEvent.loaded, progressEvent.total || photo.size);
                  }
                : undefined
        });
    }
    async getUniquePeople(eventId: string) {
        const url = this.constructUrl(`/v0/public/events/${eventId}/photos/people`);
        const people = await this.client.get(url);
        return people.data;
    }
    async getUniqueTags(eventId: string) {
        const url = this.constructUrl(`/v0/public/events/${eventId}/photos/tags`);
        const tags = await this.client.get(url);
        return tags.data;
    }
    async getUniqueAuthors(eventId: string) {
        const url = this.constructUrl(`/v0/public/events/${eventId}/photos/authors`);
        const authors = await this.client.get(url);
        return authors.data;
    }

    async downloadPhotosZip(eventId: string): Promise<Blob> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/zip`);
        const response = await this.client.get(url, { responseType: 'blob' });
        return response.data;
    }

    async downloadSelectedPhotosZip(eventId: string, photoIds: string[]): Promise<Blob> {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/zip`);
        const response = await this.client.post(url, { photoIds }, { responseType: 'blob' });
        return response.data;
    }

    async bulkAddTags(eventId: string, photoIds: string[], tags: string[]) {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/bulk/tags`);
        return this.client.post(url, { photoIds, tags });
    }

    async bulkUpdateAuthor(eventId: string, photoIds: string[], authorName: string) {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/bulk/author`);
        return this.client.post(url, { photoIds, authorName });
    }

    async bulkDeletePhotos(eventId: string, photoIds: string[]) {
        const url = this.constructUrl(`/v0/secure/event/${eventId}/photos/bulk/delete`);
        return this.client.post(url, { photoIds });
    }

    async getPhotos(filters: PhotoFilters, pageInfo: PageInfo): Promise<PageResult<Photo>> {
        const queryParams = new URLSearchParams();
        queryParams.append('page', pageInfo.page.toString());
        queryParams.append('limit', pageInfo.pageSize.toString());
        if (filters.endDate) {
            queryParams.append('endDate', filters.endDate.toISOString());
        }
        if (filters.startDate) {
            queryParams.append('startDate', filters.startDate.toISOString());
        }
        if (filters.tag) {
            queryParams.append('tag', filters.tag);
        }
        if (filters.author) {
            queryParams.append('author', filters.author);
        }
        if (filters.folderId) {
            queryParams.append('folderId', filters.folderId);
        }
        const url = this.constructUrl(
            `/v0/public/events/${filters.eventId}/photos?${queryParams.toString()}`
        );
        const photos = await this.client.get(url);
        return this.mapper.fromPhotoResponse(photos.data);
    }
}
