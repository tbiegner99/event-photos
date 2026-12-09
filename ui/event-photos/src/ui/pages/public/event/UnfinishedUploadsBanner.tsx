import React from 'react';
import { Alert, Button } from '@mui/material';
import { StoredUpload } from '../../../../uploads/uploadStore';

export const UnfinishedUploadsBanner = ({
    uploads,
    message,
    onResume,
    onDiscard
}: {
    uploads: StoredUpload[];
    message?: string | null;
    onResume: () => void;
    onDiscard: () => void;
}) => {
    if (uploads.length === 0) {
        return null;
    }
    const needsReselect = uploads.some((upload) => upload.source === 'picker');
    return (
        <Alert
            severity="info"
            action={
                <>
                    <Button color="inherit" size="small" onClick={onResume}>
                        Resume
                    </Button>
                    <Button color="inherit" size="small" onClick={onDiscard}>
                        Discard
                    </Button>
                </>
            }
        >
            {uploads.length === 1
                ? '1 upload did not finish.'
                : `${uploads.length} uploads did not finish.`}
            {needsReselect && ' Resuming will ask you to choose those files again.'}
            {message && ` ${message}`}
        </Alert>
    );
};
