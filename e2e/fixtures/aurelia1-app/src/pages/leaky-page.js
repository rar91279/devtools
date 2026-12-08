import { EventAggregator } from 'aurelia-event-aggregator';

// ?leak: the subscription made in activate, before the page's controller exists, is never disposed
export class LeakyPage {
  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.pings = 0;
  }

  activate() {
    this.ea.subscribe('leaky:ping', () => this.pings++);
  }
}
