import React from 'react';
import Cropper, { Area } from 'react-easy-crop';
import ReactCrop, { Crop, PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Slider,
    TextField,
    Typography
} from '@mui/material';
import { FlexColumn, FlexRow } from '../containers/Flex';
import { getCroppedImageBlob, CropArea } from './cropImage';

const CUSTOM_ASPECT = 'custom';

const ASPECT_OPTIONS = [
    { label: 'Custom (Drag Corners)', value: CUSTOM_ASPECT },
    { label: 'Square (1:1)', value: 1 },
    { label: 'Landscape (16:9)', value: 16 / 9 },
    { label: 'Landscape (4:3)', value: 4 / 3 },
    { label: 'Portrait (3:4)', value: 3 / 4 },
    { label: 'Portrait (9:16)', value: 9 / 16 }
];

export const ImageCropModal = ({
    open,
    imageSrc,
    aspect = 16 / 9,
    onCancel,
    onCropped
}: {
    open: boolean;
    imageSrc: string | null;
    aspect?: number;
    onCancel: () => void;
    onCropped: (blob: Blob) => void;
}) => {
    const [crop, setCrop] = React.useState({ x: 0, y: 0 });
    const [zoom, setZoom] = React.useState(1);
    const [cropAspect, setCropAspect] = React.useState<number | typeof CUSTOM_ASPECT>(aspect);
    const [croppedAreaPixels, setCroppedAreaPixels] = React.useState<CropArea | null>(null);
    const [customCrop, setCustomCrop] = React.useState<Crop>();
    const [isCropping, setIsCropping] = React.useState(false);
    const imgRef = React.useRef<HTMLImageElement | null>(null);

    const isCustom = cropAspect === CUSTOM_ASPECT;

    React.useEffect(() => {
        if (open) {
            setCrop({ x: 0, y: 0 });
            setZoom(1);
            setCropAspect(aspect);
            setCroppedAreaPixels(null);
            setCustomCrop(undefined);
        }
    }, [open, imageSrc, aspect]);

    const onCustomImageLoad = (evt: React.SyntheticEvent<HTMLImageElement>) => {
        const { width, height } = evt.currentTarget;
        const initialCrop = centerCrop(
            makeAspectCrop({ unit: '%', width: 80 }, 1, width, height),
            width,
            height
        );
        setCustomCrop(initialCrop);
        setCroppedAreaPixels(
            scaleCropToNatural(initialCrop, evt.currentTarget)
        );
    };

    const scaleCropToNatural = (pixelCrop: Crop, image: HTMLImageElement): CropArea => {
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
        return {
            x: Math.round(pixelCrop.x * scaleX),
            y: Math.round(pixelCrop.y * scaleY),
            width: Math.round(pixelCrop.width * scaleX),
            height: Math.round(pixelCrop.height * scaleY)
        };
    };

    const onCustomCropComplete = (pixelCrop: PixelCrop) => {
        if (!imgRef.current || pixelCrop.width === 0 || pixelCrop.height === 0) {
            return;
        }
        setCroppedAreaPixels(scaleCropToNatural(pixelCrop, imgRef.current));
    };

    const handleCropConfirm = async () => {
        if (!imageSrc || !croppedAreaPixels) {
            return;
        }
        setIsCropping(true);
        try {
            const blob = await getCroppedImageBlob(imageSrc, croppedAreaPixels);
            onCropped(blob);
        } finally {
            setIsCropping(false);
        }
    };

    return (
        <Dialog open={open} onClose={onCancel} fullWidth maxWidth="sm">
            <DialogTitle>Crop Image</DialogTitle>
            <DialogContent>
                <FlexColumn gap={15}>
                    <div
                        style={{
                            position: 'relative',
                            width: '100%',
                            height: isCustom ? 'auto' : 350,
                            display: 'flex',
                            justifyContent: 'center'
                        }}
                    >
                        {imageSrc && !isCustom && (
                            <Cropper
                                image={imageSrc}
                                crop={crop}
                                zoom={zoom}
                                aspect={cropAspect as number}
                                onCropChange={setCrop}
                                onZoomChange={setZoom}
                                onCropComplete={(_area, areaPixels) =>
                                    setCroppedAreaPixels(areaPixels)
                                }
                            />
                        )}
                        {imageSrc && isCustom && (
                            <ReactCrop
                                crop={customCrop}
                                onChange={(_pixelCrop, percentCrop) => setCustomCrop(percentCrop)}
                                onComplete={onCustomCropComplete}
                            >
                                <img
                                    ref={imgRef}
                                    src={imageSrc}
                                    alt="Crop source"
                                    draggable={false}
                                    onLoad={onCustomImageLoad}
                                    style={{ maxWidth: '100%', maxHeight: 350 }}
                                />
                            </ReactCrop>
                        )}
                    </div>
                    <TextField
                        select
                        size="small"
                        label="Aspect Ratio"
                        value={cropAspect}
                        onChange={(evt) => {
                            const value = evt.target.value;
                            setCropAspect(value === CUSTOM_ASPECT ? CUSTOM_ASPECT : Number(value));
                        }}
                    >
                        {ASPECT_OPTIONS.map((option) => (
                            <MenuItem key={option.label} value={option.value}>
                                {option.label}
                            </MenuItem>
                        ))}
                    </TextField>
                    {!isCustom && (
                        <FlexRow gap={10} alignItems="center">
                            <Typography variant="body2">Zoom</Typography>
                            <Slider
                                size="small"
                                min={1}
                                max={3}
                                step={0.1}
                                value={zoom}
                                onChange={(_evt, value) => setZoom(value as number)}
                            />
                        </FlexRow>
                    )}
                </FlexColumn>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCancel}>Cancel</Button>
                <Button
                    variant="contained"
                    disabled={!croppedAreaPixels || isCropping}
                    onClick={handleCropConfirm}
                >
                    Crop
                </Button>
            </DialogActions>
        </Dialog>
    );
};
