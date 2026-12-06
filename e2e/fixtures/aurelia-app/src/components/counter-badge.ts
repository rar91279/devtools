import { bindable } from 'aurelia';

export class CounterBadge {
  @bindable count = 0;
  @bindable parity = 'even';

  countChanged(count: number) {
    this.parity = count % 2 === 0 ? 'even' : 'odd';
  }
}
