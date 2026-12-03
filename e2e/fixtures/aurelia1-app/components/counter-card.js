import { EventAggregator } from '/aurelia.js';

export class CounterCard {
  static get $resource() {
    return { bindables: ['label', 'step'] };
  }

  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.count = 0;
  }

  increment() {
    this.count += Number(this.step) || 1;
    this.ea.publish('counter:changed', this.count);
  }
}
