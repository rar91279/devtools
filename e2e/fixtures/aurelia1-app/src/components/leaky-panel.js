import { EventAggregator } from 'aurelia-event-aggregator';

// ?leak: the listener and the subscription are never removed, so every removed panel stays in memory
export class LeakyPanel {
  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.resizes = 0;
    this.onResize = () => this.resizes++;
  }

  bind() {
    this.ea.subscribe('leaky:ping', () => this.resizes++);
  }

  attached() {
    window.addEventListener('resize', this.onResize);
  }
}
