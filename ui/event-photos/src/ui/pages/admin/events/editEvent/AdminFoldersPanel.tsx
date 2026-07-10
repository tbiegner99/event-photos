import React from 'react';
import {
    Button,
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
import {
    DataGrid,
    GridColDef,
    GridActionsCellItem,
    GridSortModel,
    GridPaginationModel
} from '@mui/x-data-grid';
import { Add, Delete, Edit, PhotoLibrary } from '@mui/icons-material';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { Folder, FolderSortField, SortDirection } from '../../../../../models/Folder';
import { Services } from '../../../../../dependencies';
import dayjs from 'dayjs';

const PAGE_SIZE = 10;

export const AdminFoldersPanel = ({
    eventId,
    onViewPhotos
}: {
    eventId: string;
    onViewPhotos: (folder: Folder) => void;
}) => {
    const [folders, setFolders] = React.useState<Folder[]>([]);
    const [isLoading, setIsLoading] = React.useState(false);
    const [page, setPage] = React.useState(0);
    const [total, setTotal] = React.useState(0);
    const [nameFilter, setNameFilter] = React.useState('');
    const [sortField, setSortField] = React.useState<FolderSortField>('name');
    const [sortDirection, setSortDirection] = React.useState<SortDirection>('asc');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);
    const [editingFolder, setEditingFolder] = React.useState<Folder | null>(null);
    const [deletingFolder, setDeletingFolder] = React.useState<Folder | null>(null);
    const [pendingName, setPendingName] = React.useState('');
    const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
    const [isSaving, setIsSaving] = React.useState(false);
    const [isDeleting, setIsDeleting] = React.useState(false);

    const loadFolders = async (
        loadPage: number,
        loadSortField: FolderSortField,
        loadSortDirection: SortDirection,
        loadNameFilter: string
    ) => {
        setIsLoading(true);
        try {
            const result = await Services.events.getFolders(
                eventId,
                { page: loadPage, pageSize: PAGE_SIZE },
                {
                    name: loadNameFilter || undefined,
                    sortField: loadSortField,
                    sortDirection: loadSortDirection
                }
            );
            setTotal(result.total);
            setFolders(result.data);
        } finally {
            setIsLoading(false);
        }
    };

    React.useEffect(() => {
        setPage(0);
        loadFolders(0, sortField, sortDirection, nameFilter);
    }, [eventId]);

    const reload = (nextPage: number = page) => {
        loadFolders(nextPage, sortField, sortDirection, nameFilter);
    };

    const openCreateDialog = () => {
        setPendingName('');
        setErrorMessage(null);
        setIsCreateOpen(true);
    };

    const openEditDialog = (folder: Folder) => {
        setEditingFolder(folder);
        setPendingName(folder.name);
        setErrorMessage(null);
    };

    const closeDialogs = () => {
        setIsCreateOpen(false);
        setEditingFolder(null);
        setPendingName('');
        setErrorMessage(null);
    };

    const extractErrorMessage = (err: any) => {
        return err?.response?.data?.message || 'Something went wrong. Please try again.';
    };

    const createFolder = async () => {
        setIsSaving(true);
        setErrorMessage(null);
        try {
            await Services.events.createFolder(eventId, pendingName);
            closeDialogs();
            reload();
        } catch (err: any) {
            setErrorMessage(extractErrorMessage(err));
        } finally {
            setIsSaving(false);
        }
    };

    const saveEdit = async () => {
        if (!editingFolder) {
            return;
        }
        setIsSaving(true);
        setErrorMessage(null);
        try {
            await Services.events.updateFolder(eventId, editingFolder.folderId, pendingName);
            closeDialogs();
            reload();
        } catch (err: any) {
            setErrorMessage(extractErrorMessage(err));
        } finally {
            setIsSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deletingFolder) {
            return;
        }
        setIsDeleting(true);
        try {
            await Services.events.deleteFolder(eventId, deletingFolder.folderId);
            setDeletingFolder(null);
            reload();
        } finally {
            setIsDeleting(false);
        }
    };

    const columns: GridColDef[] = [
        { field: 'name', headerName: 'Name', flex: 1, minWidth: 150 },
        {
            field: 'createdDate',
            headerName: 'Created',
            width: 160,
            valueFormatter: (value) => dayjs(value).format('MMM D, YYYY')
        },
        {
            field: 'photoCount',
            headerName: 'Photos',
            width: 100,
            sortable: false,
            align: 'center',
            headerAlign: 'center'
        },
        {
            field: 'actions',
            type: 'actions',
            headerName: 'Actions',
            width: 140,
            sortable: false,
            getActions: ({ row }) => [
                <GridActionsCellItem
                    icon={
                        <Tooltip title="View Photos">
                            <PhotoLibrary fontSize="small" />
                        </Tooltip>
                    }
                    label="View Photos"
                    onClick={() => onViewPhotos(row)}
                />,
                <GridActionsCellItem
                    icon={
                        <Tooltip title="Rename">
                            <Edit fontSize="small" />
                        </Tooltip>
                    }
                    label="Rename"
                    onClick={() => openEditDialog(row)}
                />,
                <GridActionsCellItem
                    icon={
                        <Tooltip title="Delete">
                            <Delete fontSize="small" color="error" />
                        </Tooltip>
                    }
                    label="Delete"
                    onClick={() => setDeletingFolder(row)}
                />
            ]
        }
    ];

    return (
        <FlexColumn gap={20} fullWidth>
            <FlexRow justifyContent="space-between" alignItems="center">
                <TextField
                    size="small"
                    label="Filter by Name"
                    value={nameFilter}
                    onChange={(evt) => {
                        setNameFilter(evt.target.value);
                        setPage(0);
                        loadFolders(0, sortField, sortDirection, evt.target.value);
                    }}
                    style={{ width: 250 }}
                />
                <Button variant="contained" startIcon={<Add />} onClick={openCreateDialog}>
                    New Folder
                </Button>
            </FlexRow>
            <div style={{ width: '100%' }}>
                <DataGrid
                    autoHeight
                    density="standard"
                    columns={columns}
                    rows={folders}
                    getRowId={(row) => row.folderId}
                    loading={isLoading}
                    paginationMode="server"
                    sortingMode="server"
                    rowCount={total}
                    paginationModel={{ page, pageSize: PAGE_SIZE }}
                    pageSizeOptions={[PAGE_SIZE]}
                    onPaginationModelChange={(model: GridPaginationModel) => {
                        setPage(model.page);
                        loadFolders(model.page, sortField, sortDirection, nameFilter);
                    }}
                    onSortModelChange={(model: GridSortModel) => {
                        const nextField = (model[0]?.field as FolderSortField) || 'name';
                        const nextDirection = (model[0]?.sort as SortDirection) || 'asc';
                        setSortField(nextField);
                        setSortDirection(nextDirection);
                        setPage(0);
                        loadFolders(0, nextField, nextDirection, nameFilter);
                    }}
                />
            </div>
            <Dialog open={isCreateOpen} onClose={closeDialogs} fullWidth maxWidth="xs">
                <DialogTitle>New Folder</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label="Folder Name"
                        value={pendingName}
                        onChange={(evt) => setPendingName(evt.target.value)}
                        error={Boolean(errorMessage)}
                        helperText={errorMessage}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeDialogs}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={isSaving || pendingName.trim().length === 0}
                        onClick={createFolder}
                    >
                        {isSaving ? <CircularProgress size={20} /> : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog open={Boolean(editingFolder)} onClose={closeDialogs} fullWidth maxWidth="xs">
                <DialogTitle>Rename Folder</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label="Folder Name"
                        value={pendingName}
                        onChange={(evt) => setPendingName(evt.target.value)}
                        error={Boolean(errorMessage)}
                        helperText={errorMessage}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeDialogs}>Cancel</Button>
                    <Button
                        variant="contained"
                        disabled={isSaving || pendingName.trim().length === 0}
                        onClick={saveEdit}
                    >
                        {isSaving ? <CircularProgress size={20} /> : 'Save'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog
                open={Boolean(deletingFolder)}
                onClose={() => setDeletingFolder(null)}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>Delete "{deletingFolder?.name}"?</DialogTitle>
                <DialogContent>
                    <Typography>
                        This will delete the folder. Photos in this folder will not be deleted.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeletingFolder(null)}>Cancel</Button>
                    <Button
                        variant="contained"
                        color="error"
                        disabled={isDeleting}
                        onClick={confirmDelete}
                    >
                        {isDeleting ? <CircularProgress size={20} /> : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </FlexColumn>
    );
};
