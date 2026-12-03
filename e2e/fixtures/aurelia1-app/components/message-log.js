import { EventAggregator } from '/aurelia.js';

export class MessageLog {
  static inject = [EventAggregator];

  constructor(ea) {
    this.ea = ea;
    this.messages = [];
  }

  attached() {
    this.subscription = this.ea.subscribe('counter:changed', (count) => this.messages.push(`counter:changed ${count}`));
  }

  detached() {
    this.subscription.dispose();
  }
}
