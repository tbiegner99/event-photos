import { createTheme, Theme, ThemeOptions } from '@mui/material';
import { theme as defaultTheme } from './theme';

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

export const DEFAULT_THEME_ID = 'none';

interface ThemeSpec {
    id: string;
    label: string;
    group: 'Weddings' | 'General';
    /** Colors shown as swatches in the picker */
    swatches: string[];
    headingFont?: string;
    bodyFont?: string;
    radius?: number;
    palette: NonNullable<ThemeOptions['palette']>;
}

const serif = (name: string) => `'${name}', Georgia, 'Times New Roman', serif`;
const sans = (name: string) => `'${name}', 'Helvetica Neue', Arial, sans-serif`;

const SPECS: ThemeSpec[] = [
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
    }
];

const build = (spec: ThemeSpec): Theme => {
    const heading = { fontFamily: spec.headingFont, fontWeight: 600 };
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

/** Options for the admin picker; "none" is the original look. */
export const THEME_OPTIONS = [
    { id: DEFAULT_THEME_ID, label: 'None (default)', group: 'General', swatches: [] as string[] },
    ...SPECS.map(({ id, label, group, swatches }) => ({ id, label, group, swatches }))
];

export const isThemed = (id?: string | null) => Boolean(id && SPECS.some((s) => s.id === id));

export const getEventTheme = (id?: string | null): Theme => {
    const spec = SPECS.find((s) => s.id === id);
    if (!spec) {
        return defaultTheme;
    }
    if (!built.has(spec.id)) {
        built.set(spec.id, build(spec));
    }
    return built.get(spec.id)!;
};
