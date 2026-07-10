import React from 'react';
import { FlexColumn, FlexRow } from '../../../components/containers/Flex';
import { Button, Drawer, TextField } from '@mui/material';
import { RequireRole } from '../../../components/RequireRole';
import styles from './events.module.css';
import CopyIcon from '@mui/icons-material/CopyAll';
import { DataGrid, GridColDef, GridActionsCellItem } from '@mui/x-data-grid';
import { ImageUpload } from '../../../components/ImageUpload';
import { FileUploadZone } from '../../../components/FileUploadZone';
import { ImageCropModal } from '../../../components/imageCrop/ImageCropModal';
import { ImagePreviewModal } from '../../../components/ImagePreviewModal';
import { DatePicker, TimePicker } from '@mui/x-date-pickers';
import { EventData } from '../../../../models/Event';
import { v4 } from 'uuid';
import dayjs from 'dayjs';
import { LoadedItem } from '../../../../utils/LoadedItem';
import {
    Link as LinkIcon,
    QrCode,
    Settings,
    UploadFile,
    Crop as CropIcon
} from '@mui/icons-material';
import IconButton from '@mui/material/IconButton';
import { Link, useNavigate } from 'react-router-dom';
import { urls } from '../../../../utils/constants';
import { H1, H4, H5 } from '../../../components/typography/Typography';

