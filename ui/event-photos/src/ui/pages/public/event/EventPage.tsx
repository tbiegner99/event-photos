import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import styles from './eventPage.module.css';
import { FlexColumn, FlexRow } from '../../../components/containers/Flex';
import UserIcon from '@mui/icons-material/ManageAccounts';
import MoreIcon from '@mui/icons-material/ExpandMore';
import { LoadedItem } from '../../../../utils/LoadedItem';
import { EventData } from '../../../../models/Event';
import {
    Button,
    Divider,
    IconButton,
    LinearProgress,
    ThemeProvider,
    Tooltip,
    Typography,
    useTheme
} from '@mui/material';
import { getEventTheme } from '../../../../themes';
import { useTranslation } from 'react-i18next';
import { useCanChangeEvent } from '../../../../utils/useCanChangeEvent';
import { UploadNetworkState } from '../../../../uploads/resumableUpload';
import { useWakeLock } from '../../../../utils/useWakeLock';
import {
    StoredUpload,
    clearEventUploads,
    getUploadBlob,
    listUploads,
    putUpload,
    recoverRecordings,
    removeUpload
} from '../../../../uploads/uploadStore';
import { withUploadLock } from '../../../../uploads/uploadLock';
import { UnfinishedUploadsBanner } from './UnfinishedUploadsBanner';

const UPLOAD_CONCURRENCY = 2;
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

export function EventPage(props: EventPageProps) {
    const themeId = props.event.item?.config?.theme;
    return (
        <ThemeProvider theme={getEventTheme(themeId)}>
            <EventPageContent {...props} />
        </ThemeProvider>
    );
}

type EventPageProps = {
    eventId: string;
    event: LoadedItem<EventData>;
    onUpload: (
        photo: Photo,
        onProgress?: (loaded: number, total: number) => void,
        signal?: AbortSignal,
        onNetworkState?: (state: UploadNetworkState) => void
    ) => Promise<any>;
};

