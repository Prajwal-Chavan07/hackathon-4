export type ThemeId = 'crimson' | 'ocean' | 'emerald' | 'indigo' | 'charcoal';

export interface ThemeOption {
  id: ThemeId;
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentBorder: string;
  accentMutedText: string;
  accentRing: string;
}

export const THEMES: ThemeOption[] = [
  {
    id: 'crimson',
    accent: '#dc1e1e',
    accentDark: '#b91c1c',
    accentSoft: '#fbe5e5',
    accentBorder: '#f5cece',
    accentMutedText: '#fee2e2',
    accentRing: 'rgba(220, 30, 30, 0.25)',
  },
  {
    id: 'ocean',
    accent: '#1d4ed8',
    accentDark: '#1e40af',
    accentSoft: '#e0ecff',
    accentBorder: '#bfdbfe',
    accentMutedText: '#dbeafe',
    accentRing: 'rgba(29, 78, 216, 0.25)',
  },
  {
    id: 'emerald',
    accent: '#047857',
    accentDark: '#065f46',
    accentSoft: '#d8f3ea',
    accentBorder: '#a7f3d0',
    accentMutedText: '#d1fae5',
    accentRing: 'rgba(4, 120, 87, 0.25)',
  },
  {
    id: 'indigo',
    accent: '#4338ca',
    accentDark: '#3730a3',
    accentSoft: '#e4e7ff',
    accentBorder: '#c7d2fe',
    accentMutedText: '#e0e7ff',
    accentRing: 'rgba(67, 56, 202, 0.25)',
  },
  {
    id: 'charcoal',
    accent: '#18202c',
    accentDark: '#0f172a',
    accentSoft: '#e8ecf2',
    accentBorder: '#cbd5e1',
    accentMutedText: '#e2e8f0',
    accentRing: 'rgba(24, 32, 44, 0.22)',
  },
];

export function applyThemeVariables(themeId: ThemeId): void {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const root = document.documentElement;
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-dark', theme.accentDark);
  root.style.setProperty('--accent-soft', theme.accentSoft);
  root.style.setProperty('--accent-border', theme.accentBorder);
  root.style.setProperty('--accent-muted-text', theme.accentMutedText);
  root.style.setProperty('--accent-ring', theme.accentRing);
}
