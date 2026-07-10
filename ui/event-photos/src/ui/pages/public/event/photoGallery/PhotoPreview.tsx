import React from 'react';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import Animate from 'react-smooth';
import { Button, Chip, IconButton, Switch } from '@mui/material';
import { Photo } from '../../../../../models/Photo';
import {
    ChevronLeftSharp,
    ChevronRightSharp,
    LocalOffer,
    Person,
    PersonAdd
} from '@mui/icons-material';
import styles from './photoPreview.css';
import { AddTagController } from './addTagModal/AddTagController';
import { AddPeopleController } from './addTagModal/AddPeopleController';
import { H3, H4, H5, H6 } from '../../../../components/typography/Typography';
import { PhotoMetadata } from './PhotoMetadata';
import { useViewport } from '../../../../context/ViewportContext';
import { useDrag } from '@use-gesture/react';

export const PhotoPreview = ({
    selected,
    prevSelected,
    slideshow,
    actionIcon,
    photos,
    onSelectionChanged,
    onSelectionDone,
    onSlideshowToggled,
    onPhotoUpdated
}: {
    selected: Photo;
    prevSelected?: Photo | null;
    slideshow: boolean;
    photos: Photo[];
    actionIcon?: React.ReactNode;
    onSelectionChanged: (photo: Photo) => any;
    onSelectionDone: () => any;
    onSlideshowToggled: (val: boolean) => any;
    onPhotoUpdated: (photo: Photo) => any;
}) => {
    const animatePhoto = (photo: Photo) => {
        return ({ opacity }) => (
            <div
                style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: '100%' }}
                key={photo?.photoId + '_container'}
            >
                {photo?.contentType.startsWith('image') && (
                    <img
                        src={photo.url}
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            opacity: opacity
                        }}
                    />
                )}
                {photo?.contentType.startsWith('video') && (
                    <video
                        style={{
                            width: '100%',
                            maxHeight: isMobile ? '85vh' : '70vh',
                            opacity: opacity
                        }}
                        src={photo.url}
                        controls
                        autoPlay={slideshow}
                        playsInline
                    />
                )}
            </div>
        );
    };
    const { isMobile } = useViewport();
    const [addTag, setAddTag] = React.useState(false);
    const [addPeople, setAddPeople] = React.useState(false);
    const selectedIndex = React.useMemo(() => {
        return photos.findIndex((p) => p.photoId === selected?.photoId);
    }, [photos, selected]);
    const showNext = () => {
        if (selectedIndex >= 0) {
            onSelectionChanged(photos[(selectedIndex + 1) % photos.length]);
        }
    };
    const showPrevious = () => {
        if (selectedIndex >= 0) {
            onSelectionChanged(photos[(photos.length + selectedIndex - 1) % photos.length]);
        }
    };
    const bindSwipe = useDrag(
        ({ swipe: [swipeX] }) => {
            if (swipeX === -1) {
                showNext();
            } else if (swipeX === 1) {
                showPrevious();
            }
        },
        { enabled: isMobile, axis: 'x', filterTaps: true }
    );
    React.useEffect(() => {
        const onKeyDown = (evt: KeyboardEvent) => {
            if (evt.key === 'ArrowRight') {
                showNext();
            } else if (evt.key === 'ArrowLeft') {
                showPrevious();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedIndex, photos]);
    return (
        <>
            <AddTagController
                open={addTag}
                photo={selected}
                onPhotoUpdated={onPhotoUpdated}
                onClose={() => {
                    setAddTag(false);
                }}
            />
            <AddPeopleController
                open={addPeople}
                photo={selected}
                onPhotoUpdated={onPhotoUpdated}
                onClose={() => {
                    setAddPeople(false);
                }}
            />
            <FlexColumn gap={10} fullWidth fullHeight className={styles.previewContainer}>
                <FlexRow justifyContent="space-between">
                    <FlexRow gap={10} alignItems="center">
                        <span>Slideshow </span>
                        <Switch
                            checked={slideshow}
                            onChange={(e) => {
                                onSlideshowToggled(e.target.checked);
                            }}
                        />
                    </FlexRow>
                    {actionIcon || <div />}
                </FlexRow>
                <FlexRow
                    justifyContent="center"
                    style={{
                        position: 'relative',
                        height: isMobile ? '85vh' : '70vh',
                        touchAction: isMobile ? 'pan-y' : undefined
                    }}
                    {...bindSwipe()}
                >
                    {selected && (
                        <Animate
                            from={{ opacity: 0 }}
                            to={{ opacity: 1 }}
                            key={selected?.photoId}
                            duration={1500}
                        >
                            {animatePhoto(selected)}
                        </Animate>
                    )}
                    {prevSelected && (
                        <Animate
                            from={{ opacity: 1 }}
                            to={{ opacity: 0 }}
                            key={prevSelected?.photoId}
                            duration={1500}
                            onAnimationEnd={onSelectionDone}
                        >
                            {animatePhoto(prevSelected)}
                        </Animate>
                    )}
                </FlexRow>
                {selectedIndex >= 0 && (
                    <FlexRow justifyContent="space-between" alignItems="center">
                        <IconButton onClick={showPrevious}>
                            <ChevronLeftSharp />
                        </IconButton>
                        <H6>
                            {selectedIndex + 1} / {photos.length}
                        </H6>
                        <IconButton onClick={showNext}>
                            <ChevronRightSharp />
                        </IconButton>
                    </FlexRow>
                )}
                {selected != null && (
                    <PhotoMetadata
                        photo={selected}
                        onAddTag={() => setAddTag(true)}
                        onAddPeople={() => setAddPeople(true)}
                    />
                )}
            </FlexColumn>
        </>
    );
};
