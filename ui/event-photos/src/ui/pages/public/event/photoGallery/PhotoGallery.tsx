import React from 'react';
import { LoadedItem } from '../../../../../utils/LoadedItem';
import { Photo } from '../../../../../models/Photo';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { ImageCard } from './ImageCard';
import { useInView } from 'react-intersection-observer';
import { useViewport } from '../../../../context/ViewportContext';
import { FullscreenPhotoViewer } from './FullscreenPhotoViewer';
import { H3, H5 } from '../../../../components/typography/Typography';
import { PhotoFilterBar } from './PhotoFilterBar';
import { Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Folder } from '../../../../../models/Folder';

export const PhotoGallery = ({
    hasMorePhotos,
    onLoadMore,
    onPhotoUpdated,
    canEdit = true,
    showFilters = true,
    photos,
    totalPhotos,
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
    onLoadMore: () => void;
    canEdit?: boolean;
    showFilters?: boolean;
    onPhotoUpdated: (photo: Photo) => void;
    hasMorePhotos: boolean;
    photos: LoadedItem<Photo[]>;
    totalPhotos: number | null;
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
    const [selected, setSelected] = React.useState<Photo | null>(null);
    const { isMobile } = useViewport();
    const { t } = useTranslation();
    const [ref, inView] = useInView();
    const [viewerOpen, setViewerOpen] = React.useState(false);

    React.useEffect(() => {
        if (inView) {
            onLoadMore();
        }
    }, [inView, photos.item?.length]);

    return (
        <FlexColumn
            fullHeight
            justifyContent="space-between"
            fullWidth
            style={{ maxWidth: 1440, margin: '0 auto' }}
        >
            <FlexRow fullWidth grow={1}>
                <FlexColumn fullHeight grow={1} gap={20}>
                    <FlexRow
                        justifyContent={isMobile ? 'flex-end' : 'flex-start'}
                        alignItems="center"
                        gap={10}
                    >
                        {isMobile && totalPhotos !== null && (
                            <Typography variant="subtitle2" color="text.secondary">
                                {t('gallery.photoCount', { count: totalPhotos })}
                            </Typography>
                        )}
                        {showFilters && (
                            <PhotoFilterBar
                                tag={tag}
                                author={author}
                                folder={folder}
                                tagOptions={tagOptions}
                                authorOptions={authorOptions}
                                folderOptions={folderOptions}
                                foldersEnabled={foldersEnabled}
                                onTagChange={onTagChange}
                                onAuthorChange={onAuthorChange}
                                onFolderChange={onFolderChange}
                            />
                        )}
                    </FlexRow>
                    <FlexRow wrap gap={15}>
                        {photos.item?.map((photo) => (
                            <ImageCard
                                key={photo.photoId}
                                photo={photo}
                                onSelect={() => {
                                    setViewerOpen(true);
                                    setSelected(photo);
                                }}
                                selected={selected?.photoId === photo.photoId}
                            />
                        ))}
                    </FlexRow>
                    <FlexRow justifyContent="center">
                        {hasMorePhotos ? (
                            <H5 ref={ref} sx={{ fontSize: '1rem' }}>
                                {t('gallery.loadMore')}
                            </H5>
                        ) : (
                            <H5 sx={{ fontSize: '1rem' }}>{t('gallery.allLoaded')}</H5>
                        )}
                    </FlexRow>
                    <div />
                </FlexColumn>
                <FullscreenPhotoViewer
                    selected={selected}
                    photos={photos.item || []}
                    onPhotoUpdated={onPhotoUpdated}
                    canEdit={canEdit}
                    open={viewerOpen}
                    onSelectionChanged={setSelected}
                    onClose={() => setViewerOpen(false)}
                />
            </FlexRow>
        </FlexColumn>
    );
};
