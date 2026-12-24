import type { HookEventKind, PropertyChangedPayload, SetPropertyResult } from '../shared/types';
import { listen, observersOf } from './v1';
import { rowType } from './sanitize';
import { errorOf } from './error-text';
import { isFunction } from './natives';

export interface WatcherOptions {
  getController: (componentId: string) => any;
  emit: (kind: HookEventKind, payload: PropertyChangedPayload) => void;
  sanitize: (value: unknown) => unknown;
  now?: () => number;
}

// Subscribes to the observers Aurelia already created (bindables and template-bound properties)
export function createWatcher({ getController, emit, sanitize, now = Date.now }: WatcherOptions) {
  // The panel, Elements pane and Sources pane each own a watch; the subscription ends with the last owner
  const watched = new Map<string, { owners: Set<string>; unsubscribers: Array<() => void> }>();
  let selfWrite = false;

  function watchComponent(componentId: string, owner = 'default'): boolean {
    const entry = watched.get(componentId);
    if (entry) {
      entry.owners.add(owner);
      return true;
    }
    try {
      const controller = getController(componentId);
      const observers = observersOf(controller);
      if (!observers) return false;
      const bindables = new Set(controller.definition ? Object.keys(controller.definition.bindables ?? {}) : (controller.behavior.properties ?? []).map((p: any) => p.name));
      const unsubscribers: Array<() => void> = [];
      for (const propertyName of Object.keys(observers)) {
        const observer = observers[propertyName];
        if (!isFunction(observer?.subscribe)) continue;
        unsubscribers.push(listen(controller, observer, (newValue, oldValue) => emit('property-changed', {
          componentId,
          propertyName,
          propertyType: bindables.has(propertyName) ? 'bindable' : 'property',
          oldValue: sanitize(oldValue),
          newValue: sanitize(newValue),
          newType: rowType(newValue),
          timestamp: now(),
        })));
      }
      if (!unsubscribers.length) return false;
      watched.set(componentId, { owners: new Set([owner]), unsubscribers });
      return true;
    } catch {
      return false;
    }
  }

  function unwatchComponent(componentId: string, owner = 'default'): boolean {
    const entry = watched.get(componentId);
    if (!entry?.owners.delete(owner)) return false;
    if (!entry.owners.size) dropComponent(componentId);
    return true;
  }

  function dropComponent(componentId: string): void {
    const entry = watched.get(componentId);
    if (!entry) return;
    watched.delete(componentId);
    for (const unsubscribe of entry.unsubscribers) {
      try {
        unsubscribe();
      } catch {
        // the observer may already be disposed with its component
      }
    }
  }

  function setPropertyById(componentId: string, name: string, value: unknown): SetPropertyResult {
    try {
      const controller = getController(componentId);
      if (!controller?.viewModel) return { error: 'Component is detached' };
      const observer = controller.viewModel.$observers?.[name];
      selfWrite = true;
      // setValue returns void, so the field assignment must be an explicit else branch
      if (observer && isFunction(observer.setValue)) observer.setValue(value);
      else controller.viewModel[name] = value;
      return { ok: true };
    } catch (error) {
      return errorOf(error);
    } finally {
      selfWrite = false;
    }
  }

  return { watchComponent, unwatchComponent, dropComponent, unwatchAll: () => [...watched.keys()].forEach(dropComponent), setPropertyById, isSelfWrite: () => selfWrite };
}