export const EventsPage = ({
    onSave,
    events
}: {
    onSave: (data: EventData) => Promise<any>;
    events: LoadedItem<EventData[]>;
}) => {
    const columns: GridColDef[] = [
        { field: 'name', headerName: 'Event', flex: 2 },
        { field: 'description', headerName: 'Description', flex: 3 },
        {
            field: 'heroImageId',
            headerName: 'Image',
            flex: 1,
            align: 'center',
            renderCell: (params) => {
                return (
                    <img
                        src={`${process.env.IMAGE_BUCKET_URL}/events/${params.row.eventId}/hero/thumbnails/${params.value}`}
                        alt="Event"
                        style={{ maxWidth: '100%', maxHeight: '100%' }}
                    />
                );
            }
        },
        { field: 'location', headerName: 'Location', flex: 1 },
        { field: 'eventDate', type: 'dateTime', headerName: 'Event Date', width: 180 },
        { field: 'lastModified', type: 'dateTime', headerName: 'Last Modified', width: 180 },
        {
            field: 'actions',
            type: 'actions',
            headerName: 'Actions',
            width: 170,
            cellClassName: 'actions',
            getActions: ({ id }) => {
                return [
                    <Link to={urls.event(id as string)}>
                        <GridActionsCellItem
                            title="Go To Event Page"
                            icon={<LinkIcon />}
                            label="Edit"
                            className="textPrimary"
                            color="inherit"
                        />
                    </Link>,
                    <GridActionsCellItem
                        title="Copy Id"
                        icon={<CopyIcon />}
                        label="Edit"
                        className="textPrimary"
                        onClick={() => {
                            navigator.clipboard.writeText(id as string);
                        }}
                        color="inherit"
                    />,
                    <Link to={urls.eventQR(id as string)} target="_blank">
                        <GridActionsCellItem
                            icon={<QrCode />}
                            label="QR Code"
                            className="textPrimary"
                            color="inherit"
                        />
                    </Link>,
                    <Link to={urls.adminEvent(id as string)}>
                        <GridActionsCellItem
                            title="Manage Event"
                            icon={<Settings />}
                            label="Manage"
                            className="textPrimary"
                            color="inherit"
                        />
                    </Link>
                ];
            }
        }
    ];
    const navigate = useNavigate();
    const [isAdding, setIsAdding] = React.useState(false);
    const [adding, setAdding] = React.useState<Partial<EventData>>({});
    const [heroPreviewUrl, setHeroPreviewUrl] = React.useState<string | null>(null);
    const [isCropOpen, setIsCropOpen] = React.useState(false);
    const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
    const canSave = () => {
        return adding && Boolean(adding.name) && Boolean(adding.location);
    };
    const onHeroImageChange = (files: File[]) => {
        const file = files[0];
        if (!file) {
            return;
        }
        const photoId = v4();
        setHeroPreviewUrl(URL.createObjectURL(file));
        setAdding((current) => ({
            ...current,
            heroImageId: photoId,
            heroImage: {
                photoId,
                eventId: current.eventId!,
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
    const onCropped = (blob: Blob) => {
        setHeroPreviewUrl((current) => {
            if (current) {
                URL.revokeObjectURL(current);
            }
            return URL.createObjectURL(blob);
        });
        setAdding((current) => ({
            ...current,
            heroImage: current.heroImage
                ? {
                      ...current.heroImage,
                      contentType: blob.type || current.heroImage.contentType,
                      size: blob.size,
                      photoData: blob
                  }
                : current.heroImage
        }));
        setIsCropOpen(false);
    };
    return (
        <>
            <FlexColumn gap={15} fullWidth>
                <FlexRow justifyContent="flex-end">
                    <RequireRole roles={['system_admin', 'events_admin']}>
                        <Button
                            onClick={() => {
                                setIsAdding(true);
                                setHeroPreviewUrl(null);
                                setAdding({
                                    eventId: v4(),
                                    description: '',
                                    location: '',
                                    name: '',
                                    heroImageId: '',
                                    config: {},
                                    eventDate: dayjs().toDate(),
                                    createdDate: dayjs().toDate()
                                });
                            }}
                            variant={'contained'}
                        >
                            Create Event
                        </Button>
                    </RequireRole>
                </FlexRow>
                <div className={styles.tableContainer}>
                    <DataGrid
                        columns={columns}
                        getRowId={(row) => row.eventId}
                        rows={events.item || []}
                        loading={events.isLoading()}
                    ></DataGrid>
                </div>
            </FlexColumn>
            <Drawer open={isAdding} anchor={'right'} onClose={() => setIsAdding(false)}>
                <FlexColumn className={styles.addForm} gap={20}>
                    <H4>Add New Event</H4>
                    <FlexColumn style={{ height: '100%' }}>
                        <FlexColumn grow={1} gap={20}>
                            <TextField
                                size="medium"
                                value={adding.name}
                                onChange={(evt) => {
                                    setAdding((adding) => ({ ...adding, name: evt.target.value }));
                                }}
                                label="Name"
                            />
                            <FlexColumn gap={5}>
                                {heroPreviewUrl && (
                                    <div style={{ position: 'relative' }}>
                                        <div
                                            onClick={() => setIsPreviewOpen(true)}
                                            style={{
                                                width: '100%',
                                                height: 150,
                                                backgroundColor: '#efefef',
                                                backgroundImage: `url(${heroPreviewUrl})`,
                                                backgroundSize: 'cover',
                                                backgroundPosition: 'center',
                                                cursor: 'pointer'
                                            }}
                                        />
                                        <IconButton
                                            title="Crop Image"
                                            size="small"
                                            onClick={() => setIsCropOpen(true)}
                                            style={{
                                                position: 'absolute',
                                                top: 4,
                                                right: 4,
                                                backgroundColor: 'rgba(255,255,255,0.8)'
                                            }}
                                        >
                                            <CropIcon fontSize="small" />
                                        </IconButton>
                                    </div>
                                )}
                                <FileUploadZone
                                    accept={['image/*']}
                                    maxFiles={1}
                                    onChange={onHeroImageChange}
                                />
                            </FlexColumn>
                            <TextField
                                size="medium"
                                value={adding.description}
                                onChange={(evt) => {
                                    setAdding((adding) => ({
                                        ...adding,
                                        description: evt.target.value
                                    }));
                                }}
                                label="Description"
                                multiline
                                rows={2}
                            />
                            <TextField
                                size="medium"
                                value={adding.location}
                                onChange={(evt) => {
                                    setAdding((adding) => ({
                                        ...adding,
                                        location: evt.target.value
                                    }));
                                }}
                                label="Location"
                            />
                            <FlexRow gap={10}>
                                <DatePicker
                                    label="Date"
                                    value={adding.eventDate ? dayjs(adding.eventDate) : null}
                                    onChange={(value) => {
                                        setAdding((adding) => ({
                                            ...adding,
                                            eventDate: value!.toDate()
                                        }));
                                    }}
                                />
                                <TimePicker
                                    label="Time"
                                    value={adding.eventDate ? dayjs(adding.eventDate) : null}
                                    onChange={(value) => {
                                        setAdding((adding) => ({
                                            ...adding,
                                            eventDate: value!.toDate()
                                        }));
                                    }}
                                />
                            </FlexRow>
                        </FlexColumn>
                        <FlexRow justifyContent="flex-end" gap={10}>
                            <Button onClick={() => setIsAdding(false)} variant="outlined">
                                Cancel
                            </Button>
                            <Button
                                disabled={!canSave()}
                                onClick={async () => {
                                    await onSave(adding as EventData);
                                    setIsAdding(false);
                                    const newEventId = adding.eventId;
                                    setAdding({});
                                    navigate(urls.adminEvent(newEventId!));
                                }}
                                variant="contained"
                            >
                                Save
                            </Button>
                        </FlexRow>
                    </FlexColumn>
                </FlexColumn>
            </Drawer>
            <ImageCropModal
                open={isCropOpen}
                imageSrc={heroPreviewUrl}
                onCancel={() => setIsCropOpen(false)}
                onCropped={onCropped}
            />
            <ImagePreviewModal
                open={isPreviewOpen}
                imageSrc={heroPreviewUrl}
                onClose={() => setIsPreviewOpen(false)}
            />
        </>
    );
};
