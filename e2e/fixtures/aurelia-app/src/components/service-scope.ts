import { EventAggregator, IEventAggregator, Registration, type IDisposable } from 'aurelia';
import { ScopedCounter } from '../services';
import { LocalTag } from './local-tag';

// Its own event aggregator: Messaging lists it as "service-scope event aggregator" with the scope:ping channel
export class ServiceScope {
  static dependencies = [Registration.singleton(ScopedCounter, ScopedCounter), Registration.singleton(IEventAggregator, EventAggregator), LocalTag];
  // Constructor injection, so the inspector lists ScopedCounter under Injected
  static inject = [ScopedCounter, IEventAggregator];

  pings = 0;
  private subscription: IDisposable | null = null;

  constructor(readonly counter: ScopedCounter, private readonly events: IEventAggregator) {}

  binding(): void {
    const onScopePing = () => this.pings++;
    this.subscription = this.events.subscribe('scope:ping', onScopePing);
  }

  unbinding(): void {
    this.subscription?.dispose();
  }

  ping(): void {
    this.events.publish('scope:ping', {});
  }
}
