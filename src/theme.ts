import type { ThemeName } from './types';

export const BRAND = {
  navy: '#101B35',
  blue: '#3867F5',
  purple: '#8067FF',
  white: '#FFFFFF',
  background: '#F7F8FC',
  gradient: ['#3867F5', '#8067FF'] as const,
};

/** Lime accent of the dark wallet theme (reference design, Dec 2026). */
export const LIME = '#B9F73C';

export interface Palette {
  /** Page background behind the centered desktop shell (web only). */
  page: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  /** Accent for active states, chart line, highlights. */
  accent: string;
  purple: string;
  navy: string;
  success: string;
  danger: string;
  warning: string;
  onPrimary: string;
}

export const LIGHT: Palette = {
  page: '#E9ECF5',
  background: BRAND.background,
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1FA',
  text: BRAND.navy,
  textMuted: '#5B6B8C',
  border: '#E2E7F3',
  primary: BRAND.blue,
  accent: BRAND.blue,
  purple: BRAND.purple,
  navy: BRAND.navy,
  success: '#0E9F6E',
  danger: '#E02424',
  warning: '#D97706',
  onPrimary: '#FFFFFF',
};

/**
 * Dark wallet theme — the default inner-page look: near-black green-tinted
 * background, lime accent, white/gray text, rounded dark cards.
 * Brand blue/purple remain on splash/onboarding/logo only.
 */
export const DARK: Palette = {
  page: '#070807',
  background: '#0A0C0A',
  surface: '#161916',
  surfaceAlt: '#1E211C',
  text: '#FFFFFF',
  textMuted: '#9AA39B',
  border: '#23261F',
  primary: LIME,
  accent: LIME,
  purple: BRAND.purple,
  navy: BRAND.navy,
  success: '#7FE36B',
  danger: '#FF6B6B',
  warning: '#FBBF24',
  onPrimary: '#0A0C0A',
};

export function paletteFor(theme: ThemeName): Palette {
  return theme === 'dark' ? DARK : LIGHT;
}

export const RADIUS = { card: 20, button: 16, chip: 999, input: 14 };
export const SPACING = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 };
