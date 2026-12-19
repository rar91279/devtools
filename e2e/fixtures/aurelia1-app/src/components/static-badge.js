import { Container } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';

// Registers only its own event aggregator and never resolves it, so Services lists its container with framework rows only
export class StaticBadge {
  static inject = [Container];

  constructor(container) {
    container.registerSingleton(EventAggregator);
  }
}
