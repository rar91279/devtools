export type Theme = 'light' | 'dark';

/** DevTools' Settings > Appearance > Theme decides; the OS colour scheme only when DevTools reports none. */
export function resolveTheme(devtoolsTheme: string | null, prefersDark: boolean): Theme {
  if (devtoolsTheme) return devtoolsTheme === 'dark' ? 'dark' : 'light';
  return prefersDark ? 'dark' : 'light';
}

export function applyTheme(root: HTMLElement, theme: Theme): void {
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
}
