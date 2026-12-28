import { COMPONENT_GONE } from '../shared/sentences';
import type { HookCallError } from '../shared/types';

export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const DETACHED = { error: COMPONENT_GONE };

export const componentNotFound = (): HookCallError => ({ error: 'Component not found' });

export const errorOf = (error: unknown): HookCallError => ({ error: errorText(error) });

/** A read that throws answers { error } */
export const guarded = <A extends unknown[], T>(read: (...args: A) => T) => (...args: A): T | HookCallError => {
  try {
    return read(...args);
  } catch (error) {
    return errorOf(error);
  }
};
