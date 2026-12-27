/** The title of every button that jumps to a component; key is the shortcut the tab has for it */
export const selectTitle = (name: string | null | undefined, key = ''): string => `Select ${name || 'this component'} in Components${key && ` (${key})`}`;
