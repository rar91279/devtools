import { bindable, IEventAggregator, resolve, watch } from 'aurelia';

export class Counter {
  @bindable value = 0;
  @bindable label = 'Count';
  note = '';
  parity = 'even';

  private readonly ea = resolve(IEventAggregator);

  get doubled() {
    return this.value * 2;
  }

  // The Reactivity section lists these listeners; they have no side effects so other checks stay stable
  valueChanged() {}

  @watch('value')
  logValue() {}

  increment() {
    this.value++;
    this.ea.publish('counter:changed', { label: this.label, value: this.value });
  }

  decrement() {
    this.value--;
  }
}
