import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import styles from './eventPage.module.css';
import { FlexColumn, FlexRow } from '../../../components/containers/Flex';
import UserIcon from '@mui/icons-material/ManageAccounts';
import MoreIcon from '@mui/icons-material/ExpandMore';
import { LoadedItem } from '../../../../utils/LoadedItem';
import { EventData } from '../../../../models/Event';
import { Button, Divider, IconButton, LinearProgress, Tooltip, Typography } from '@mui/material';
import { PhotoGalleryController } from './photoGallery/PhotoGalleryController';
import { urls } from '../../../../utils/constants/urls';
import { FileUpload as FileUploader } from '../../../components/FileUpload';
import { AddAPhoto, Cancel, CreateNewFolder, QrCode, UploadFile } from '@mui/icons-material';
import { FileUploadModal } from './FileUploadModal';
import { Photo } from '../../../../models/Photo';
import { v4 } from 'uuid';
import dayjs from 'dayjs';
import { H4 } from '../../../components/typography/Typography';
import { useAuthor } from '../../../context/AuthorContext';
import { useViewport } from '../../../context/ViewportContext';

export function EventPage({
    eventId,
    event,
    onUpload
}: {
    eventId: string;
    event: LoadedItem<EventData>;
    onUpload: (
        photo: Photo,
        onProgress?: (loaded: number, total: number) => void,
        signal?: AbortSignal
    ) => Promise<any>;
}) {
    const onNavigate = useNavigate();
    const { isMobile } = useViewport();
    const { authorName, author, promptForAuthor, clearAuthor } = useAuthor();
    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadFiles, setUploadFiles] = React.useState<File[] | null>(null);
    const [totalPhotos, setTotalPhotos] = React.useState<number | null>(null);
    const [uploadQueueTotalBytes, setUploadQueueTotalBytes] = React.useState(0);
    const [uploadQueueLoadedBytes, setUploadQueueLoadedBytes] = React.useState(0);
    const [uploadQueueCounts, setUploadQueueCounts] = React.useState({ completed: 0, total: 0 });
    const uploadAbortController = React.useRef<AbortController | null>(null);

    const uploadPhoto = async (blob: Blob, metadata: any) => {
        const photoId = v4();
        const photo = {
            photoId: photoId,
            eventId: eventId,
            contentType: blob.type,
            size: blob.size,
            name: photoId,
            role: 'event',
            metadata,
            created: dayjs().toISOString(),
            author: author || undefined,
            authorName: authorName,
            photoData: blob
        };
        await onUpload(photo);
    };

    const uploadPhotos = async (photos: Photo[]) => {
        const totalBytes = photos.reduce((sum, photo) => sum + (photo.size || 0), 0);
        setUploadQueueTotalBytes(totalBytes);
        setUploadQueueLoadedBytes(0);
        setUploadQueueCounts({ completed: 0, total: photos.length });
        const controller = new AbortController();
        uploadAbortController.current = controller;
        const loadedByPhotoId = new Map<string, number>();
        try {
            for (const photo of photos) {
                if (controller.signal.aborted) {
                    break;
                }
                try {
                    await onUpload(
                        photo,
                        (loaded) => {
                            loadedByPhotoId.set(photo.photoId, loaded);
                            let sum = 0;
                            loadedByPhotoId.forEach((value) => (sum += value));
                            setUploadQueueLoadedBytes(sum);
                        },
                        controller.signal
                    );
                } catch (err) {
                    if (controller.signal.aborted) {
                        break;
                    }
                    throw err;
                }
                setUploadQueueCounts((current) => ({
                    completed: current.completed + 1,
                    total: current.total
                }));
            }
        } finally {
            uploadAbortController.current = null;
            setUploadQueueTotalBytes(0);
            setUploadQueueLoadedBytes(0);
            setUploadQueueCounts({ completed: 0, total: 0 });
        }
    };

    const cancelUpload = () => {
        uploadAbortController.current?.abort();
    };

    React.useEffect(() => {
        if (uploadQueueTotalBytes === 0) {
            return;
        }
        const handler = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [uploadQueueTotalBytes]);

    if (!event.isLoaded()) {
        return null;
    }
    const showHeroImage = event.item?.config?.showHeroImage !== false;
    return (
        <section className={styles.appContainer}>
            {showHeroImage && (
                <>
                    <FlexColumn
                        className={styles.appContent}
                        style={{
                            height: '100vh',
                            width: '100vw',
                            zIndex: '-1',
                            position: 'fixed',
                            backgroundPosition: `${event.item?.config?.backgroundPosition || 'center'} center`,
                            backgroundSize: event.item?.config?.backgroundSize || 'cover',
                            backgroundImage: `url(/api/event-photos/v0/public/events/${eventId}/photos/${event.item?.heroImageId}/full)`
                        }}
                    >
                        {event.item?.config?.text && (
                            <div
                                style={{
                                    userSelect: 'none',
                                    position: 'absolute'
                                }}
                                dangerouslySetInnerHTML={{ __html: event.item?.config?.text }}
                            ></div>
                        )}
                    </FlexColumn>
                    <FlexColumn
                        fullWidth
                        style={{
                            height: '100vh'
                        }}
                    >
                        <FlexRow justifyContent="flex-end">
                            <FlexRow gap={10} style={{ marginRight: 10 }}>
                                <QrCode
                                    className={styles.login}
                                    onClick={() => window.open(urls.eventQR(eventId), '_blank')}
                                />
                                <UserIcon
                                    className={styles.login}
                                    onClick={() => onNavigate(urls.ADMIN)}
                                />
                            </FlexRow>
                        </FlexRow>
                        <FlexRow grow={1}></FlexRow>

                        <FlexRow justifyContent="center">
                            <MoreIcon
                                className={styles.scrollDown}
                                onClick={() => {
                                    const target = document.getElementById('photoUpload');
                                    const targetPosition =
                                        target!.getBoundingClientRect().top + window.pageYOffset;
                                    window.scrollTo({
                                        top: targetPosition,
                                        behavior: 'smooth'
                                    });
                                }}
                            />
                        </FlexRow>
                    </FlexColumn>
                </>
            )}
            {!showHeroImage && (
                <FlexRow justifyContent="flex-end">
                    <FlexRow gap={10} style={{ margin: 10 }}>
                        <QrCode
                            className={styles.login}
                            onClick={() => window.open(urls.eventQR(eventId), '_blank')}
                        />
                        <UserIcon className={styles.login} onClick={() => onNavigate(urls.ADMIN)} />
                    </FlexRow>
                </FlexRow>
            )}
            <footer id="photoUpload" className={styles.otherContent}>
                <FlexColumn gap={20}>
                    <FlexColumn gap={10}>
                        <H4>Gallery</H4>
                        {!isMobile && totalPhotos !== null && (
                            <Typography variant="subtitle2" color="text.secondary">
                                {totalPhotos} {totalPhotos === 1 ? 'photo' : 'photos'}
                            </Typography>
                        )}
                        <FlexRow gap={10}>
                            <FileUploader
                                multiple={true}
                                accept="image/*,video/*"
                                icon={<UploadFile />}
                                title={isMobile ? '' : 'Upload'}
                                onBeforePrompt={async () => {
                                    if (!authorName) {
                                        await promptForAuthor();
                                    }
                                }}
                                onChange={function (file: File[] | null): void {
                                    setUploadFiles(file);
                                }}
                            />
                            <FileUploader
                                directory={true}
                                accept="image/*,video/*"
                                icon={<CreateNewFolder />}
                                title={isMobile ? '' : 'Upload Folder'}
                                onBeforePrompt={async () => {
                                    if (!authorName) {
                                        await promptForAuthor();
                                    }
                                }}
                                onChange={function (file: File[] | null): void {
                                    setUploadFiles(file);
                                }}
                            />
                            <Button
                                variant={'contained'}
                                color="primary"
                                onClick={async () => {
                                    if (!authorName) {
                                        await promptForAuthor();
                                    }
                                    setIsUploading(true);
                                }}
                            >
                                <FlexRow gap={10}>
                                    <AddAPhoto />
                                    {!isMobile && <span>Take</span>}
                                </FlexRow>
                            </Button>
                            {process.env.DEBUG && (
                                <Button
                                    onClick={() => {
                                        clearAuthor();
                                    }}
                                >
                                    DEBUG
                                </Button>
                            )}
                        </FlexRow>
                        {uploadQueueTotalBytes > 0 && (
                            <FlexColumn gap={5} fullWidth>
                                <FlexRow gap={10} alignItems="center">
                                    <Typography variant="caption" color="text.secondary">
                                        Uploading {uploadQueueCounts.completed} of{' '}
                                        {uploadQueueCounts.total} (
                                        {Math.round(
                                            (uploadQueueLoadedBytes / uploadQueueTotalBytes) * 100
                                        )}
                                        %)
                                    </Typography>
                                    <Tooltip title="Cancel Upload">
                                        <IconButton size="small" onClick={cancelUpload}>
                                            <Cancel fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                </FlexRow>
                                <LinearProgress
                                    variant="determinate"
                                    value={
                                        (uploadQueueLoadedBytes / uploadQueueTotalBytes) * 100
                                    }
                                />
                            </FlexColumn>
                        )}
                    </FlexColumn>
                    <Divider />
                    <FlexRow grow={1}>
                        <PhotoGalleryController
                            isUploading={isUploading}
                            onUpload={async (blob, metadata) => {
                                await uploadPhoto(blob, metadata);
                                setIsUploading(false);
                            }}
                            onUploadCancelled={() => setIsUploading(false)}
                            eventId={eventId}
                            event={event.item!}
                            onTotalChanged={setTotalPhotos}
                        />
                    </FlexRow>
                </FlexColumn>

                <FileUploadModal
                    eventId={eventId}
                    event={event.item!}
                    files={uploadFiles}
                    onUpload={async (photos) => {
                        setUploadFiles(null);
                        await uploadPhotos(photos);
                    }}
                    onClose={() => setUploadFiles(null)}
                />
            </footer>
        </section>
    );
}
