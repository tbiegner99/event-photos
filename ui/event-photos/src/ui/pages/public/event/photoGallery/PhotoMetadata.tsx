import { Button, Chip } from '@mui/material';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { Folder, LocalOffer, Person, PersonAdd } from '@mui/icons-material';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { H4, H6 } from '../../../../components/typography/Typography';
import { Photo } from '../../../../../models/Photo';

export const PhotoMetadata = ({
    photo,
    canEdit = true,
    onAddTag,
    onAddPeople
}: {
    photo: Photo;
    canEdit?: boolean;
    onAddPeople: () => any;
    onAddTag: () => any;
}) => {
    const { t } = useTranslation();
    return (
        <FlexColumn gap={10}>
            <H4>{t('metadata.title')}</H4>
            <FlexRow gap={10} alignItems="center">
                <H6>{t('metadata.author')}</H6>
                <Chip
                    size="small"
                    variant="outlined"
                    color="primary"
                    label={photo.authorName || t('metadata.anonymous')}
                ></Chip>
            </FlexRow>
            <FlexRow gap={10} alignItems="center">
                <H6>{t('metadata.folder')}</H6>
                <Chip
                    size="small"
                    variant="outlined"
                    color="primary"
                    label={
                        <FlexRow gap={5} alignItems="center">
                            <Folder style={{ fontSize: 14 }} />
                            <span>{photo.folderName || t('metadata.none')}</span>
                        </FlexRow>
                    }
                ></Chip>
            </FlexRow>
            <FlexRow gap={10} alignItems="center">
                <H6>{t('metadata.people')}</H6>
                <FlexRow wrap gap={5}>
                    {photo.metadata.people?.map((tag) => (
                        <Chip
                            size="small"
                            variant="filled"
                            color="primary"
                            label={
                                <FlexRow gap={5} alignItems="center">
                                    <Person style={{ fontSize: 14 }} />
                                    <span>{tag}</span>
                                </FlexRow>
                            }
                        ></Chip>
                    ))}
                </FlexRow>
                {canEdit && (
                    <Button
                        onClick={() => {
                            onAddPeople();
                        }}
                        variant="outlined"
                        style={{ height: 30, minWidth: 20, padding: 5 }}
                    >
                        <PersonAdd />
                    </Button>
                )}
            </FlexRow>
            <FlexRow gap={10} alignItems="center">
                <H6>{t('metadata.tags')}</H6>
                <FlexRow wrap gap={5}>
                    {photo.metadata.keywords?.map((tag) => (
                        <Chip
                            size="small"
                            variant="filled"
                            color="primary"
                            label={
                                <FlexRow gap={5} alignItems="center">
                                    <LocalOffer style={{ fontSize: 14 }} />
                                    <span>{tag}</span>
                                </FlexRow>
                            }
                        ></Chip>
                    ))}
                </FlexRow>
                {canEdit && (
                    <Button
                        onClick={() => {
                            onAddTag();
                        }}
                        variant="outlined"
                        size="small"
                        style={{ height: 30, minWidth: 20, padding: 5 }}
                    >
                        <LocalOffer />
                    </Button>
                )}
            </FlexRow>
        </FlexColumn>
    );
};
