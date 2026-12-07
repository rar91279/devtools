import type Aurelia from 'aurelia';
import { IStore } from '@aurelia/state';
import type { App } from './app';

/** ?soak: every 50 ms a publish, a Store dispatch and a bound value change, for e2e/tests/soak.spec.ts */
export function startSoak(au: Aurelia): void {
  const app = au.root.controller.viewModel as App;
  const store = au.container.get(IStore);
  setInterval(() => {
    app.counter++;
    app.ea.publish('counter:changed', { label: 'Soak', value: app.counter });
    void store.dispatch({ type: 'increment' });
  }, 50);
}
