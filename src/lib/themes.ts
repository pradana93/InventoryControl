export type ThemeName = 'emerald' | 'ocean' | 'sunset' | 'violet' | 'rose';
export type ThemeMode = 'light' | 'dark';

export interface ThemeDef {
  name: ThemeName;
  label: string;
  description: string;
  /** Representative colors (oklch) for swatch chips in the UI. */
  swatches: {
    primary: string;
    accent: string;
    background: string;
  };
}

export const THEMES: ThemeDef[] = [
  {
    name: 'emerald',
    label: 'Emerald Nusantara',
    description: 'Hijau zamrud segar — cocok untuk gudang & operasional sehari-hari.',
    swatches: {
      primary: 'oklch(0.546 0.132 162)',
      accent: 'oklch(0.935 0.03 162)',
      background: 'oklch(0.985 0.006 162)',
    },
  },
  {
    name: 'ocean',
    label: 'Ocean Blue',
    description: 'Biru laut profesional — bersih, tenang, dan terpercaya.',
    swatches: {
      primary: 'oklch(0.52 0.18 232)',
      accent: 'oklch(0.935 0.035 230)',
      background: 'oklch(0.985 0.006 230)',
    },
  },
  {
    name: 'sunset',
    label: 'Sunset Amber',
    description: 'Amber hangat senja — selaras dengan identitas entitas BBB.',
    swatches: {
      primary: 'oklch(0.666 0.179 58)',
      accent: 'oklch(0.94 0.045 70)',
      background: 'oklch(0.985 0.008 80)',
    },
  },
  {
    name: 'violet',
    label: 'Royal Violet',
    description: 'Ungu royal premium — tajam, elegan, dan berkelas.',
    swatches: {
      primary: 'oklch(0.558 0.21 285)',
      accent: 'oklch(0.935 0.03 290)',
      background: 'oklch(0.985 0.006 290)',
    },
  },
  {
    name: 'rose',
    label: 'Rose Coral',
    description: 'Rose coral ceria — lembut, ramah, dan penuh energi.',
    swatches: {
      primary: 'oklch(0.6 0.21 16)',
      accent: 'oklch(0.94 0.035 18)',
      background: 'oklch(0.985 0.007 18)',
    },
  },
];

export const DEFAULT_THEME: ThemeName = 'emerald';
export const DEFAULT_MODE: ThemeMode = 'light';

export const THEME_STORAGE_KEY = 'wms-theme';
export const MODE_STORAGE_KEY = 'wms-mode';

export function isThemeName(v: string | null): v is ThemeName {
  return THEMES.some((t) => t.name === v);
}
