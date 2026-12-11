import { EventAggregator } from 'aurelia-event-aggregator';
import { Store } from 'aurelia-store';

/** ?soak: every 50 ms a publish, a Store dispatch and a bound value change, for e2e/tests/soak.spec.ts */
export function startSoak(aurelia) {
  const app = aurelia.root.viewModel;
  const ea = aurelia.container.get(EventAggregator);
  const store = aurelia.container.get(Store);
  setInterval(() => {
    app.counter++;
    ea.publish('counter:changed', { label: 'Soak', value: app.counter });
    void store.dispatch('toggleFilter');
  }, 50);
}
