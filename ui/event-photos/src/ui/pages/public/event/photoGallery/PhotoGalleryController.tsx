import React, { useEffect } from 'react';
import { PhotoGallery } from './PhotoGallery';
import { LoadedItem } from '../../../../../utils/LoadedItem';
import { Photo, PhotoFilters } from '../../../../../models/Photo';
import { Services } from '../../../../../dependencies';
import { PageInfo } from '../../../../../models/Pagination';
import { EventData } from '../../../../../models/Event';
import { PhotoUploader } from '../../../../components/photoUploader/PhotoUploader';
import { PhotoFilterBar } from './PhotoFilterBar';
import { UploadNetworkState } from '../../../../../uploads/resumableUpload';
import { Folder } from '../../../../../models/Folder';

const DEFAULT_PHOTO_POLL_INTERVAL = 20000;
const PHOTO_PAGE_SIZE = 30;

export const PhotoGalleryController = ({
    eventId,
    isUploading,
    onUpload,
    onUploadCancelled,
    event,
    onTotalChanged,
    canEdit = true,
    showFilters = true,
    refreshToken = 0
}: {
    eventId: string;
    isUploading: boolean;
    onUpload: (
        blob: Blob,
        metadata: any,
        onProgress?: (loaded: number, total: number) => void,
        photoId?: string,
        onNetworkState?: (state: UploadNetworkState) => void
    ) => Promise<any>;
    onUploadCancelled: () => void;
    event: EventData;
    onTotalChanged?: (total: number) => void;
    /** False hides photo-editing controls (tags, people) */
    canEdit?: boolean;
    showFilters?: boolean;
    /** Increment to pull in newly uploaded photos right away */
    refreshToken?: number;
}) => {
    const [pageInfo, setPageInfo] = React.useState({
        page: 0,
        pageSize: PHOTO_PAGE_SIZE
    });
    const loadDate = React.useRef(new Date());
    // Only the newest list request may update the gallery; older ones are stale (a filter change,
    // or a "load more" fired while the first page was still loading after a reload).
    const latestRequest = React.useRef(0);
    const photosPoll = React.useRef<number | null>(null);
    const [hasMorePhotos, setHasMorePhotos] = React.useState(true);
    const [photos, setPhotos] = React.useState<LoadedItem<Photo[]>>(LoadedItem.unloaded());
    const [tag, setTag] = React.useState<string | null>(null);
    const [author, setAuthor] = React.useState<string | null>(null);
    const [folder, setFolder] = React.useState<Folder | null>(null);
    const [tagOptions, setTagOptions] = React.useState<string[]>([]);
    const [authorOptions, setAuthorOptions] = React.useState<string[]>([]);
    const [folderOptions, setFolderOptions] = React.useState<Folder[]>([]);
    const [total, setTotal] = React.useState<number | null>(null);
    const foldersEnabled = event.config?.foldersEnabled === true;

    useEffect(() => {
        Services.events.getUniqueTags(eventId).then(setTagOptions);
        Services.events.getUniqueAuthors(eventId).then(setAuthorOptions);
        if (foldersEnabled) {
            Services.events.getFoldersPublic(eventId).then(setFolderOptions);
        }
    }, [eventId, foldersEnabled]);

    const loadPhotos = async (pageInfo: PageInfo, filters: PhotoFilters, append: boolean) => {
        const requestId = ++latestRequest.current;
        setPhotos((current) => LoadedItem.loading(current.item || undefined));
        const loadedPhotos = await Services.events.loadEventPhotos(eventId, pageInfo, filters);
        if (requestId !== latestRequest.current) {
            return;
        }
        setHasMorePhotos(loadedPhotos.hasMore);
        setPhotos((current) =>
            LoadedItem.loaded(
                append ? [...(current.item || []), ...loadedPhotos.data] : loadedPhotos.data
            )
        );
        setTotal(loadedPhotos.total);
        onTotalChanged?.(loadedPhotos.total);
    };
    const pollNewPhotos = async () => {
        const loadedPhotos = await Services.events.loadEventPhotos(
            eventId,
            {
                page: 0,
                pageSize: PHOTO_PAGE_SIZE
            },
            {
                eventId,
                startDate: loadDate.current,
                tag: tag || undefined,
                author: author || undefined,
                folderId: folder?.folderId || undefined
            }
        );
        loadDate.current = new Date();
        console.log('polling', loadedPhotos);
        if (loadedPhotos.data.length > 0) {
            const existing = photos.item || [];
            const known = new Set(existing.map((p) => p.photoId));
            const fresh = loadedPhotos.data.filter((p) => !known.has(p.photoId));
            setPhotos(LoadedItem.loaded([...fresh, ...existing]));
            setTotal(loadedPhotos.total);
            onTotalChanged?.(loadedPhotos.total);
        }
    };
    useEffect(() => {
        setHasMorePhotos(true);
        setPageInfo({ page: 0, pageSize: PHOTO_PAGE_SIZE });
        loadDate.current = new Date();
        loadPhotos(
            { page: 0, pageSize: PHOTO_PAGE_SIZE },
            {
                eventId,
                endDate: loadDate.current,
                tag: tag || undefined,
                author: author || undefined,
                folderId: folder?.folderId || undefined
            },
            false
        );
    }, [eventId, tag, author, folder]);
    useEffect(() => {
        if (refreshToken > 0) {
            pollNewPhotos();
        }
    }, [refreshToken]);
    useEffect(() => {
        let interval = Number.parseInt(event.config?.pollInterval || DEFAULT_PHOTO_POLL_INTERVAL);
        if (Number.isNaN(interval)) {
            interval = DEFAULT_PHOTO_POLL_INTERVAL;
        }
        photosPoll.current = window.setInterval(() => {
            pollNewPhotos();
        }, interval);
        return () => {
            if (photosPoll.current) {
                window.clearInterval(photosPoll.current);
            }
        };
    }, [photos]);
    const onPhotoUpdated = (photo) => {
        setPhotos(
            LoadedItem.loaded(
                photos.item?.map((p) => (p.photoId === photo.photoId ? photo : p)) || []
            )
        );
    };
    return (
        <>
            {isUploading && (
                <PhotoUploader
                    eventId={eventId}
                    onUploadImage={async (blob, metadata, onProgress, photoId, onNetworkState) => {
                        await onUpload(blob, metadata, onProgress, photoId, onNetworkState);
                        pollNewPhotos();
                    }}
                    onUploadVideo={async (blob, metadata, onProgress, photoId, onNetworkState) => {
                        await onUpload(blob, metadata, onProgress, photoId, onNetworkState);
                        pollNewPhotos();
                    }}
                    onClose={() => onUploadCancelled()}
                />
            )}
            <PhotoGallery
                canEdit={canEdit}
                showFilters={showFilters}
                photos={photos}
                hasMorePhotos={hasMorePhotos}
                onPhotoUpdated={onPhotoUpdated}
                totalPhotos={total}
                tag={tag}
                author={author}
                folder={folder}
                tagOptions={tagOptions}
                authorOptions={authorOptions}
                folderOptions={folderOptions}
                foldersEnabled={foldersEnabled}
                onTagChange={setTag}
                onAuthorChange={setAuthor}
                onFolderChange={setFolder}
                onLoadMore={() => {
                    // Wait for the current page; the first load can still be running after a reload
                    if (!photos.isLoaded() || !hasMorePhotos) {
                        return;
                    }
                    const nextPageInfo = { pageSize: pageInfo.pageSize, page: pageInfo.page + 1 };
                    setPageInfo(nextPageInfo);
                    loadPhotos(
                        nextPageInfo,
                        {
                            eventId,
                            endDate: loadDate.current,
                            tag: tag || undefined,
                            author: author || undefined,
                            folderId: folder?.folderId || undefined
                        },
                        true
                    );
                }}
            />
        </>
    );
};
