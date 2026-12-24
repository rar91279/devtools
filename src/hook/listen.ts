import { isFunction } from './natives';

// Every listener the hook adds to the page goes through listen(), so the Memory tab can leave them out of the page's count
const own = new WeakSet<object>();

export function listen(target: Pick<EventTarget, 'addEventListener'>, type: string, listener: EventListener | ((event: any) => void), options?: boolean | AddEventListenerOptions): void {
  own.add(listener);
  target.addEventListener(type, listener as EventListener, options);
}

export const isOwnListener = (listener: unknown): boolean => isFunction(listener) && own.has(listener);
