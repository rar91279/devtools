import type { HookEventKind, PropertyChangedPayload, SetPropertyResult } from '../shared/types';
import { listen, observersOf } from './v1';

export interface WatcherOptions {
  getController: (componentId: string) => any;
  emit: (kind: HookEventKind, payload: PropertyChangedPayload) => void;
  sanitize: (value: unknown) => unknown;
  now?: () => number;
}

// Subscribes to the observers Aurelia already created (bindables and template-bound properties)
export function createWatcher({ getController, emit, sanitize, now = Date.now }: WatcherOptions) {
  const watched = new Map<string, Array<() => void>>();
  let selfWrite = false;

  function watchComponent(componentId: string): boolean {
    if (watched.has(componentId)) return true;
    try {
      const controller = getController(componentId);
      const observers = observersOf(controller);
      if (!observers) return false;
      const bindables = new Set(controller.definition ? Object.keys(controller.definition.bindables ?? {}) : (controller.behavior.properties ?? []).map((p: any) => p.name));
      const unsubscribers: Array<() => void> = [];
      for (const propertyName of Object.keys(observers)) {
        const observer = observers[propertyName];
        if (typeof observer?.subscribe !== 'function') continue;
        unsubscribers.push(listen(controller, observer, (newValue, oldValue) => emit('property-changed', {
          componentId,
          propertyName,
          propertyType: bindables.has(propertyName) ? 'bindable' : 'property',
          oldValue: sanitize(oldValue),
          newValue: sanitize(newValue),
          timestamp: now(),
        })));
      }
      if (!unsubscribers.length) return false;
      watched.set(componentId, unsubscribers);
      return true;
    } catch {
      return false;
    }
  }

  function unwatchComponent(componentId: string): boolean {
    const unsubscribers = watched.get(componentId);
    if (!unsubscribers) return false;
    watched.delete(componentId);
    for (const unsubscribe of unsubscribers) {
      try {
        unsubscribe();
      } catch {
        // the observer may already be disposed with its component
      }
    }
    return true;
  }

  function setPropertyById(componentId: string, name: string, value: unknown): SetPropertyResult {
    try {
      const controller = getController(componentId);
      if (!controller?.viewModel) return { error: 'Component is detached' };
      const observer = controller.viewModel.$observers?.[name];
      selfWrite = true;
      // setValue returns void, so the field assignment must be an explicit else branch
      if (observer && typeof observer.setValue === 'function') observer.setValue(value);
      else controller.viewModel[name] = value;
      return { ok: true };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    } finally {
      selfWrite = false;
    }
  }

  return { watchComponent, unwatchComponent, unwatchAll: () => [...watched.keys()].forEach(unwatchComponent), setPropertyById, isSelfWrite: () => selfWrite };
}
