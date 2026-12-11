// Import-free so `node lib/theme/theme.check.ts` can run it. The inline no-flash script in app/layout.tsx duplicates this logic.
export const THEME_KEY = 'schedflow-theme';
export type ThemeChoice = 'system' | 'light' | 'dark';

export function normalizeTheme(stored: string | null): ThemeChoice {
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

export function resolveTheme(stored: string | null, prefersDark: boolean): 'light' | 'dark' {
  const choice = normalizeTheme(stored);
  return choice === 'system' ? (prefersDark ? 'dark' : 'light') : choice;
}
