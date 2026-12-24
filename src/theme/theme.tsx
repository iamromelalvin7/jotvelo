import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';

import { makeTheme, type AccentName, type Theme } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

const ThemeContext = createContext<Theme>(makeTheme('light'));

/** Resolves the user's System/Light/Dark preference and accent into concrete colours. */
export function ThemeProvider({
  preference = 'system',
  accent = 'Midnight',
  children,
}: {
  preference?: ThemePreference;
  accent?: AccentName;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const theme = useMemo(() => makeTheme(scheme, accent), [scheme, accent]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
