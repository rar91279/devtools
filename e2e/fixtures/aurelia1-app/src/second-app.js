import { EventAggregator } from 'aurelia-event-aggregator';

// ?twoApps: a second, small app in the same document, without router and store; names differ from the first app's so name-based tests never match it
export class SecondService {
  label = 'second';
}

export class SecondApp {
  static inject = [EventAggregator, SecondService];
  pings = 0;

  constructor(events, service) {
    this.events = events;
    this.service = service;
  }

  bind() {
    const onSecondPing = () => this.pings++;
    this.subscription = this.events.subscribe('second:ping', onSecondPing);
  }

  unbind() {
    this.subscription?.dispose();
  }
}
