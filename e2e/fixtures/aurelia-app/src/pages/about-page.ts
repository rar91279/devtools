import { IEventAggregator, resolve, type IDisposable } from 'aurelia';

export class AboutPage {
  heading = 'About';
  changes = 0;
  private readonly ea = resolve(IEventAggregator);
  private subscriptions: IDisposable[] = [];

  attached() {
    this.subscriptions = [
      this.ea.subscribe('counter:changed', this.onCounterChanged),
      this.ea.subscribeOnce('about:ready', () => this.changes),
    ];
  }

  detaching() {
    this.subscriptions.forEach((subscription) => subscription.dispose());
  }

  private readonly onCounterChanged = () => {
    this.changes++;
  };
}
