import { useTranslation } from 'react-i18next';
import { Drawer, IconButton, alpha, useTheme } from '@mui/material';
import React from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Close,
    InfoOutlined,
    ZoomIn,
    ZoomOut
} from '@mui/icons-material';
import { useGesture } from '@use-gesture/react';
import styles from './fullscreenPhotoViewer.css';
import { Photo } from '../../../../../models/Photo';
import { PhotoMetadata } from './PhotoMetadata';
import { AddTagController } from './addTagModal/AddTagController';
import { AddPeopleController } from './addTagModal/AddPeopleController';

export const FullscreenPhotoViewer = ({
    open,
    selected,
    photos,
    onSelectionChanged,
    onClose,
    onPhotoUpdated,
    canEdit = true
}: {
    selected: Photo | null;
    photos: Photo[];
    onSelectionChanged: (photo: Photo) => void;
    onClose: () => void;
    onPhotoUpdated: (photo: Photo) => void;
    canEdit?: boolean;
    open: boolean;
}) => {
    const muiTheme = useTheme();
    const { t } = useTranslation();
    const [showInfo, setShowInfo] = React.useState(false);
    const [addTag, setAddTag] = React.useState(false);
    const [addPeople, setAddPeople] = React.useState(false);
    const ribbonRef = React.useRef<HTMLDivElement>(null);

    const selectedIndex = React.useMemo(
        () => photos.findIndex((p) => p.photoId === selected?.photoId),
        [photos, selected]
    );
    const go = (delta: number) => {
        if (selectedIndex < 0 || photos.length === 0) return;
        onSelectionChanged(photos[(selectedIndex + delta + photos.length) % photos.length]);
    };
    const MAX_SCALE = 5;
    const stageRef = React.useRef<HTMLDivElement>(null);
    const lastTap = React.useRef(0);
    const [zoom, setZoom] = React.useState({ scale: 1, x: 0, y: 0 });

    const clampZoom = (scale: number, x: number, y: number) => {
        const s = Math.min(MAX_SCALE, Math.max(1, scale));
        const rect = stageRef.current?.getBoundingClientRect();
        const maxX = rect ? (rect.width * (s - 1)) / 2 : 0;
        const maxY = rect ? (rect.height * (s - 1)) / 2 : 0;
        return {
            scale: s,
            x: s === 1 ? 0 : Math.min(maxX, Math.max(-maxX, x)),
            y: s === 1 ? 0 : Math.min(maxY, Math.max(-maxY, y))
        };
    };

    // start each photo un-zoomed
    React.useEffect(() => {
        setZoom({ scale: 1, x: 0, y: 0 });
    }, [selected?.photoId]);

    const bindGestures = useGesture(
        {
            onPinch: ({ offset: [scale] }) => {
                setZoom((z) => clampZoom(scale, z.x, z.y));
            },
            onWheel: ({ delta: [, dy], event }) => {
                event.preventDefault?.();
                setZoom((z) => clampZoom(z.scale * Math.exp(-dy * 0.005), z.x, z.y));
            },
            onDrag: ({
                pinching,
                cancel,
                movement: [mx, my],
                memo,
                swipe: [swipeX],
                tap,
                last
            }) => {
                if (pinching) return cancel();
                if (tap) {
                    const now = Date.now();
                    if (now - lastTap.current < 300) {
                        setZoom((z) => (z.scale > 1 ? clampZoom(1, 0, 0) : clampZoom(2.5, 0, 0)));
                        lastTap.current = 0;
                    } else {
                        lastTap.current = now;
                    }
                    return;
                }
                if (zoom.scale > 1) {
                    const start = memo ?? [zoom.x, zoom.y];
                    setZoom((z) => clampZoom(z.scale, start[0] + mx, start[1] + my));
                    return start;
                }
                if (last) {
                    if (swipeX === -1) go(1);
                    else if (swipeX === 1) go(-1);
                }
            }
        },
        {
            drag: { filterTaps: true, axis: undefined },
            pinch: {
                scaleBounds: { min: 1, max: MAX_SCALE },
                from: () => [zoom.scale, 0],
                rubberband: false
            },
            wheel: { eventOptions: { passive: false } }
        }
    );

    // keep the active thumbnail centered in the ribbon
    React.useEffect(() => {
        const el = ribbonRef.current?.querySelector<HTMLElement>(`[data-active="true"]`);
        el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }, [selected?.photoId, open]);

    React.useEffect(() => {
        if (!open) return;
        const onKeyDown = (evt: KeyboardEvent) => {
            if (addTag || addPeople) return;
            const target = evt.target as HTMLElement | null;
            if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
            if (evt.key === 'ArrowRight') go(1);
            else if (evt.key === 'ArrowLeft') go(-1);
            else if (evt.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, selectedIndex, photos, addTag, addPeople]);

    React.useEffect(() => {
        if (!open) setShowInfo(false);
    }, [open]);

    if (!selected) return null;

    return (
        <Drawer
            open={open}
            anchor="right"
            variant="persistent"
            PaperProps={{
                className: styles.paper,
                style: { background: muiTheme.palette.background.default }
            }}
        >
            <AddTagController
                open={addTag}
                photo={selected}
                onPhotoUpdated={onPhotoUpdated}
                onClose={() => setAddTag(false)}
            />
            <AddPeopleController
                open={addPeople}
                photo={selected}
                onPhotoUpdated={onPhotoUpdated}
                onClose={() => setAddPeople(false)}
            />
            <div
                className={styles.viewer}
                style={
                    {
                        '--v-bg': muiTheme.palette.background.default,
                        '--v-fg': muiTheme.palette.text.primary,
                        '--v-chrome': alpha(muiTheme.palette.background.paper, 0.8),
                        '--v-chrome-solid': alpha(muiTheme.palette.background.paper, 0.95),
                        '--v-accent': muiTheme.palette.primary.main,
                        '--v-font': muiTheme.typography.fontFamily
                    } as React.CSSProperties
                }
            >
                <div className={styles.topBar}>
                    <IconButton className={styles.light} onClick={onClose}>
                        <Close />
                    </IconButton>
                    <span className={styles.counter}>
                        {selectedIndex + 1} / {photos.length}
                    </span>
                    <div className={styles.topActions}>
                        {!selected.contentType.startsWith('video') && (
                            <>
                                <IconButton
                                    className={styles.light}
                                    aria-label={t('viewer.zoomOut')}
                                    disabled={zoom.scale <= 1}
                                    onClick={() =>
                                        setZoom((z) => clampZoom(z.scale / 1.5, z.x, z.y))
                                    }
                                >
                                    <ZoomOut />
                                </IconButton>
                                <IconButton
                                    className={styles.light}
                                    aria-label={t('viewer.zoomIn')}
                                    disabled={zoom.scale >= MAX_SCALE}
                                    onClick={() =>
                                        setZoom((z) => clampZoom(z.scale * 1.5, z.x, z.y))
                                    }
                                >
                                    <ZoomIn />
                                </IconButton>
                            </>
                        )}
                        <IconButton className={styles.light} onClick={() => setShowInfo((v) => !v)}>
                            <InfoOutlined />
                        </IconButton>
                    </div>
                </div>

                <div className={styles.stage} ref={stageRef} {...bindGestures()}>
                    {selected.contentType.startsWith('video') ? (
                        <video
                            key={selected.photoId}
                            className={styles.media}
                            src={selected.url}
                            controls
                            playsInline
                        />
                    ) : (
                        <img
                            key={selected.photoId}
                            className={styles.media}
                            src={selected.url}
                            draggable={false}
                            style={{
                                transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
                                transition: 'transform 0.05s linear'
                            }}
                        />
                    )}
                    <IconButton
                        className={`${styles.navArrow} ${styles.navLeft}`}
                        onClick={() => go(-1)}
                        aria-label={t('viewer.previous')}
                    >
                        <ChevronLeft />
                    </IconButton>
                    <IconButton
                        className={`${styles.navArrow} ${styles.navRight}`}
                        onClick={() => go(1)}
                        aria-label={t('viewer.next')}
                    >
                        <ChevronRight />
                    </IconButton>
                </div>

                <div className={styles.ribbon} ref={ribbonRef}>
                    {photos.map((p) => (
                        <div
                            key={p.photoId}
                            data-active={p.photoId === selected.photoId}
                            className={`${styles.thumb} ${
                                p.photoId === selected.photoId ? styles.thumbActive : ''
                            }`}
                            style={{ backgroundImage: `url('${p.thumbnailUrl}')` }}
                            onClick={() => onSelectionChanged(p)}
                        />
                    ))}
                </div>

                <div
                    className={`${styles.info} ${showInfo ? styles.infoOpen : ''}`}
                    style={{
                        background: muiTheme.palette.background.paper,
                        color: muiTheme.palette.text.primary
                    }}
                >
                    <div className={styles.infoHeader}>
                        <IconButton onClick={() => setShowInfo(false)}>
                            <Close />
                        </IconButton>
                    </div>
                    <PhotoMetadata
                        photo={selected}
                        canEdit={canEdit}
                        onAddTag={() => setAddTag(true)}
                        onAddPeople={() => setAddPeople(true)}
                    />
                </div>
            </div>
        </Drawer>
    );
};
