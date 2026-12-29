import { wrapOnce } from './patch';
import { defineProp } from './natives';

export interface SubscriptionRecord {
  callback: unknown;
  stack?: string;
  once?: true;
  componentId?: string;
  componentName?: string;
}

export type Subscriptions = WeakMap<Function, SubscriptionRecord>;

const KEY = 'eventLookup';

/** Remembers each subscribe's real callback and call stack; subscribeOnce hands its own callback to the subscribe it makes. */
export function recordSubscriptions(proto: any, subscriptions: Subscriptions, stack: () => string | undefined): void {
  let pendingOnce: SubscriptionRecord | null = null;
  wrapOnce(proto, 'subscribe', (orig) => function (this: any, _channel: unknown, callback: unknown) {
    const info = pendingOnce ?? { callback, stack: stack() };
    pendingOnce = null;
    if (typeof callback === 'function') subscriptions.set(callback, info);
    return orig.apply(this, arguments as any);
  });
  wrapOnce(proto, 'subscribeOnce', (orig) => function (this: any, _channel: unknown, callback: unknown) {
    pendingOnce = { callback, stack: stack(), once: true };
    try {
      return orig.apply(this, arguments as any);
    } finally {
      pendingOnce = null;
    }
  });
}

/**
 * Both @aurelia/kernel and aurelia-event-aggregator assign `this.eventLookup = {}` in the EventAggregator
 * constructor, so a setter on Object.prototype sees every event aggregator before its first subscribe.
 * Returns the function that removes the trap.
 */
export function trapEventAggregators(onCreate: (proto: any) => void): () => void {
  const trap: PropertyDescriptor = {
    configurable: true,
    set(this: any, value: unknown) {
      defineProp(this, KEY, { value, writable: true, enumerable: true, configurable: true });
      if (typeof this.subscribeOnce !== 'function') return;
      try {
        onCreate(Object.getPrototypeOf(this));
      } catch {}
    },
  };
  defineProp(Object.prototype, KEY, trap);
  return () => {
    if (Object.getOwnPropertyDescriptor(Object.prototype, KEY)?.set === trap.set) delete (Object.prototype as any)[KEY];
  };
}
