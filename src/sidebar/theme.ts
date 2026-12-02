import type { ThemeSetting } from '../shared/types';

export type Theme = 'light' | 'dark';

export function resolveTheme(setting: ThemeSetting, devtoolsTheme: string | null, prefersDark: boolean): Theme {
  if (setting === 'light' || setting === 'dark') return setting;
  if (devtoolsTheme) return devtoolsTheme === 'dark' ? 'dark' : 'light';
  return prefersDark ? 'dark' : 'light';
}

export function applyTheme(root: HTMLElement, theme: Theme): void {
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
}
