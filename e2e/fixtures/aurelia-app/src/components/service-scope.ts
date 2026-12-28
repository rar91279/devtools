import { EventAggregator, IContainer, IEventAggregator, Registration, type IDisposable } from 'aurelia';
import { ScopedCounter } from '../services';
import { LocalTag } from './local-tag';

// Its own event aggregator: Messaging lists it as "service-scope event aggregator" with the scope:ping channel
export class ServiceScope {
  static dependencies = [Registration.singleton(ScopedCounter, ScopedCounter), LocalTag];
  // Constructor injection, so the inspector lists ScopedCounter under Injected
  static inject = [ScopedCounter, IContainer];

  pings = 0;
  private readonly events: IEventAggregator;
  private subscription: IDisposable | null = null;

  // dependencies are registered after the constructor runs, so the aggregator is registered here, in the element's own container
  constructor(readonly counter: ScopedCounter, container: IContainer) {
    container.register(Registration.singleton(IEventAggregator, EventAggregator));
    this.events = container.get(IEventAggregator);
  }

  binding(): void {
    const onScopePing = () => this.pings++;
    this.subscription = this.events.subscribe('scope:ping', onScopePing);
  }

  unbinding(): void {
    this.subscription?.dispose();
  }

  ping(): void {
    this.counter.count++;
    this.events.publish('scope:ping', {});
  }
}
