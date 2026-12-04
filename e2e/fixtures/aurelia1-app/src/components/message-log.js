import { EventAggregator } from 'aurelia-event-aggregator';

export class MessageLog {
  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.messages = [];
  }

  attached() {
    const messages = this.messages;
    this.subscriptions = [
      this.ea.subscribe('counter:changed', function onCounterChanged(message) {
        messages.push(`counter:changed ${message.value}`);
      }),
      this.ea.subscribeOnce('about:ready', () => messages.length),
    ];
  }

  detached() {
    this.subscriptions.forEach((subscription) => subscription.dispose());
  }
}
