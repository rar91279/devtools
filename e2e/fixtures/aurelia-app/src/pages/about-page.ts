import { IEventAggregator, resolve, type IDisposable } from 'aurelia';

export class AboutPage {
  heading = 'About';
  changes = 0;
  private readonly ea = resolve(IEventAggregator);
  private subscription?: IDisposable;

  attached() {
    this.subscription = this.ea.subscribe('counter:changed', this.onCounterChanged);
  }

  detaching() {
    this.subscription?.dispose();
  }

  private readonly onCounterChanged = () => {
    this.changes++;
  };
}
