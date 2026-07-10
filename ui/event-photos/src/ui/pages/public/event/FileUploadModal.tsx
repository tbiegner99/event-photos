import {
    Autocomplete,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import React, { useEffect } from 'react';
import { Photo } from '../../../../models/Photo';
import { EventData } from '../../../../models/Event';
import { Folder } from '../../../../models/Folder';
import { v4 } from 'uuid';
import { useAuthor } from '../../../context/AuthorContext';
import { FlexColumn, FlexRow } from '../../../components/containers/Flex';
import { ImageCard } from './photoGallery/ImageCard';
import { AccountCircle, Delete, LocalOffer, Person, PersonAdd } from '@mui/icons-material';
import { AddPeopleController } from './photoGallery/addTagModal/AddPeopleController';
import { AddTagController } from './photoGallery/addTagModal/AddTagController';
import { Services } from '../../../../dependencies';

export const FileUploadModal = ({
    eventId,
    event,
    files,
    onClose,

    onUpload
}: {
    eventId: string;
    event: EventData;
    files: File[] | null;
    onClose: () => any;
    onUpload: (photo: Photo[]) => any;
}) => {
    const [selected, setSelected] = React.useState<Photo | null>(null);
    const [editTags, setEditTags] = React.useState(false);
    const [editPeople, setEditPeople] = React.useState(false);
    const [photos, setPhotos] = React.useState<Photo[]>([]);
    const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
    const [tagOptions, setTagOptions] = React.useState<string[]>([]);
    const [peopleOptions, setPeopleOptions] = React.useState<string[]>([]);
    const [authorOptions, setAuthorOptions] = React.useState<string[]>([]);
    const [isTagDialogOpen, setIsTagDialogOpen] = React.useState(false);
    const [pendingTags, setPendingTags] = React.useState<string[]>([]);
    const [isPeopleDialogOpen, setIsPeopleDialogOpen] = React.useState(false);
    const [pendingPeople, setPendingPeople] = React.useState<string[]>([]);
    const [isAuthorDialogOpen, setIsAuthorDialogOpen] = React.useState(false);
    const [pendingAuthorName, setPendingAuthorName] = React.useState<string | null>(null);
    const [folderOptions, setFolderOptions] = React.useState<Folder[]>([]);
    const [selectedFolderName, setSelectedFolderName] = React.useState<string | null>(null);
    const [folderError, setFolderError] = React.useState<string | null>(null);
    const [isUploading, setIsUploading] = React.useState(false);
    const { author, authorName } = useAuthor();
    const foldersEnabled = event.config?.foldersEnabled === true;
    const allowAnonymousFolderCreation = event.config?.allowAnonymousFolderCreation === true;

    useEffect(() => {
        if (eventId) {
            Services.events.getUniqueTags(eventId).then(setTagOptions);
            Services.events.getUniquePeople(eventId).then(setPeopleOptions);
            Services.events.getUniqueAuthors(eventId).then(setAuthorOptions);
            if (foldersEnabled) {
                Services.events.getFoldersPublic(eventId).then(setFolderOptions);
            }
        }
    }, [eventId, foldersEnabled]);

    useEffect(() => {
        if (files) {
            const mediaFiles = files.filter(
                (file) => file.type.startsWith('image/') || file.type.startsWith('video/')
            );
            const photos = mediaFiles.map((file) => {
                const url = URL.createObjectURL(file);
                return {
                    photoId: v4(),
                    eventId: eventId,
                    contentType: file.type,
                    size: file.size,
                    name: file.name,
                    role: 'event',
                    author,
                    authorName,
                    url,
                    thumbnailUrl: url,
                    photoData: file,
                    metadata: {
                        people: [],
                        keywords: []
                    },
                    created: new Date().toISOString()
                } as Photo;
            });
            setPhotos(photos);
            setSelectedIds(new Set());
        } else {
            setPhotos([]);
            setSelectedIds(new Set());
        }
    }, [files]);

    const toggleSelected = (photoId: string) => {
        setSelectedIds((current) => {
            const next = new Set(current);
            if (next.has(photoId)) {
                next.delete(photoId);
            } else {
                next.add(photoId);
            }
            return next;
        });
    };

    const applyBulkTags = () => {
        if (pendingTags.length === 0) {
            return;
        }
        setPhotos((current) =>
            current.map((photo) => {
                if (!selectedIds.has(photo.photoId)) {
                    return photo;
                }
                const existing: string[] = photo.metadata.keywords || [];
                const merged = Array.from(new Set([...existing, ...pendingTags]));
                return { ...photo, metadata: { ...photo.metadata, keywords: merged } };
            })
        );
        setIsTagDialogOpen(false);
        setPendingTags([]);
    };

    const applyBulkPeople = () => {
        if (pendingPeople.length === 0) {
            return;
        }
        setPhotos((current) =>
            current.map((photo) => {
                if (!selectedIds.has(photo.photoId)) {
                    return photo;
                }
                const existing: string[] = photo.metadata.people || [];
                const merged = Array.from(new Set([...existing, ...pendingPeople]));
                return { ...photo, metadata: { ...photo.metadata, people: merged } };
            })
        );
        setIsPeopleDialogOpen(false);
        setPendingPeople([]);
    };

    const applyBulkAuthor = () => {
        if (!pendingAuthorName) {
            return;
        }
        setPhotos((current) =>
            current.map((photo) =>
                selectedIds.has(photo.photoId)
                    ? { ...photo, authorName: pendingAuthorName }
                    : photo
            )
        );
        setIsAuthorDialogOpen(false);
        setPendingAuthorName(null);
    };

    const deleteSelected = () => {
        const newPhotos = photos.filter((photo) => !selectedIds.has(photo.photoId));
        setPhotos(newPhotos);
        setSelectedIds(new Set());
        if (newPhotos.length === 0) {
            onClose();
        }
    };

    const resolveFolderId = async (): Promise<string | undefined> => {
        if (!foldersEnabled || !selectedFolderName) {
            return undefined;
        }
        const existing = folderOptions.find((f) => f.name === selectedFolderName);
        if (existing) {
            return existing.folderId;
        }
        if (!allowAnonymousFolderCreation) {
            setFolderError(
                `Folder "${selectedFolderName}" doesn't exist and creating new folders isn't allowed. Choose an existing folder.`
            );
            return undefined;
        }
        const created = await Services.events.createFolderPublic(eventId, selectedFolderName);
        setFolderOptions((current) => [...current, created]);
        return created.folderId;
    };

    const handleUploadClick = async () => {
        setFolderError(null);
        setIsUploading(true);
        try {
            const folderId = await resolveFolderId();
            if (foldersEnabled && selectedFolderName && !folderId) {
                return;
            }
            const photosToUpload = folderId ? photos.map((p) => ({ ...p, folderId })) : photos;
            await onUpload(photosToUpload);
        } catch (err: any) {
            setFolderError(
                err?.response?.data?.message || 'Could not create folder. Please try again.'
            );
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <>
            <AddPeopleController
                open={editPeople}
                onClose={() => setEditPeople(false)}
                photo={selected!}
                onPhotoUpdated={(photo) => {
                    const newPhotos = photos.map((p) => (p.photoId === photo.photoId ? photo : p));
                    setPhotos(newPhotos);
                }}
            />
            <AddTagController
                open={editTags}
                onClose={() => setEditTags(false)}
                photo={selected!}
                onPhotoUpdated={(photo) => {
                    const newPhotos = photos.map((p) => (p.photoId === photo.photoId ? photo : p));
                    setPhotos(newPhotos);
                }}
            />
            <Dialog open={!!files} onClose={onClose} fullWidth maxWidth="md">
                <DialogTitle>Upload Files</DialogTitle>
                <DialogContent>
                    {foldersEnabled &&
                        (folderOptions.length > 0 || allowAnonymousFolderCreation) && (
                            <FlexRow style={{ marginBottom: 15 }}>
                                <Autocomplete
                                    freeSolo={allowAnonymousFolderCreation}
                                    fullWidth
                                    size="small"
                                    options={folderOptions.map((f) => f.name)}
                                    value={selectedFolderName}
                                    onChange={(_evt, value) => {
                                        setSelectedFolderName(value);
                                        setFolderError(null);
                                    }}
                                    onInputChange={
                                        allowAnonymousFolderCreation
                                            ? (_evt, value) => {
                                                  setSelectedFolderName(value || null);
                                                  setFolderError(null);
                                              }
                                            : undefined
                                    }
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Upload to Folder"
                                            placeholder={
                                                allowAnonymousFolderCreation
                                                    ? 'Select or type a folder name'
                                                    : 'Select a folder'
                                            }
                                            error={Boolean(folderError)}
                                            helperText={folderError}
                                        />
                                    )}
                                />
                            </FlexRow>
                        )}
                    {photos.length > 0 && (
                        <FlexRow gap={10} alignItems="center" style={{ marginBottom: 15 }}>
                            <Checkbox
                                size="small"
                                checked={
                                    photos.length > 0 && selectedIds.size === photos.length
                                }
                                indeterminate={
                                    selectedIds.size > 0 && selectedIds.size < photos.length
                                }
                                onClick={() => {
                                    setSelectedIds((current) =>
                                        current.size === photos.length
                                            ? new Set()
                                            : new Set(photos.map((p) => p.photoId))
                                    );
                                }}
                            />
                            <Typography variant="subtitle2" color="text.secondary">
                                Select All
                            </Typography>
                        </FlexRow>
                    )}
                    {selectedIds.size > 0 && (
                        <FlexRow
                            gap={10}
                            alignItems="center"
                            style={{ marginBottom: 15 }}
                        >
                            <Typography variant="subtitle2" color="text.secondary">
                                {selectedIds.size} Selected
                            </Typography>
                            <Tooltip title="Add Tags">
                                <IconButton onClick={() => setIsTagDialogOpen(true)}>
                                    <LocalOffer />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="Add People">
                                <IconButton onClick={() => setIsPeopleDialogOpen(true)}>
                                    <PersonAdd />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="Set Author">
                                <IconButton onClick={() => setIsAuthorDialogOpen(true)}>
                                    <AccountCircle />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete Selected">
                                <IconButton color="error" onClick={deleteSelected}>
                                    <Delete />
                                </IconButton>
                            </Tooltip>
                        </FlexRow>
                    )}
                    <FlexRow wrap gap={15}>
                        {photos.map((photo) => (
                            <ImageCard
                                size={200}
                                leftActions={
                                    <Checkbox
                                        size="small"
                                        checked={selectedIds.has(photo.photoId)}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            e.nativeEvent.stopImmediatePropagation();
                                            toggleSelected(photo.photoId);
                                        }}
                                        style={{
                                            backgroundColor: 'rgba(255,255,255,0.7)',
                                            borderRadius: '50%',
                                            width: 28,
                                            height: 28,
                                            padding: 2
                                        }}
                                    />
                                }
                                rightActions={
                                    <FlexRow gap={5}>
                                        <IconButton
                                            style={{
                                                color: '#fff',
                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                borderRadius: '50%'
                                            }}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                e.nativeEvent.stopImmediatePropagation();
                                                setSelected(photo);
                                                setEditTags(true);
                                            }}
                                        >
                                            <LocalOffer style={{ fontSize: 12 }} />
                                        </IconButton>
                                        <IconButton
                                            style={{
                                                color: '#fff',
                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                borderRadius: '50%'
                                            }}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                e.nativeEvent.stopImmediatePropagation();
                                                setSelected(photo);
                                                setEditPeople(true);
                                            }}
                                        >
                                            <Person style={{ fontSize: 12 }} />
                                        </IconButton>
                                    </FlexRow>
                                }
                                photo={photo}
                                key={photo.photoId}
                                onSelect={() => toggleSelected(photo.photoId)}
                                selected={selectedIds.has(photo.photoId)}
                            />
                        ))}
                    </FlexRow>
                </DialogContent>
                <DialogActions>
                    <Button color="primary" variant="outlined" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        color="primary"
                        variant="contained"
                        disabled={isUploading}
                        onClick={handleUploadClick}
                    >
                        Upload
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isTagDialogOpen}
                onClose={() => setIsTagDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Add Tags to {selectedIds.size} Photo(s)</DialogTitle>
                <DialogContent>
                    <Autocomplete
                        multiple
                        freeSolo
                        options={tagOptions}
                        value={pendingTags}
                        onChange={(_evt, value) => setPendingTags(value)}
                        renderInput={(params) => (
                            <TextField {...params} label="Tags" placeholder="Add a tag" />
                        )}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsTagDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={pendingTags.length === 0}
                        onClick={applyBulkTags}
                    >
                        Apply
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isPeopleDialogOpen}
                onClose={() => setIsPeopleDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Add People to {selectedIds.size} Photo(s)</DialogTitle>
                <DialogContent>
                    <Autocomplete
                        multiple
                        freeSolo
                        options={peopleOptions}
                        value={pendingPeople}
                        onChange={(_evt, value) => setPendingPeople(value)}
                        renderInput={(params) => (
                            <TextField {...params} label="People" placeholder="Add a person" />
                        )}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsPeopleDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={pendingPeople.length === 0}
                        onClick={applyBulkPeople}
                    >
                        Apply
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isAuthorDialogOpen}
                onClose={() => setIsAuthorDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Set Author for {selectedIds.size} Photo(s)</DialogTitle>
                <DialogContent>
                    <Autocomplete
                        freeSolo
                        options={authorOptions}
                        value={pendingAuthorName}
                        onChange={(_evt, value) => setPendingAuthorName(value)}
                        onInputChange={(_evt, value) => setPendingAuthorName(value)}
                        renderInput={(params) => <TextField {...params} label="Author Name" />}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsAuthorDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={!pendingAuthorName}
                        onClick={applyBulkAuthor}
                    >
                        Apply
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};
