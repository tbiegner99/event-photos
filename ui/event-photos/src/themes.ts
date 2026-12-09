import { createTheme, Theme, ThemeOptions } from '@mui/material';

import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/lato/latin-400.css';
import '@fontsource/lato/latin-700.css';
import '@fontsource/playfair-display/latin-500.css';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-500.css';
import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-600.css';
import '@fontsource/fraunces/latin-500.css';
import '@fontsource/fraunces/latin-700.css';
import '@fontsource/work-sans/latin-400.css';
import '@fontsource/work-sans/latin-600.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/mountains-of-christmas/latin-400.css';
import '@fontsource/mountains-of-christmas/latin-700.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/oswald/latin-600.css';
import '@fontsource/baloo-2/latin-500.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/creepster/latin-400.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-700.css';
import '@fontsource/dm-serif-display/latin-400.css';
import '@fontsource/pacifico/latin-400.css';
import '@fontsource/poiret-one/latin-400.css';

/** Used for any event that has no theme chosen (or one that no longer exists). */
export const DEFAULT_THEME_ID = 'default';

interface ThemeSpec {
    id: string;
    label: string;
    group: 'Weddings' | 'Holidays & Parties' | 'General';
    /** Colors shown as swatches in the picker */
    swatches: string[];
    headingFont?: string;
    /** Weight to use for headings; defaults to 600. Match a weight the font actually ships. */
    headingWeight?: number;
    bodyFont?: string;
    radius?: number;
    palette: NonNullable<ThemeOptions['palette']>;
}

const serif = (name: string) => `'${name}', Georgia, 'Times New Roman', serif`;
const sans = (name: string) => `'${name}', 'Helvetica Neue', Arial, sans-serif`;

