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

  increment() {
    this.value++;
    this.ea.publish('counter:changed', { label: this.label, value: this.value });
  }

  decrement() {
    this.value--;
  }
}
