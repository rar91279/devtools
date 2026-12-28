import type { HookCallError, SetPropertyResult } from '../shared/types';
import { errorOf } from './error-text';
import { isFunction } from './natives';

let own = false;

/** Whether a change comes from an edit in the panel. True until the next microtask, because Aurelia 1 and async observers report a change later */
export const isOwnWrite = (): boolean => own;

export function ownWrite<T>(change: () => T): T | HookCallError {
  own = true;
  try {
    return change();
  } catch (error) {
    return errorOf(error);
  } finally {
    void Promise.resolve().then(() => { own = false; });
  }
}

export const writeProperty = (holder: any, name: string, value: unknown): SetPropertyResult =>
  ownWrite(() => {
    const observer = holder.$observers?.[name];
    // setValue returns void, so the field assignment must be an explicit else branch
    if (isFunction(observer?.setValue)) observer.setValue(value);
    else holder[name] = value;
    return { ok: true as const };
  });
