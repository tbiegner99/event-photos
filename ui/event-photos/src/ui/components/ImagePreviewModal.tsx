import React from 'react';
import { Dialog, DialogContent } from '@mui/material';

export const ImagePreviewModal = ({
    open,
    imageSrc,
    onClose
}: {
    open: boolean;
    imageSrc: string | null;
    onClose: () => void;
}) => {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="lg">
            <DialogContent
                style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 0 }}
            >
                {imageSrc && (
                    <img
                        src={imageSrc}
                        alt="Preview"
                        style={{ maxWidth: '90vw', maxHeight: '90vh', display: 'block' }}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
};
