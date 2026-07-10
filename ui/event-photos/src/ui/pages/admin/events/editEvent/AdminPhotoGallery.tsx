import React from 'react';
import { useInView } from 'react-intersection-observer';
import {
    Autocomplete,
    Button,
    Checkbox,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    TextField,
    Tooltip,
    Typography
} from '@mui/material';
import { Delete, Download, Folder as FolderIcon, LocalOffer, Person } from '@mui/icons-material';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { H5 } from '../../../../components/typography/Typography';
import { ImageCard } from '../../../public/event/photoGallery/ImageCard';
import { LoadedItem } from '../../../../../utils/LoadedItem';
import { Photo, PhotoFilters } from '../../../../../models/Photo';
import { PageInfo } from '../../../../../models/Pagination';
import { Folder } from '../../../../../models/Folder';
import { Services } from '../../../../../dependencies';

const PHOTO_PAGE_SIZE = 50;

const NONE_FOLDER: Folder = {
    folderId: '',
    eventId: '',
    name: '<None>',
    createdDate: '',
    lastModified: '',
    photoCount: 0
};

export const AdminPhotoGallery = ({
    eventId,
    foldersEnabled,
    initialFolderId
}: {
    eventId: string;
    foldersEnabled?: boolean;
    initialFolderId?: string;
}) => {
    const [photos, setPhotos] = React.useState<LoadedItem<Photo[]>>(LoadedItem.unloaded());
    const [pageInfo, setPageInfo] = React.useState<PageInfo>({ page: 0, pageSize: PHOTO_PAGE_SIZE });
    const [hasMorePhotos, setHasMorePhotos] = React.useState(true);
    const [tag, setTag] = React.useState<string | null>(null);
    const [author, setAuthor] = React.useState<string | null>(null);
    const [folderFilter, setFolderFilter] = React.useState<Folder | null>(null);
    const [tagOptions, setTagOptions] = React.useState<string[]>([]);
    const [authorOptions, setAuthorOptions] = React.useState<string[]>([]);
    const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
    const [isDownloading, setIsDownloading] = React.useState(false);
    const [isTagDialogOpen, setIsTagDialogOpen] = React.useState(false);
    const [pendingTags, setPendingTags] = React.useState<string[]>([]);
    const [isApplyingTags, setIsApplyingTags] = React.useState(false);
    const [isAuthorDialogOpen, setIsAuthorDialogOpen] = React.useState(false);
    const [pendingAuthorName, setPendingAuthorName] = React.useState<string | null>(null);
    const [isApplyingAuthor, setIsApplyingAuthor] = React.useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [folderOptions, setFolderOptions] = React.useState<Folder[]>([]);
    const [isFolderDialogOpen, setIsFolderDialogOpen] = React.useState(false);
    const [pendingFolder, setPendingFolder] = React.useState<Folder | null>(null);
    const [isApplyingFolder, setIsApplyingFolder] = React.useState(false);
    const [ref, inView] = useInView();

    const refreshFilterOptions = () => {
        Services.events.getUniqueTags(eventId).then(setTagOptions);
        Services.events.getUniqueAuthors(eventId).then(setAuthorOptions);
    };

    React.useEffect(() => {
        refreshFilterOptions();
        if (foldersEnabled) {
            Services.events
                .getFolders(eventId, { page: 0, pageSize: 100 })
                .then((result) => {
                    setFolderOptions(result.data);
                    if (initialFolderId) {
                        const match = result.data.find((f) => f.folderId === initialFolderId);
                        if (match) {
                            setFolderFilter(match);
                        }
                    }
                });
        }
    }, [eventId, foldersEnabled]);

    const loadPhotos = async (loadPageInfo: PageInfo, append: boolean) => {
        setPhotos((current) => LoadedItem.loading(current.item || undefined));
        const filters: PhotoFilters = {
            eventId,
            tag: tag || undefined,
            author: author || undefined,
            folderId: folderFilter?.folderId || undefined
        };
        const result = await Services.events.loadEventPhotos(eventId, loadPageInfo, filters);
        setHasMorePhotos(result.hasMore);
        setPhotos((current) =>
            LoadedItem.loaded(append ? [...(current.item || []), ...result.data] : result.data)
        );
    };

    React.useEffect(() => {
        setSelectedIds(new Set());
        setPageInfo({ page: 0, pageSize: PHOTO_PAGE_SIZE });
        loadPhotos({ page: 0, pageSize: PHOTO_PAGE_SIZE }, false);
    }, [tag, author, folderFilter]);

    React.useEffect(() => {
        if (inView && hasMorePhotos && !photos.isLoading()) {
            const nextPageInfo = { pageSize: pageInfo.pageSize, page: pageInfo.page + 1 };
            setPageInfo(nextPageInfo);
            loadPhotos(nextPageInfo, true);
        }
    }, [inView, hasMorePhotos, photos.item?.length]);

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

    const downloadSelected = async () => {
        setIsDownloading(true);
        try {
            const blob = await Services.events.downloadSelectedPhotosZip(
                eventId,
                Array.from(selectedIds)
            );
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `event-${eventId}-selected-photos.zip`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } finally {
            setIsDownloading(false);
        }
    };

    const applyBulkTags = async () => {
        if (pendingTags.length === 0) {
            return;
        }
        setIsApplyingTags(true);
        try {
            await Services.events.bulkAddTags(eventId, Array.from(selectedIds), pendingTags);
            refreshFilterOptions();
            setIsTagDialogOpen(false);
            setPendingTags([]);
        } finally {
            setIsApplyingTags(false);
        }
    };

    const applyBulkAuthor = async () => {
        if (!pendingAuthorName) {
            return;
        }
        setIsApplyingAuthor(true);
        try {
            await Services.events.bulkUpdateAuthor(
                eventId,
                Array.from(selectedIds),
                pendingAuthorName
            );
            refreshFilterOptions();
            setIsAuthorDialogOpen(false);
            setPendingAuthorName(null);
            loadPhotos({ page: 0, pageSize: pageInfo.pageSize }, false);
        } finally {
            setIsApplyingAuthor(false);
        }
    };

    const applyBulkFolder = async () => {
        if (!pendingFolder) {
            return;
        }
        setIsApplyingFolder(true);
        try {
            if (pendingFolder.folderId === NONE_FOLDER.folderId) {
                await Services.events.unassignPhotosFromFolder(eventId, Array.from(selectedIds));
            } else {
                await Services.events.assignPhotosToFolder(
                    eventId,
                    Array.from(selectedIds),
                    pendingFolder.folderId
                );
            }
            setIsFolderDialogOpen(false);
            setPendingFolder(null);
        } finally {
            setIsApplyingFolder(false);
        }
    };

    const deleteSelected = async () => {
        setIsDeleting(true);
        try {
            const idsToDelete = new Set(selectedIds);
            await Services.events.bulkDeletePhotos(eventId, Array.from(idsToDelete));
            setPhotos((current) =>
                LoadedItem.loaded((current.item || []).filter((p) => !idsToDelete.has(p.photoId)))
            );
            setSelectedIds(new Set());
            setIsDeleteDialogOpen(false);
            refreshFilterOptions();
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <FlexColumn gap={20} fullWidth>
            <FlexRow justifyContent="space-between" alignItems="center">
                <FlexRow gap={15} alignItems="center">
                    <Autocomplete
                        size="small"
                        style={{ width: 220 }}
                        options={tagOptions}
                        value={tag}
                        onChange={(_evt, value) => setTag(value)}
                        renderInput={(params) => <TextField {...params} label="Filter by Tag" />}
                    />
                    <Autocomplete
                        size="small"
                        style={{ width: 220 }}
                        options={authorOptions}
                        value={author}
                        onChange={(_evt, value) => setAuthor(value)}
                        renderInput={(params) => (
                            <TextField {...params} label="Filter by Author" />
                        )}
                    />
                    {foldersEnabled && (
                        <Autocomplete
                            size="small"
                            style={{ width: 220 }}
                            options={folderOptions}
                            getOptionLabel={(folder) => folder.name}
                            value={folderFilter}
                            onChange={(_evt, value) => setFolderFilter(value)}
                            renderInput={(params) => (
                                <TextField {...params} label="Filter by Folder" />
                            )}
                        />
                    )}
                </FlexRow>
                {selectedIds.size > 0 && (
                    <FlexRow gap={10} alignItems="center">
                        <Typography variant="subtitle2" color="text.secondary">
                            {selectedIds.size} Selected
                        </Typography>
                        <Tooltip title="Add Tags">
                            <IconButton onClick={() => setIsTagDialogOpen(true)}>
                                <LocalOffer />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit Author">
                            <IconButton onClick={() => setIsAuthorDialogOpen(true)}>
                                <Person />
                            </IconButton>
                        </Tooltip>
                        {foldersEnabled && (
                            <Tooltip title="Assign to Folder">
                                <IconButton onClick={() => setIsFolderDialogOpen(true)}>
                                    <FolderIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                        <Tooltip title="Download Selected">
                            <IconButton disabled={isDownloading} onClick={downloadSelected}>
                                {isDownloading ? (
                                    <CircularProgress size={20} />
                                ) : (
                                    <Download />
                                )}
                            </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Selected">
                            <IconButton
                                color="error"
                                onClick={() => setIsDeleteDialogOpen(true)}
                            >
                                <Delete />
                            </IconButton>
                        </Tooltip>
                    </FlexRow>
                )}
            </FlexRow>
            {photos.item && photos.item.length > 0 && (
                <FlexRow gap={10} alignItems="center">
                    <Checkbox
                        size="small"
                        checked={selectedIds.size === photos.item.length}
                        indeterminate={
                            selectedIds.size > 0 && selectedIds.size < photos.item.length
                        }
                        onClick={() => {
                            const allIds = photos.item!.map((p) => p.photoId);
                            setSelectedIds((current) =>
                                current.size === allIds.length ? new Set() : new Set(allIds)
                            );
                        }}
                    />
                    <Typography variant="subtitle2" color="text.secondary">
                        Select All
                    </Typography>
                </FlexRow>
            )}
            <FlexRow wrap gap={15}>
                {photos.item?.map((photo) => (
                    <ImageCard
                        key={photo.photoId}
                        photo={photo}
                        selected={selectedIds.has(photo.photoId)}
                        onSelect={() => toggleSelected(photo.photoId)}
                        leftActions={
                            <Checkbox
                                size="small"
                                checked={selectedIds.has(photo.photoId)}
                                onClick={(evt) => {
                                    evt.stopPropagation();
                                    toggleSelected(photo.photoId);
                                }}
                                style={{ backgroundColor: 'rgba(255,255,255,0.7)', padding: 2 }}
                            />
                        }
                    />
                ))}
            </FlexRow>
            <FlexRow justifyContent="center">
                {hasMorePhotos ? (
                    <H5 ref={ref}>Loading More...</H5>
                ) : (
                    <H5>All Photos Loaded</H5>
                )}
            </FlexRow>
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
                        disabled={pendingTags.length === 0 || isApplyingTags}
                        onClick={applyBulkTags}
                    >
                        {isApplyingTags ? <CircularProgress size={20} /> : 'Apply'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isAuthorDialogOpen}
                onClose={() => setIsAuthorDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Edit Author for {selectedIds.size} Photo(s)</DialogTitle>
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
                        disabled={!pendingAuthorName || isApplyingAuthor}
                        onClick={applyBulkAuthor}
                    >
                        {isApplyingAuthor ? <CircularProgress size={20} /> : 'Apply'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isFolderDialogOpen}
                onClose={() => setIsFolderDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Assign {selectedIds.size} Photo(s) to Folder</DialogTitle>
                <DialogContent>
                    <Autocomplete
                        options={[NONE_FOLDER, ...folderOptions]}
                        getOptionLabel={(folder) => folder.name}
                        value={pendingFolder}
                        onChange={(_evt, value) => setPendingFolder(value)}
                        renderInput={(params) => <TextField {...params} label="Folder" />}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsFolderDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={!pendingFolder || isApplyingFolder}
                        onClick={applyBulkFolder}
                    >
                        {isApplyingFolder ? <CircularProgress size={20} /> : 'Apply'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={isDeleteDialogOpen}
                onClose={() => setIsDeleteDialogOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Delete {selectedIds.size} Photo(s)?</DialogTitle>
                <DialogContent>
                    <Typography>
                        This will permanently delete {selectedIds.size} photo(s) from this event.
                        This cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsDeleteDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        color="error"
                        disabled={isDeleting}
                        onClick={deleteSelected}
                    >
                        {isDeleting ? <CircularProgress size={20} /> : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </FlexColumn>
    );
};
