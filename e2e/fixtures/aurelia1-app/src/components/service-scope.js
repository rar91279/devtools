import { Container, NewInstance } from 'aurelia-framework';
import { EventAggregator } from 'aurelia-event-aggregator';
import { PLATFORM } from 'aurelia-pal';
import { ScopedCounter } from '../services';

// Bundles local-tag for the <require> in service-scope.html without making it global
PLATFORM.moduleName('components/local-tag');

// NewInstance registers the new ScopedCounter in this component's own container; the EventAggregator is registered there too,
// so Messaging lists it as "service-scope event aggregator" with the scope:ping channel
export class ServiceScope {
  static inject = [NewInstance.of(ScopedCounter), Container];

  pings = 0;

  constructor(counter, container) {
    this.counter = counter;
    container.registerSingleton(EventAggregator);
    this.events = container.get(EventAggregator);
  }

  bind() {
    const onScopePing = () => this.pings++;
    this.subscription = this.events.subscribe('scope:ping', onScopePing);
  }

  unbind() {
    this.subscription.dispose();
  }

  ping() {
    this.events.publish('scope:ping', {});
  }
}
