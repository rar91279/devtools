import { computedFrom } from 'aurelia-binding';
import { EventAggregator } from 'aurelia-event-aggregator';

export class Counter {
  static $resource = { bindables: ['value', 'label'] };
  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.value = 0;
    this.label = 'Count';
    this.note = '';
  }

  get doubled() {
    return this.value * 2;
  }

  // The Reactivity section lists this listener; it has no side effect so other checks stay stable
  valueChanged() {}

  increment() {
    this.value++;
    this.ea.publish('counter:changed', { label: this.label, value: this.value });
  }

  decrement() {
    this.value--;
  }
}

computedFrom('value')(Counter.prototype, 'doubled', Object.getOwnPropertyDescriptor(Counter.prototype, 'doubled'));
