import type { AppRecord } from './apps';

// aurelia-dependency-injection keeps a public `_resolvers` Map of StrategyResolver {strategy, state}; services are found by shape, so renamed classes still match
export const v1Resolvers = (container: any): Map<unknown, any> | undefined => (container?._resolvers instanceof Map ? container._resolvers : undefined);

export function v1Instance(container: any, test: (value: any) => boolean): any {
  for (let c = container; c; c = c.parent) {
    for (const resolver of v1Resolvers(c)?.values() ?? []) {
      const state = resolver?.strategy === 0 ? resolver.state : undefined;
      if (state && typeof state === 'object' && test(state)) return state;
    }
  }
  return undefined;
}

const isEventAggregator = (value: any): boolean =>
  typeof value.publish === 'function' && typeof value.subscribe === 'function' && !!value.eventLookup && Array.isArray(value.messageHandlers);
const isSignaler = (value: any): boolean => typeof value.signal === 'function' && !!value.signals && typeof value.signals === 'object';

type GetByName = (container: any, name: string) => any;

export const eventAggregatorOf = (record: AppRecord, getByName: GetByName): any =>
  record.version === 2 ? getByName(record.container, 'IEventAggregator') : v1Instance(record.container, isEventAggregator);

export const signalerOf = (record: AppRecord, getByName: GetByName): any =>
  record.version === 2 ? getByName(record.container, 'ISignaler') : v1Instance(record.container, isSignaler);

// A class subscription: v2 keeps {type, cb}, v1's Handler keeps {messageType, callback}
export const handlerType = (handler: any): unknown => handler?.type ?? handler?.messageType;
export const handlerCallback = (handler: any): unknown => handler?.cb ?? handler?.callback;
