let ticks = 0;

export class HomePage {
  constructor() {
    this.heading = 'Home';
    this.msg = 'signalled';
  }

  tick() {
    return `tick ${++ticks}`;
  }
}
