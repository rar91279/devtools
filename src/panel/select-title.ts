/** The title of every button that jumps to a component; Alt+C presses it, see button-keys.ts */
export const selectTitle = (name: string | null | undefined): string => `Select ${name || 'this component'} in Components (Alt+C)`;
