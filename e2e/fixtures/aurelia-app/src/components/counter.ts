import { bindable, IEventAggregator, resolve } from 'aurelia';

export class Counter {
  @bindable value = 0;
  @bindable label = 'Count';
  note = '';

  private readonly ea = resolve(IEventAggregator);

  increment() {
    this.value++;
    this.ea.publish('counter:changed', { label: this.label, value: this.value });
  }

  decrement() {
    this.value--;
  }
}
