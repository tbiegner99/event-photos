import React, { useEffect } from 'react';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import {
    Button,
    CircularProgress,
    Divider,
    FormControl,
    FormControlLabel,
    FormLabel,
    IconButton,
    InputAdornment,
    Radio,
    RadioGroup,
    Switch,
    Tab,
    Tabs,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import { DatePicker, TimePicker } from '@mui/x-date-pickers';
import { EventData } from '../../../../../models/Event';
import { Folder } from '../../../../../models/Folder';
import dayjs from 'dayjs';
import { LoadedItem } from '../../../../../utils/LoadedItem';
import { ThemePicker } from './ThemePicker';
import { H4 } from '../../../../components/typography/Typography';
import { Services } from '../../../../../dependencies';
import DownloadIcon from '@mui/icons-material/Download';
import CopyIcon from '@mui/icons-material/CopyAll';
import QrCodeIcon from '@mui/icons-material/QrCode';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import FolderIcon from '@mui/icons-material/Folder';
import { Link, useSearchParams } from 'react-router-dom';
import { urls } from '../../../../../utils/constants';
import { AdminPhotoGallery } from './AdminPhotoGallery';
import { AdminFoldersPanel } from './AdminFoldersPanel';
import { FileUploadZone } from '../../../../components/FileUploadZone';
import { ImageCropModal } from '../../../../components/imageCrop/ImageCropModal';
import { ImagePreviewModal } from '../../../../components/ImagePreviewModal';
import CropIcon from '@mui/icons-material/Crop';
import { v4 } from 'uuid';

export const AdminEventPage = ({
    onSave,
    event
}: {
    onSave: (data: EventData) => Promise<any>;
    event: LoadedItem<EventData>;
}) => {
    const [editEvent, setEditEvent] = React.useState<EventData | null>(null);
    const [isDownloading, setIsDownloading] = React.useState(false);
    const [didCopyId, setDidCopyId] = React.useState(false);
    const [isSavingInfo, setIsSavingInfo] = React.useState(false);
    const [isSavingConfig, setIsSavingConfig] = React.useState(false);
    const [heroPreviewUrl, setHeroPreviewUrl] = React.useState<string | null>(null);
    const [isCropOpen, setIsCropOpen] = React.useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab =
        searchParams.get('tab') === 'photos'
            ? 'photos'
            : searchParams.get('tab') === 'config'
              ? 'config'
              : searchParams.get('tab') === 'folders' && editEvent?.config?.foldersEnabled === true
                ? 'folders'
                : 'info';
    const setActiveTab = (tab: 'photos' | 'info' | 'config' | 'folders') => {
        setSearchParams((params) => {
            params.set('tab', tab);
            return params;
        });
    };
    const viewPhotosForFolder = (folder: Folder) => {
        setSearchParams((params) => {
            params.set('tab', 'photos');
            params.set('folderId', folder.folderId);
            return params;
        });
    };
    const copyEventId = async () => {
        if (!event.item) {
            return;
        }
        await navigator.clipboard.writeText(event.item.eventId);
        setDidCopyId(true);
        setTimeout(() => setDidCopyId(false), 1500);
    };
    const downloadPhotosZip = async () => {
        if (!event.item) {
            return;
        }
        setIsDownloading(true);
        try {
            const blob = await Services.events.downloadPhotosZip(event.item.eventId);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `event-${event.item.eventId}-photos.zip`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } finally {
            setIsDownloading(false);
        }
    };
    const onHeroImageChange = (files: File[]) => {
        const file = files[0];
        if (!file) {
            return;
        }
        const photoId = v4();
        setHeroPreviewUrl(URL.createObjectURL(file));
        setEditEvent((current) => ({
            ...current!,
            heroImageId: photoId,
            heroImage: {
                photoId,
                eventId: current!.eventId,
                role: 'hero',
                contentType: file.type,
                size: file.size,
                name: file.name,
                metadata: {},
                created: dayjs().toISOString(),
                photoData: file
            }
        }));
    };
    const currentHeroImageUrl = `/api/event-photos/v0/public/events/${editEvent?.eventId}/photos/${editEvent?.heroImageId}/full`;
    const onCropped = (blob: Blob) => {
        setHeroPreviewUrl((current) => {
            if (current) {
                URL.revokeObjectURL(current);
            }
            return URL.createObjectURL(blob);
        });
        setEditEvent((current) => {
            if (!current) {
                return current;
            }
            if (current.heroImage) {
                return {
                    ...current,
                    heroImage: {
                        ...current.heroImage,
                        contentType: blob.type || current.heroImage.contentType,
                        size: blob.size,
                        photoData: blob
                    }
                };
            }
            const photoId = v4();
            return {
                ...current,
                heroImageId: photoId,
                heroImage: {
                    photoId,
                    eventId: current.eventId,
                    role: 'hero',
                    contentType: blob.type || 'image/jpeg',
                    size: blob.size,
                    name: 'hero-cropped.jpg',
                    metadata: {},
                    created: dayjs().toISOString(),
                    photoData: blob
                }
            };
        });
        setIsCropOpen(false);
    };
    const saveInfo = async () => {
        if (!editEvent) {
            return;
        }
        setIsSavingInfo(true);
        try {
            await onSave(editEvent);
            setHeroPreviewUrl(null);
        } finally {
            setIsSavingInfo(false);
        }
    };
    const saveConfig = async () => {
        if (!editEvent) {
            return;
        }
        setIsSavingConfig(true);
        try {
            await onSave(editEvent);
        } finally {
            setIsSavingConfig(false);
        }
    };
    const updateConfigAndSave = async (configPatch: Record<string, any>) => {
        if (!editEvent) {
            return;
        }
        const updated = {
            ...editEvent,
            config: {
                ...editEvent.config,
                ...configPatch
            }
        };
        setEditEvent(updated);
        setIsSavingConfig(true);
        try {
            await onSave(updated);
        } finally {
            setIsSavingConfig(false);
        }
    };
    useEffect(() => {
        if (event.isLoaded()) {
            setEditEvent(event.item);
        }
    }, [event]);
    if (!event.isLoaded()) {
        return <CircularProgress size={50} />;
    }
    return (
        <>
            <FlexColumn gap={15} fullWidth>
                <Link
                    to={urls.ADMIN}
                    style={{
                        color: 'inherit',
                        textDecoration: 'none',
                        display: 'inline-flex'
                    }}
                >
                    <FlexRow gap={4} alignItems="center">
                        <ArrowBackIcon fontSize="small" />
                        <Typography variant="subtitle2">Back to Events</Typography>
                    </FlexRow>
                </Link>
                <FlexRow justifyContent="space-between" alignItems="center">
                    <FlexColumn gap={2}>
                        <Link
                            to={urls.event(event.item!.eventId)}
                            target="_blank"
                            style={{ color: 'inherit', textDecoration: 'none' }}
                        >
                            <H4>{event.item?.name}</H4>
                        </Link>
                        <FlexRow gap={4} alignItems="center">
                            <Link
                                to={urls.event(event.item!.eventId)}
                                target="_blank"
                                style={{ color: 'inherit', textDecoration: 'none' }}
                            >
                                <Typography variant="subtitle2" color="text.secondary">
                                    {event.item?.eventId}
                                </Typography>
                            </Link>
                            <Tooltip title={didCopyId ? 'Copied!' : 'Copy Event Id'}>
                                <IconButton size="small" onClick={copyEventId}>
                                    <CopyIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="QR Code">
                                <IconButton
                                    size="small"
                                    onClick={() =>
                                        window.open(urls.eventQR(event.item!.eventId), '_blank')
                                    }
                                >
                                    <QrCodeIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </FlexRow>
                    </FlexColumn>
                    <Button
                        variant="outlined"
                        startIcon={
                            isDownloading ? <CircularProgress size={16} /> : <DownloadIcon />
                        }
                        disabled={isDownloading}
                        onClick={downloadPhotosZip}
                    >
                        Download All Photos
                    </Button>
                </FlexRow>
                <FlexColumn gap={0}>
                    <Tabs
                        value={activeTab}
                        onChange={(_evt, value) => setActiveTab(value)}
                        sx={{
                            minHeight: 36,
                            '& .MuiTab-root': {
                                minHeight: 36,
                                padding: '6px 12px'
                            }
                        }}
                    >
                        <Tab
                            icon={<InfoOutlinedIcon />}
                            iconPosition="start"
                            label="Info"
                            value="info"
                        />
                        <Tab
                            icon={<TuneIcon />}
                            iconPosition="start"
                            label="Config"
                            value="config"
                        />
                        <Tab
                            icon={<PhotoLibraryIcon />}
                            iconPosition="start"
                            label="Photos"
                            value="photos"
                        />
                        {editEvent?.config?.foldersEnabled === true && (
                            <Tab
                                icon={<FolderIcon />}
                                iconPosition="start"
                                label="Folders"
                                value="folders"
                            />
                        )}
                    </Tabs>
                    <Divider />
                </FlexColumn>
                {activeTab === 'photos' && (
                    <AdminPhotoGallery
                        eventId={event.item!.eventId}
                        foldersEnabled={editEvent?.config?.foldersEnabled === true}
                        initialFolderId={searchParams.get('folderId') || undefined}
                    />
                )}
                {activeTab === 'folders' && (
                    <AdminFoldersPanel
                        eventId={event.item!.eventId}
                        onViewPhotos={viewPhotosForFolder}
                    />
                )}
                {activeTab === 'info' && editEvent && (
                    <FlexColumn gap={20} style={{ maxWidth: 500 }}>
                        <FlexRow gap={15} alignItems="center">
                            <div style={{ position: 'relative' }}>
                                <div
                                    onClick={() => setIsPreviewOpen(true)}
                                    style={{
                                        width: 100,
                                        height: 100,
                                        backgroundColor: '#efefef',
                                        backgroundImage: `url(${
                                            heroPreviewUrl ||
                                            `${process.env.IMAGE_BUCKET_URL}/events/${editEvent.eventId}/hero/thumbnails/${editEvent.heroImageId}`
                                        })`,
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                        cursor: 'pointer'
                                    }}
                                />
                                {(heroPreviewUrl || editEvent.heroImageId) && (
                                    <Tooltip title="Crop Image">
                                        <IconButton
                                            size="small"
                                            onClick={() => setIsCropOpen(true)}
                                            style={{
                                                position: 'absolute',
                                                top: 2,
                                                right: 2,
                                                backgroundColor: 'rgba(255,255,255,0.8)'
                                            }}
                                        >
                                            <CropIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </div>
                            <FlexColumn grow={1}>
                                <FileUploadZone
                                    accept={['image/*']}
                                    maxFiles={1}
                                    onChange={onHeroImageChange}
                                />
                            </FlexColumn>
                        </FlexRow>
                        <TextField
                            size="small"
                            value={editEvent.name}
                            onChange={(evt) => {
                                setEditEvent((current) => ({
                                    ...current!,
                                    name: evt.target.value
                                }));
                            }}
                            label="Name"
                        />
                        <TextField
                            size="small"
                            value={editEvent.description}
                            onChange={(evt) => {
                                setEditEvent((current) => ({
                                    ...current!,
                                    description: evt.target.value
                                }));
                            }}
                            label="Description"
                            multiline
                            rows={2}
                        />
                        <TextField
                            size="small"
                            value={editEvent.location}
                            onChange={(evt) => {
                                setEditEvent((current) => ({
                                    ...current!,
                                    location: evt.target.value
                                }));
                            }}
                            label="Location"
                        />
                        <FlexRow gap={10}>
                            <DatePicker
                                label="Date"
                                value={editEvent.eventDate ? dayjs(editEvent.eventDate) : null}
                                onChange={(value) => {
                                    setEditEvent((current) => ({
                                        ...current!,
                                        eventDate: value!.toDate()
                                    }));
                                }}
                            />
                            <TimePicker
                                label="Time"
                                value={editEvent.eventDate ? dayjs(editEvent.eventDate) : null}
                                onChange={(value) => {
                                    setEditEvent((current) => ({
                                        ...current!,
                                        eventDate: value!.toDate()
                                    }));
                                }}
                            />
                        </FlexRow>
                        <FlexRow justifyContent="flex-end">
                            <Button
                                variant="contained"
                                disabled={
                                    isSavingInfo ||
                                    !Boolean(editEvent.name) ||
                                    !Boolean(editEvent.location)
                                }
                                onClick={saveInfo}
                            >
                                {isSavingInfo ? <CircularProgress size={20} /> : 'Save'}
                            </Button>
                        </FlexRow>
                    </FlexColumn>
                )}
                {activeTab === 'config' && editEvent && (
                    <FlexColumn gap={20} style={{ maxWidth: 500 }}>
                        <ThemePicker
                            value={editEvent.config?.theme}
                            onChange={(theme) => updateConfigAndSave({ theme })}
                        />
                        <FormControl size="small">
                            <FlexRow gap={5} alignItems="center">
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={editEvent.config?.showFilters !== false}
                                            onChange={(evt) => {
                                                updateConfigAndSave({
                                                    showFilters: evt.target.checked
                                                });
                                            }}
                                        />
                                    }
                                    label="Show filters"
                                />
                                <Tooltip
                                    title={
                                        'Show the tag, author and folder filters above the gallery. Defaults to on.'
                                    }
                                >
                                    <InfoOutlinedIcon fontSize="small" color="action" />
                                </Tooltip>
                            </FlexRow>
                        </FormControl>
                        <FormControl size="small">
                            <FlexRow gap={5} alignItems="center">
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={editEvent.config?.adminOnlyUploads === true}
                                            onChange={(evt) => {
                                                updateConfigAndSave({
                                                    adminOnlyUploads: evt.target.checked
                                                });
                                            }}
                                        />
                                    }
                                    label="Only event admins can upload and edit"
                                />
                                <Tooltip
                                    title={
                                        'When on, anonymous visitors can only view the gallery. Uploading photos and folders and editing tags or people requires signing in as an admin of this event. Defaults to off (anyone can upload).'
                                    }
                                >
                                    <InfoOutlinedIcon fontSize="small" color="action" />
                                </Tooltip>
                            </FlexRow>
                        </FormControl>
                        <FormControl size="small">
                            <FlexRow gap={5} alignItems="center">
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={editEvent.config?.foldersEnabled === true}
                                            onChange={(evt) => {
                                                updateConfigAndSave({
                                                    foldersEnabled: evt.target.checked
                                                });
                                            }}
                                        />
                                    }
                                    label="Folders"
                                />
                                <Tooltip
                                    title={
                                        'Whether photo folders (sub-albums) are enabled for this event. Defaults to off if unset.'
                                    }
                                >
                                    <InfoOutlinedIcon fontSize="small" color="action" />
                                </Tooltip>
                            </FlexRow>
                        </FormControl>
                        {editEvent.config?.foldersEnabled === true && (
                            <FormControl size="small">
                                <FlexRow gap={5} alignItems="center">
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={
                                                    editEvent.config
                                                        ?.allowAnonymousFolderCreation === true
                                                }
                                                onChange={(evt) => {
                                                    updateConfigAndSave({
                                                        allowAnonymousFolderCreation:
                                                            evt.target.checked
                                                    });
                                                }}
                                            />
                                        }
                                        label="Allow Anonymous Folder Creation"
                                    />
                                    <Tooltip
                                        title={
                                            "Whether guests uploading photos can create new folders by typing a name that doesn't already exist. Defaults to off if unset — when off, guests can only assign photos to folders an admin already created."
                                        }
                                    >
                                        <InfoOutlinedIcon fontSize="small" color="action" />
                                    </Tooltip>
                                </FlexRow>
                            </FormControl>
                        )}
                        <FormControl size="small">
                            <FlexRow gap={5} alignItems="center">
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={editEvent.config?.showHeroImage !== false}
                                            onChange={(evt) => {
                                                updateConfigAndSave({
                                                    showHeroImage: evt.target.checked
                                                });
                                            }}
                                        />
                                    }
                                    label="Hero Image"
                                />
                                <Tooltip
                                    title={
                                        'Whether to display the hero image on the public event page. Defaults to on if unset. When off, no hero image, background, or overlay HTML is shown.'
                                    }
                                >
                                    <InfoOutlinedIcon fontSize="small" color="action" />
                                </Tooltip>
                            </FlexRow>
                        </FormControl>
                        {editEvent.config?.showHeroImage !== false && (
                            <>
                                <FormControl size="small">
                                    <FlexRow gap={5} alignItems="center">
                                        <FormLabel>Background Size</FormLabel>
                                        <Tooltip
                                            title={
                                                'Controls how the hero image scales to fill the screen on the public event page. "Fill" crops the image to cover the entire screen with no gaps. "Contain" shows the whole image without cropping, which may leave empty space around it.'
                                            }
                                        >
                                            <InfoOutlinedIcon fontSize="small" color="action" />
                                        </Tooltip>
                                    </FlexRow>
                                    <RadioGroup
                                        row
                                        value={editEvent.config?.backgroundSize || 'cover'}
                                        onChange={(evt) => {
                                            setEditEvent((current) => ({
                                                ...current!,
                                                config: {
                                                    ...current!.config,
                                                    backgroundSize: evt.target.value
                                                }
                                            }));
                                        }}
                                    >
                                        <FormControlLabel
                                            value="cover"
                                            control={<Radio />}
                                            label="Fill"
                                        />
                                        <FormControlLabel
                                            value="contain"
                                            control={<Radio />}
                                            label="Contain"
                                        />
                                    </RadioGroup>
                                </FormControl>
                                <TextField
                                    size="small"
                                    value={editEvent.config?.backgroundPosition || ''}
                                    onChange={(evt) => {
                                        setEditEvent((current) => ({
                                            ...current!,
                                            config: {
                                                ...current!.config,
                                                backgroundPosition: evt.target.value
                                            }
                                        }));
                                    }}
                                    label="Background Position"
                                    InputProps={{
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <Tooltip
                                                    title={
                                                        'Controls the horizontal alignment of the hero background image on the public event page. Defaults to "center" if unset. Accepts CSS background-position values, e.g. "left", "right", "center", or a percentage like "30%".'
                                                    }
                                                >
                                                    <InfoOutlinedIcon
                                                        fontSize="small"
                                                        color="action"
                                                    />
                                                </Tooltip>
                                            </InputAdornment>
                                        )
                                    }}
                                />
                            </>
                        )}
                        <TextField
                            size="small"
                            value={editEvent.config?.pollInterval || 30000}
                            onChange={(evt) => {
                                setEditEvent((current) => ({
                                    ...current!,
                                    config: {
                                        ...current!.config,
                                        pollInterval: evt.target.value
                                    }
                                }));
                            }}
                            label="Poll Interval"
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <Tooltip
                                            title={
                                                'How often (in milliseconds) the public gallery checks the server for newly uploaded photos. Defaults to 20000 (20 seconds) if unset. Lower values refresh faster but make more requests, e.g. 10000, 20000, 60000.'
                                            }
                                        >
                                            <InfoOutlinedIcon fontSize="small" color="action" />
                                        </Tooltip>
                                    </InputAdornment>
                                )
                            }}
                        />
                        <TextField
                            size="small"
                            value={editEvent.config?.qrSize || 400}
                            onChange={(evt) => {
                                setEditEvent((current) => ({
                                    ...current!,
                                    config: {
                                        ...current!.config,
                                        qrSize: evt.target.value
                                    }
                                }));
                            }}
                            label="QR Size"
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <Tooltip
                                            title={
                                                'The pixel width/height of the generated QR code image on the event QR page. Defaults to 400 if unset. Accepts any positive number, e.g. 300, 400, 600.'
                                            }
                                        >
                                            <InfoOutlinedIcon fontSize="small" color="action" />
                                        </Tooltip>
                                    </InputAdornment>
                                )
                            }}
                        />
                        {editEvent.config?.showHeroImage !== false && (
                            <TextField
                                size="small"
                                multiline
                                rows={8}
                                value={editEvent.config?.text || ''}
                                onChange={(evt) => {
                                    setEditEvent((current) => ({
                                        ...current!,
                                        config: {
                                            ...current!.config,
                                            text: evt.target.value
                                        }
                                    }));
                                }}
                                label="Hero Overlay HTML"
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <Tooltip
                                                title={
                                                    'Raw HTML rendered as an overlay on top of the hero image on the public event page. Leave blank for no overlay. Accepts any HTML, e.g. "<h1>Welcome!</h1>".'
                                                }
                                            >
                                                <InfoOutlinedIcon fontSize="small" color="action" />
                                            </Tooltip>
                                        </InputAdornment>
                                    )
                                }}
                            />
                        )}
                        <FlexRow justifyContent="flex-end">
                            <Button
                                variant="contained"
                                disabled={isSavingConfig}
                                onClick={saveConfig}
                            >
                                {isSavingConfig ? <CircularProgress size={20} /> : 'Save'}
                            </Button>
                        </FlexRow>
                    </FlexColumn>
                )}
            </FlexColumn>
            <ImageCropModal
                open={isCropOpen}
                imageSrc={heroPreviewUrl || currentHeroImageUrl}
                onCancel={() => setIsCropOpen(false)}
                onCropped={onCropped}
            />
            <ImagePreviewModal
                open={isPreviewOpen}
                imageSrc={heroPreviewUrl || currentHeroImageUrl}
                onClose={() => setIsPreviewOpen(false)}
            />
        </>
    );
};
