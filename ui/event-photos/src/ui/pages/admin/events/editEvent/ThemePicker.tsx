import React from 'react';
import { ButtonBase, FormLabel, Typography } from '@mui/material';
import { FlexColumn, FlexRow } from '../../../../components/containers/Flex';
import { DEFAULT_THEME_ID, THEME_OPTIONS } from '../../../../../themes';

export const ThemePicker = ({
    value,
    onChange
}: {
    value?: string;
    onChange: (themeId: string) => void;
}) => {
    const selected = THEME_OPTIONS.some((t) => t.id === value) ? value : DEFAULT_THEME_ID;
    const groups = ['General', 'Weddings', 'Holidays & Parties'] as const;
    return (
        <FlexColumn gap={10}>
            <FormLabel>Theme</FormLabel>
            {groups.map((group) => (
                <FlexColumn gap={6} key={group}>
                    <Typography variant="caption" color="text.secondary">
                        {group}
                    </Typography>
                    <FlexRow wrap gap={10}>
                        {THEME_OPTIONS.filter((t) => t.group === group).map((option) => (
                            <ButtonBase
                                key={option.id}
                                onClick={() => onChange(option.id)}
                                aria-pressed={selected === option.id}
                                style={{
                                    flexDirection: 'column',
                                    alignItems: 'flex-start',
                                    gap: 6,
                                    padding: '8px 12px',
                                    borderRadius: 8,
                                    minWidth: 130,
                                    border:
                                        selected === option.id
                                            ? '2px solid #1976d2'
                                            : '2px solid rgba(0,0,0,0.15)'
                                }}
                            >
                                <FlexRow gap={4} style={{ minHeight: 16 }}>
                                    {option.swatches.map((color) => (
                                        <span
                                            key={color}
                                            style={{
                                                width: 16,
                                                height: 16,
                                                borderRadius: '50%',
                                                background: color,
                                                border: '1px solid rgba(0,0,0,0.2)'
                                            }}
                                        />
                                    ))}
                                </FlexRow>
                                <Typography variant="body2">{option.label}</Typography>
                            </ButtonBase>
                        ))}
                    </FlexRow>
                </FlexColumn>
            ))}
        </FlexColumn>
    );
};