function EventPageContent({ eventId, event, onUpload }: EventPageProps) {
    const onNavigate = useNavigate();
    const { t } = useTranslation();
    const muiTheme = useTheme();
    const { isMobile } = useViewport();
    const { authorName, author, promptForAuthor, clearAuthor } = useAuthor();
    const canChange = useCanChangeEvent(eventId, event.item?.config);
    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadFiles, setUploadFiles] = React.useState<File[] | null>(null);
    const [totalPhotos, setTotalPhotos] = React.useState<number | null>(null);
    const [uploadQueueTotalBytes, setUploadQueueTotalBytes] = React.useState(0);
    const [uploadQueueLoadedBytes, setUploadQueueLoadedBytes] = React.useState(0);
    const [uploadQueueCounts, setUploadQueueCounts] = React.useState({ completed: 0, total: 0 });
    const [refreshToken, setRefreshToken] = React.useState(0);
    const [uploadNetworkState, setUploadNetworkState] = React.useState<UploadNetworkState>('ok');
    useWakeLock(uploadQueueTotalBytes > 0);
    const [unfinished, setUnfinished] = React.useState<StoredUpload[]>([]);
    const [resumeMessage, setResumeMessage] = React.useState<string | null>(null);
    const resumeInputRef = React.useRef<HTMLInputElement>(null);

    const refreshUnfinished = React.useCallback(async () => {
        setUnfinished(await listUploads(eventId));
    }, [eventId]);
    React.useEffect(() => {
        (async () => {
            await recoverRecordings(eventId);
            await refreshUnfinished();
        })();
    }, [eventId]);

    const toEntry = (photo: Photo, source: StoredUpload['source']): StoredUpload => ({
        photoId: photo.photoId,
        eventId: photo.eventId,
        name: photo.name,
        contentType: photo.contentType,
        size: photo.size,
        lastModified: (photo.photoData as File | undefined)?.lastModified,
        metadata: photo.metadata,
        author: photo.author,
        authorName: photo.authorName,
        folderId: photo.folderId,
        source,
        createdAt: Date.now()
    });
    const toPhoto = (entry: StoredUpload, data: Blob): Photo =>
        ({
            photoId: entry.photoId,
            eventId: entry.eventId,
            contentType: entry.contentType,
            size: data.size,
            name: entry.name,
            role: 'event',
            metadata: entry.metadata,
            folderId: entry.folderId,
            created: dayjs().toISOString(),
            author: entry.author ?? author ?? undefined,
            authorName: entry.authorName ?? authorName,
            photoData: data
        }) as Photo;
    const uploadAbortController = React.useRef<AbortController | null>(null);

    const uploadPhoto = async (
        blob: Blob,
        metadata: any,
        onProgress?: (loaded: number, total: number) => void,
        photoId: string = v4(),
        onNetworkState?: (state: UploadNetworkState) => void
    ) => {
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
        // keep the capture so it can be resumed if the tab dies mid-upload
        await putUpload(toEntry(photo, 'camera'), blob);
        await onUpload(photo, onProgress, undefined, onNetworkState);
        await removeUpload(photoId);
    };

    const uploadPhotos = async (photos: Photo[], options: { persist?: boolean } = {}) => {
        if (options.persist !== false) {
            await Promise.all(photos.map((photo) => putUpload(toEntry(photo, 'picker'))));
        }
        const totalBytes = photos.reduce((sum, photo) => sum + (photo.size || 0), 0);
        setUploadQueueTotalBytes(totalBytes);
        setUploadQueueLoadedBytes(0);
        setUploadQueueCounts({ completed: 0, total: photos.length });
        const controller = new AbortController();
        uploadAbortController.current = controller;
        const loadedByPhotoId = new Map<string, number>();
        const networkByPhotoId = new Map<string, UploadNetworkState>();
        const publishNetworkState = () => {
            const states = Array.from(networkByPhotoId.values());
            setUploadNetworkState(
                states.includes('offline')
                    ? 'offline'
                    : states.includes('retrying')
                      ? 'retrying'
                      : 'ok'
            );
        };
        let next = 0;
        let failure: unknown = null;
        // a few at a time: on a phone connection more streams just slow each other down
        const worker = async () => {
            while (next < photos.length && !controller.signal.aborted && failure === null) {
                const photo = photos[next++];
                try {
                    await withUploadLock(photo.photoId, async () => {
                        await onUpload(
                            photo,
                            (loaded) => {
                                loadedByPhotoId.set(photo.photoId, loaded);
                                let sum = 0;
                                loadedByPhotoId.forEach((value) => (sum += value));
                                setUploadQueueLoadedBytes(sum);
                            },
                            controller.signal,
                            (state) => {
                                networkByPhotoId.set(photo.photoId, state);
                                publishNetworkState();
                            }
                        );
                        await removeUpload(photo.photoId);
                    });
                } catch (err) {
                    if (!controller.signal.aborted && failure === null) {
                        failure = err;
                    }
                    return;
                } finally {
                    networkByPhotoId.delete(photo.photoId);
                    publishNetworkState();
                }
                setUploadQueueCounts((current) => ({
                    completed: current.completed + 1,
                    total: current.total
                }));
            }
        };
        try {
            await Promise.all(
                Array.from({ length: Math.min(UPLOAD_CONCURRENCY, photos.length) }, worker)
            );
            if (failure !== null) {
                throw failure;
            }
        } finally {
            setRefreshToken((n) => n + 1);
            uploadAbortController.current = null;
            setUploadQueueTotalBytes(0);
            setUploadQueueLoadedBytes(0);
            setUploadQueueCounts({ completed: 0, total: 0 });
            setUploadNetworkState('ok');
            refreshUnfinished();
        }
    };

    const runResume = (photos: Photo[]) => {
        uploadPhotos(photos, { persist: false }).catch((err) => {
            console.error('Resuming uploads failed', err);
            setResumeMessage(t('upload.resumeFailed'));
        });
    };

    const resumeUnfinished = async () => {
        setResumeMessage(null);
        if (unfinished.some((entry) => entry.source === 'picker')) {
            // must run inside the click so the browser allows the file picker
            resumeInputRef.current?.click();
        }
        const photos: Photo[] = [];
        for (const entry of unfinished.filter((e) => e.source === 'camera')) {
            const data = await getUploadBlob(entry);
            if (data) {
                photos.push(toPhoto(entry, data));
            } else {
                await removeUpload(entry.photoId); // the saved capture is gone; nothing to resume
            }
        }
        if (photos.length > 0) {
            runResume(photos);
        } else {
            refreshUnfinished();
        }
    };

    const onResumeFilesChosen = (files: FileList | null) => {
        const chosen = Array.from(files || []);
        const keyOf = (name: string, size: number, lastModified?: number) =>
            `${name}|${size}|${lastModified ?? ''}`;
        const entries = new Map(
            unfinished
                .filter((entry) => entry.source === 'picker')
                .map((entry) => [keyOf(entry.name, entry.size, entry.lastModified), entry])
        );
        const photos: Photo[] = [];
        chosen.forEach((file) => {
            const entry = entries.get(keyOf(file.name, file.size, file.lastModified));
            if (entry) {
                photos.push(toPhoto(entry, file));
            }
        });
        if (photos.length < chosen.length) {
            setResumeMessage(t('upload.noMatch', { count: chosen.length - photos.length }));
        }
        if (photos.length > 0) {
            runResume(photos);
        }
    };

    const discardUnfinished = async () => {
        await clearEventUploads(eventId);
        setResumeMessage(null);
        await refreshUnfinished();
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
        <section
            className={styles.appContainer}
            style={
                {
                    '--ep-paper': muiTheme.palette.background.paper,
                    '--ep-primary': muiTheme.palette.primary.main,
                    '--ep-border': muiTheme.palette.divider
                } as React.CSSProperties
            }
        >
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
            <div className={styles.floatingLinks}>
                <QrCode
                    className={styles.login}
                    onClick={() => window.open(urls.eventQR(eventId), '_blank')}
                />
                <UserIcon className={styles.login} onClick={() => onNavigate(urls.ADMIN)} />
            </div>
            <footer
                id="photoUpload"
                className={styles.otherContent}
                style={
                    {
                        background: muiTheme.palette.background.default,
                        color: muiTheme.palette.text.primary,
                        fontFamily: muiTheme.typography.fontFamily,
                        '--photo-placeholder': muiTheme.palette.action.selected
                    } as React.CSSProperties
                }
            >
                <FlexColumn gap={20} style={{ maxWidth: 1440, margin: '0 auto' }}>
                    <FlexColumn gap={10}>
                        <H4
                            title={
                                event.item?.name
                                    ? t('gallery.titleFor', { name: event.item.name })
                                    : undefined
                            }
                            sx={
                                isMobile
                                    ? {
                                          fontSize: '1.4rem',
                                          marginBottom: '12px',
                                          whiteSpace: 'nowrap',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis'
                                      }
                                    : undefined
                            }
                        >
                            {event.item?.name
                                ? t('gallery.titleFor', { name: event.item.name })
                                : t('gallery.title')}
                        </H4>
                        {!isMobile && totalPhotos !== null && (
                            <Typography variant="subtitle2" color="text.secondary">
                                {t('gallery.photoCount', { count: totalPhotos })}
                            </Typography>
                        )}
                        {canChange && (
                            <FlexRow gap={10}>
                                <FileUploader
                                    multiple={true}
                                    accept="image/*,video/*"
                                    icon={<UploadFile />}
                                    title={isMobile ? '' : t('actions.upload')}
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
                                    title={isMobile ? '' : t('actions.uploadFolder')}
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
                                        {!isMobile && <span>{t('actions.take')}</span>}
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
                        )}
                        {canChange && uploadQueueTotalBytes === 0 && (
                            <UnfinishedUploadsBanner
                                uploads={unfinished}
                                message={resumeMessage}
                                onResume={resumeUnfinished}
                                onDiscard={discardUnfinished}
                            />
                        )}
                        <input
                            ref={resumeInputRef}
                            type="file"
                            multiple
                            accept="image/*,video/*"
                            style={{ display: 'none' }}
                            onChange={(evt) => {
                                onResumeFilesChosen(evt.target.files);
                                evt.target.value = '';
                            }}
                        />
                        {uploadQueueTotalBytes > 0 && (
                            <FlexColumn gap={5} fullWidth>
                                <FlexRow gap={10} alignItems="center">
                                    <Typography variant="caption" color="text.secondary">
                                        {t('upload.progress', {
                                            done: uploadQueueCounts.completed,
                                            total: uploadQueueCounts.total,
                                            percent: Math.round(
                                                (uploadQueueLoadedBytes / uploadQueueTotalBytes) *
                                                    100
                                            )
                                        })}
                                        {uploadNetworkState === 'offline' && t('upload.waiting')}
                                        {uploadNetworkState === 'retrying' &&
                                            t('upload.reconnecting')}
                                        {t('upload.keepOpen')}
                                    </Typography>
                                    <Tooltip title={t('actions.cancelUpload')}>
                                        <IconButton size="small" onClick={cancelUpload}>
                                            <Cancel fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                </FlexRow>
                                <LinearProgress
                                    variant="determinate"
                                    value={(uploadQueueLoadedBytes / uploadQueueTotalBytes) * 100}
                                />
                            </FlexColumn>
                        )}
                    </FlexColumn>
                    <Divider />
                    <FlexRow grow={1}>
                        <PhotoGalleryController
                            isUploading={isUploading && canChange}
                            canEdit={canChange}
                            showFilters={event.item?.config?.showFilters !== false}
                            onUpload={async (
                                blob,
                                metadata,
                                onProgress,
                                photoId,
                                onNetworkState
                            ) => {
                                await uploadPhoto(
                                    blob,
                                    metadata,
                                    onProgress,
                                    photoId,
                                    onNetworkState
                                );
                                setIsUploading(false);
                            }}
                            onUploadCancelled={() => setIsUploading(false)}
                            eventId={eventId}
                            event={event.item!}
                            onTotalChanged={setTotalPhotos}
                            refreshToken={refreshToken}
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
