import { EventAggregator, IContainer, IEventAggregator, Registration, resolve } from 'aurelia';

// Registers only its own event aggregator and never resolves it, so Services lists its container with framework rows only
export class StaticBadge {
  constructor() {
    resolve(IContainer).register(Registration.singleton(IEventAggregator, EventAggregator));
  }
}
