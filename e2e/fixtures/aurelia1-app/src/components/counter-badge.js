export class CounterBadge {
  static $resource = { bindables: ['count'] };

  constructor() {
    this.count = 0;
    this.parity = 'even';
  }

  countChanged(count) {
    this.parity = count % 2 === 0 ? 'even' : 'odd';
  }
}
