let ticks = 0;

export class HomePage {
  constructor() {
    this.heading = 'Home';
    this.msg = 'signalled';
    this.leak = new URLSearchParams(location.search).has('leak');
    this.showLeaky = true;
  }

  tick() {
    return `tick ${++ticks}`;
  }
}
