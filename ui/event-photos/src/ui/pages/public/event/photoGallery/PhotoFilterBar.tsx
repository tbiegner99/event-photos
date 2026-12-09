import { useTranslation } from 'react-i18next';
import React from 'react';
import { Autocomplete, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Button } from '@mui/material';
import { FilterList } from '@mui/icons-material';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { useViewport } from '../../../../context/ViewportContext';
import { Folder } from '../../../../../models/Folder';

export const PhotoFilterBar = ({
    tag,
    author,
    folder,
    tagOptions,
    authorOptions,
    folderOptions,
    foldersEnabled,
    onTagChange,
    onAuthorChange,
    onFolderChange
}: {
    tag: string | null;
    author: string | null;
    folder: Folder | null;
    tagOptions: string[];
    authorOptions: string[];
    folderOptions: Folder[];
    foldersEnabled?: boolean;
    onTagChange: (value: string | null) => void;
    onAuthorChange: (value: string | null) => void;
    onFolderChange: (value: Folder | null) => void;
}) => {
    const { isMobile } = useViewport();
    const { t } = useTranslation();
    const [modalOpen, setModalOpen] = React.useState(false);
    const hasActiveFilter = Boolean(tag || author || folder);

    const filterFields = (
        <>
            <Autocomplete
                size="small"
                style={{ width: isMobile ? '100%' : 220 }}
                options={tagOptions}
                value={tag}
                onChange={(_evt, value) => onTagChange(value)}
                renderInput={(params) => <TextField {...params} label={t('filters.byTag')} />}
            />
            <Autocomplete
                size="small"
                style={{ width: isMobile ? '100%' : 220 }}
                options={authorOptions}
                value={author}
                onChange={(_evt, value) => onAuthorChange(value)}
                renderInput={(params) => <TextField {...params} label={t('filters.byAuthor')} />}
            />
            {foldersEnabled && (
                <Autocomplete
                    size="small"
                    style={{ width: isMobile ? '100%' : 220 }}
                    options={folderOptions}
                    getOptionLabel={(option) => option.name}
                    value={folder}
                    onChange={(_evt, value) => onFolderChange(value)}
                    renderInput={(params) => <TextField {...params} label={t('filters.byFolder')} />}
                />
            )}
        </>
    );

    if (isMobile) {
        return (
            <>
                <IconButton onClick={() => setModalOpen(true)} color={hasActiveFilter ? 'primary' : 'default'}>
                    <FilterList />
                </IconButton>
                <Dialog open={modalOpen} onClose={() => setModalOpen(false)} fullWidth maxWidth="xs">
                    <DialogTitle>{t('filters.title')}</DialogTitle>
                    <DialogContent>
                        <FlexColumn gap={15} style={{ paddingTop: 5 }}>
                            {filterFields}
                        </FlexColumn>
                    </DialogContent>
                    <DialogActions>
                        <Button variant="contained" onClick={() => setModalOpen(false)}>
                            {t('filters.done')}
                        </Button>
                    </DialogActions>
                </Dialog>
            </>
        );
    }

    return (
        <FlexRow gap={15} alignItems="center">
            {filterFields}
        </FlexRow>
    );
};
