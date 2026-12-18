import type { HookCallError } from '../shared/types';

export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const componentNotFound = (): HookCallError => ({ error: 'Component not found' });
