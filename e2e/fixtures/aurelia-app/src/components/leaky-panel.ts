import { IEventAggregator, resolve } from 'aurelia';

// ?leak: the listener and the subscription are never removed, so every removed panel stays in memory
export class LeakyPanel {
  resizes = 0;
  private readonly ea = resolve(IEventAggregator);
  private readonly onResize = () => this.resizes++;

  binding() {
    this.ea.subscribe('leaky:ping', () => this.resizes++);
  }

  attached() {
    window.addEventListener('resize', this.onResize);
  }
}