const SPECS: ThemeSpec[] = [
    {
        id: 'default',
        label: 'Default',
        group: 'General',
        swatches: ['#f6f7f9', '#2563eb', '#111827'],
        headingFont: sans('DM Sans'),
        headingWeight: 700,
        bodyFont: sans('DM Sans'),
        radius: 10,
        palette: {
            mode: 'light',
            primary: { main: '#2563eb' },
            secondary: { main: '#475569' },
            background: { default: '#f6f7f9', paper: '#ffffff' },
            text: { primary: '#111827', secondary: '#6b7280' }
        }
    },
    {
        id: 'classic-ivory',
        label: 'Classic Ivory',
        group: 'Weddings',
        swatches: ['#fbf7ef', '#b08d57', '#2f2b26'],
        headingFont: serif('Cormorant Garamond'),
        bodyFont: sans('Lato'),
        radius: 2,
        palette: {
            mode: 'light',
            primary: { main: '#b08d57' },
            secondary: { main: '#6b5b45' },
            background: { default: '#fbf7ef', paper: '#fffdf8' },
            text: { primary: '#2f2b26', secondary: '#6b625a' }
        }
    },
    {
        id: 'blush-garden',
        label: 'Blush Garden',
        group: 'Weddings',
        swatches: ['#fdf4f2', '#c98d93', '#8aa38b'],
        headingFont: serif('Playfair Display'),
        bodyFont: sans('Jost'),
        radius: 12,
        palette: {
            mode: 'light',
            primary: { main: '#c98d93' },
            secondary: { main: '#8aa38b' },
            background: { default: '#fdf4f2', paper: '#fffaf9' },
            text: { primary: '#4a3b3d', secondary: '#7d6a6c' }
        }
    },
    {
        id: 'black-tie',
        label: 'Black Tie',
        group: 'Weddings',
        swatches: ['#121212', '#d4b87a', '#f5f1e8'],
        headingFont: serif('Playfair Display'),
        bodyFont: sans('Montserrat'),
        radius: 2,
        palette: {
            mode: 'dark',
            primary: { main: '#d4b87a' },
            secondary: { main: '#f5f1e8' },
            background: { default: '#121212', paper: '#1c1c1c' },
            text: { primary: '#f5f1e8', secondary: '#b9b2a4' }
        }
    },
    {
        id: 'rustic',
        label: 'Rustic',
        group: 'Weddings',
        swatches: ['#f4ecdf', '#3f5b45', '#b9643c'],
        headingFont: serif('Fraunces'),
        bodyFont: sans('Work Sans'),
        radius: 6,
        palette: {
            mode: 'light',
            primary: { main: '#3f5b45' },
            secondary: { main: '#b9643c' },
            background: { default: '#f4ecdf', paper: '#faf5ec' },
            text: { primary: '#33302a', secondary: '#6a645a' }
        }
    },
    {
        id: 'modern',
        label: 'Modern',
        group: 'General',
        swatches: ['#ffffff', '#334155', '#0ea5a4'],
        headingFont: sans('Inter'),
        bodyFont: sans('Inter'),
        radius: 8,
        palette: {
            mode: 'light',
            primary: { main: '#0ea5a4' },
            secondary: { main: '#334155' },
            background: { default: '#ffffff', paper: '#ffffff' },
            text: { primary: '#1e293b', secondary: '#64748b' }
        }
    },
    {
        id: 'playful',
        label: 'Playful',
        group: 'General',
        swatches: ['#fff8ec', '#ff6b4a', '#2f80ed'],
        headingFont: sans('Fredoka'),
        bodyFont: sans('Nunito'),
        radius: 16,
        palette: {
            mode: 'light',
            primary: { main: '#ff6b4a' },
            secondary: { main: '#2f80ed' },
            background: { default: '#fff8ec', paper: '#ffffff' },
            text: { primary: '#2d2a32', secondary: '#6d6877' }
        }
    },
    {
        id: 'holiday',
        label: 'Holiday',
        group: 'Holidays & Parties',
        swatches: ['#fbf8f3', '#b3202a', '#1f5d3a'],
        headingFont: serif('Mountains of Christmas'),
        headingWeight: 700,
        bodyFont: sans('Lato'),
        radius: 8,
        palette: {
            mode: 'light',
            primary: { main: '#b3202a' },
            secondary: { main: '#1f5d3a' },
            background: { default: '#fbf8f3', paper: '#ffffff' },
            text: { primary: '#2b2420', secondary: '#6c5f57' }
        }
    },
    {
        id: 'fourth-of-july',
        label: '4th of July',
        group: 'Holidays & Parties',
        swatches: ['#fbfaf6', '#1b2a5c', '#c8102e'],
        headingFont: sans('Oswald'),
        bodyFont: sans('Work Sans'),
        radius: 4,
        palette: {
            mode: 'light',
            primary: { main: '#1b2a5c' },
            secondary: { main: '#c8102e' },
            background: { default: '#fbfaf6', paper: '#ffffff' },
            text: { primary: '#1a1f36', secondary: '#5a6075' }
        }
    },
    {
        id: 'birthday',
        label: 'Birthday',
        group: 'Holidays & Parties',
        swatches: ['#fff7fb', '#e91e8c', '#ffc933'],
        headingFont: sans('Baloo 2'),
        headingWeight: 700,
        bodyFont: sans('Nunito'),
        radius: 16,
        palette: {
            mode: 'light',
            primary: { main: '#e91e8c' },
            secondary: { main: '#7b3fe4' },
            background: { default: '#fff7fb', paper: '#ffffff' },
            text: { primary: '#2d1f3a', secondary: '#7a6a88' }
        }
    },
    {
        id: 'halloween',
        label: 'Halloween',
        group: 'Holidays & Parties',
        swatches: ['#14101c', '#ff7a1a', '#8e5bd9'],
        headingFont: sans('Creepster'),
        headingWeight: 400,
        bodyFont: sans('Nunito'),
        radius: 10,
        palette: {
            mode: 'dark',
            primary: { main: '#ff7a1a' },
            secondary: { main: '#8e5bd9' },
            background: { default: '#14101c', paper: '#201a2c' },
            text: { primary: '#f3ece4', secondary: '#b3a8c2' }
        }
    },
    {
        id: 'dusty-blue',
        label: 'Dusty Blue',
        group: 'Weddings',
        swatches: ['#f4f7fa', '#6d8aa8', '#c9b79c'],
        headingFont: serif('Lora'),
        headingWeight: 600,
        bodyFont: sans('Lato'),
        radius: 6,
        palette: {
            mode: 'light',
            primary: { main: '#5f7e9e' },
            secondary: { main: '#b39f80' },
            background: { default: '#f4f7fa', paper: '#ffffff' },
            text: { primary: '#25303b', secondary: '#667585' }
        }
    },
    {
        id: 'burgundy-gold',
        label: 'Burgundy & Gold',
        group: 'Weddings',
        swatches: ['#fbf5f3', '#7b1e3a', '#c4a35a'],
        headingFont: serif('DM Serif Display'),
        headingWeight: 400,
        bodyFont: sans('Jost'),
        radius: 4,
        palette: {
            mode: 'light',
            primary: { main: '#7b1e3a' },
            secondary: { main: '#a8863d' },
            background: { default: '#fbf5f3', paper: '#ffffff' },
            text: { primary: '#2e1a20', secondary: '#7a6168' }
        }
    },
    {
        id: 'valentines',
        label: "Valentine's",
        group: 'Holidays & Parties',
        swatches: ['#fff5f7', '#d6264f', '#8c1c3a'],
        headingFont: sans('Pacifico'),
        headingWeight: 400,
        bodyFont: sans('Nunito'),
        radius: 14,
        palette: {
            mode: 'light',
            primary: { main: '#d6264f' },
            secondary: { main: '#8c1c3a' },
            background: { default: '#fff5f7', paper: '#ffffff' },
            text: { primary: '#3a1822', secondary: '#8a6470' }
        }
    },
    {
        id: 'new-years-eve',
        label: "New Year's Eve",
        group: 'Holidays & Parties',
        swatches: ['#0e1222', '#e2c26b', '#c9ced8'],
        headingFont: sans('Poiret One'),
        headingWeight: 400,
        bodyFont: sans('Montserrat'),
        radius: 8,
        palette: {
            mode: 'dark',
            primary: { main: '#e2c26b' },
            secondary: { main: '#c9ced8' },
            background: { default: '#0e1222', paper: '#181d33' },
            text: { primary: '#f4f1e8', secondary: '#a9aec0' }
        }
    }
];

const build = (spec: ThemeSpec): Theme => {
    const heading = { fontFamily: spec.headingFont, fontWeight: spec.headingWeight ?? 600 };
    return createTheme({
        palette: spec.palette,
        shape: { borderRadius: spec.radius ?? 4 },
        typography: {
            fontFamily: spec.bodyFont,
            h1: heading,
            h2: heading,
            h3: heading,
            h4: heading,
            h5: heading,
            h6: heading,
            button: { textTransform: 'none', fontFamily: spec.bodyFont }
        }
    });
};

const built = new Map<string, Theme>();

/** Options for the admin picker. */
export const THEME_OPTIONS = SPECS.map(({ id, label, group, swatches }) => ({
    id,
    label,
    group,
    swatches
}));

export const getEventTheme = (id?: string | null): Theme => {
    const spec = SPECS.find((s) => s.id === id) ?? SPECS.find((s) => s.id === DEFAULT_THEME_ID)!;
    if (!built.has(spec.id)) {
        built.set(spec.id, build(spec));
    }
    return built.get(spec.id)!;
};
