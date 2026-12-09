import React from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t } = useTranslation();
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
                        {t('actions.resume')}
                    </Button>
                    <Button color="inherit" size="small" onClick={onDiscard}>
                        {t('actions.discard')}
                    </Button>
                </>
            }
        >
            {t('upload.unfinished', { count: uploads.length })}
            {needsReselect && t('upload.reselect')}
            {message && ` ${message}`}
        </Alert>
    );
};
