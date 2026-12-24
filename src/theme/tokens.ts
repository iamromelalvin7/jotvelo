/**
 * Jotvelo design tokens.
 * Brand values come from the prototype (reference/JOTVELO_Source.html, l.313 and l.334);
 * layout values follow iOS 26 conventions (continuous corners, grouped surfaces).
 */
import { Platform } from 'react-native';

export type AccentName = 'Midnight' | 'Forest' | 'Ocean' | 'Plum' | 'Clay';
export type Scheme = 'light' | 'dark';

/** [base, soft, deep, light] — same order as the prototype's mobileThemes. */
export const accents: Record<AccentName, [string, string, string, string]> = {
  Midnight: ['#14213D', '#E8EEFC', '#101C36', '#7295E8'],
  Forest: ['#365f47', '#e6eee3', '#294b38', '#a3c9ab'],
  Ocean: ['#365f83', '#e4edf5', '#254159', '#a7c9df'],
  Plum: ['#725280', '#eee7f2', '#55365f', '#d4b7df'],
  Clay: ['#945d41', '#f6e8dc', '#6e3e2c', '#e3b49d'],
};
export const accentNames = Object.keys(accents) as AccentName[];

const base = {
  light: {
    bg: '#F7F8FC',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    text: '#14213D',
    textMuted: '#5B6982', // prototype #627089, darkened to meet 4.5:1 on the soft tint
    line: '#DFE5F0',
    fill: '#EEF1F7',
    danger: '#B44E4E',
    gold: '#F4EAD0',
  },
  dark: {
    bg: '#0E1728',
    surface: '#172339',
    surfaceRaised: '#1D2B45',
    text: '#EEF3FC',
    textMuted: '#B0BED5',
    line: '#34435D',
    fill: '#1F2D47',
    danger: '#E08A8A',
    gold: '#4B4030',
  },
};

/** Mix a hex colour with another, like CSS color-mix in srgb. */
export function mix(a: string, b: string, amountOfA: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const c = (s: number) => Math.round(ch(pa, s) * amountOfA + ch(pb, s) * (1 - amountOfA));
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}

export function makeTheme(scheme: Scheme, accent: AccentName = 'Midnight') {
  const [brand, soft, deep, light] = accents[accent];
  const dark = scheme === 'dark';
  return {
    scheme,
    accentName: accent,
    ...base[scheme],
    brand,
    brandDeep: deep,
    brandLight: light,
    /** Tint for controls, links, selected tabs — the prototype's applyAppearance rule. */
    accent: dark ? (accent === 'Midnight' ? '#AEC2FF' : light) : accent === 'Midnight' ? '#3659A4' : brand,
    soft: dark ? mix(light, '#172339', 0.15) : soft,
    /** Primary button fill: brand in light, brand-light in dark (prototype l.363). */
    primary: dark ? light : brand,
    onPrimary: dark ? '#101C36' : '#FFFFFF',
  };
}
export type Theme = ReturnType<typeof makeTheme>;

export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

/** Georgia ships with iOS; it carries the brand voice in titles. Body uses SF Pro (system). */
export const fonts = {
  serif: Platform.select({ ios: 'Georgia', default: 'Georgia, serif' }),
  sans: Platform.select({ ios: 'System', default: 'system-ui, -apple-system, "Segoe UI", sans-serif' }),
};

/** iOS-style type ramp with size-specific tracking (tight large, neutral body). */
export const type = {
  largeTitle: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 39, letterSpacing: -0.8 },
  greeting: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, letterSpacing: -1.1 },
  title2: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 29, letterSpacing: -0.4 },
  section: { fontSize: 20, lineHeight: 25, fontWeight: '700', letterSpacing: -0.4 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 17, lineHeight: 24, letterSpacing: -0.2 },
  callout: { fontSize: 15, lineHeight: 21, letterSpacing: -0.1 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 1.1, textTransform: 'uppercase' },
} as const;
