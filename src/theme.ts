import type { ThemeName } from './types';

export const BRAND = {
  navy: '#101B35',
  blue: '#3867F5',
  purple: '#8067FF',
  white: '#FFFFFF',
  background: '#F7F8FC',
  gradient: ['#3867F5', '#8067FF'] as const,
};

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  purple: string;
  navy: string;
  success: string;
  danger: string;
  warning: string;
  demoBadge: string;
  onPrimary: string;
}

export const LIGHT: Palette = {
  background: BRAND.background,
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1FA',
  text: BRAND.navy,
  textMuted: '#5B6B8C',
  border: '#E2E7F3',
  primary: BRAND.blue,
  purple: BRAND.purple,
  navy: BRAND.navy,
  success: '#0E9F6E',
  danger: '#E02424',
  warning: '#D97706',
  demoBadge: '#D97706',
  onPrimary: '#FFFFFF',
};

export const DARK: Palette = {
  background: '#0B1226',
  surface: '#141F3D',
  surfaceAlt: '#1B294D',
  text: '#FFFFFF',
  textMuted: '#9FB0D0',
  border: '#26355E',
  primary: BRAND.blue,
  purple: BRAND.purple,
  navy: BRAND.navy,
  success: '#34D399',
  danger: '#F87171',
  warning: '#FBBF24',
  demoBadge: '#FBBF24',
  onPrimary: '#FFFFFF',
};

export function paletteFor(theme: ThemeName): Palette {
  return theme === 'dark' ? DARK : LIGHT;
}

export const RADIUS = { card: 20, button: 16, chip: 999, input: 14 };
export const SPACING = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 };
