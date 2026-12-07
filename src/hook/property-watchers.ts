import { detectControllerVersion } from './component-info';

interface PropertyWatcherDeps {
  emitDevtoolsEvent: (eventName: string, payload: any) => boolean;
  findControllerByKey: (componentKey: any) => any;
}

export function createPropertyWatchers({ emitDevtoolsEvent, findControllerByKey }: PropertyWatcherDeps) {
  const activePropertyWatchers = new Map();

  function serializePropertyValue(value) {
    if (value === null) return { value: null, type: 'null' };
    if (value === undefined) return { value: undefined, type: 'undefined' };
    const t = typeof value;
    if (t === 'function') return { value: '[Function]', type: 'function' };
    if (t === 'object') {
      try {
        return { value: JSON.parse(JSON.stringify(value)), type: Array.isArray(value) ? 'array' : 'object' };
      } catch {
        return { value: '[Object]', type: 'object' };
      }
    }
    return { value, type: t };
  }

  function attachPropertyWatchers(componentKey) {
    if (!componentKey) return false;

    detachPropertyWatchers(componentKey);

    const controller = findControllerByKey(componentKey);
    if (!controller) return false;

    const viewModel = controller.viewModel || controller.bindingContext || controller;
    if (!viewModel) return false;

    const version = detectControllerVersion(controller);
    if (version !== 2) {
      return false;
    }

    const container = controller.container;
    if (!container) return false;

    let observerLocator = null;
    try {
      const IObserverLocator = container.get && container.getAll
        ? Array.from(container.getAll ? container.getAll(Symbol.for('au:resource:observer-locator')) || [] : []).find(Boolean)
        : null;

      if (!IObserverLocator) {
        const tryGet = (key) => {
          try { return container.get(key); } catch { return null; }
        };
        observerLocator = tryGet(Symbol.for('au:resource:observer-locator'))
          || tryGet('IObserverLocator')
          || (container.root && container.root.get && tryGet.call(container.root, Symbol.for('au:resource:observer-locator')));
      } else {
        observerLocator = IObserverLocator;
      }
    } catch {}

    if (!observerLocator) {
      try {
        if (typeof viewModel.$controller !== 'undefined' && viewModel.$controller.container) {
          const c = viewModel.$controller.container;
          observerLocator = c.get && c.get(Symbol.for('au:resource:observer-locator'));
        }
      } catch {}
    }

    if (!observerLocator || typeof observerLocator.getObserver !== 'function') {
      return false;
    }

    const unsubscribers = [];
    const propertyKeys = Object.keys(viewModel).filter(k =>
      !k.startsWith('$') &&
      !k.startsWith('_') &&
      typeof viewModel[k] !== 'function'
    );

    for (const key of propertyKeys) {
      try {
        const observer = observerLocator.getObserver(viewModel, key);
        if (!observer || typeof observer.subscribe !== 'function') continue;

        const subscriber = {
          handleChange(newValue, oldValue) {
            const serializedNew = serializePropertyValue(newValue);
            const serializedOld = serializePropertyValue(oldValue);
            emitDevtoolsEvent('aurelia-devtools:property-change', {
              componentKey,
              propertyName: key,
              newValue: serializedNew.value,
              oldValue: serializedOld.value,
              newType: serializedNew.type,
              oldType: serializedOld.type,
              timestamp: Date.now()
            });
          }
        };

        observer.subscribe(subscriber);
        unsubscribers.push(() => {
          try { observer.unsubscribe(subscriber); } catch {}
        });
      } catch {}
    }

    if (unsubscribers.length > 0) {
      activePropertyWatchers.set(componentKey, { unsubscribers, viewModel });
      return true;
    }

    return false;
  }

  function detachPropertyWatchers(componentKey) {
    if (!componentKey) return false;

    const entry = activePropertyWatchers.get(componentKey);
    if (entry) {
      for (const unsub of entry.unsubscribers) {
        try { unsub(); } catch {}
      }
      activePropertyWatchers.delete(componentKey);
      return true;
    }
    return false;
  }

  return { attachPropertyWatchers, detachPropertyWatchers };
}
