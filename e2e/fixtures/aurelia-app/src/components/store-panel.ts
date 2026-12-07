import { resolve } from 'aurelia';
import { IStore } from '@aurelia/state';

// Registered only with the store (see main.ts), so ?nostore leaves <store-panel> inert
export class StorePanel {
  private readonly store = resolve(IStore);
  // ?bigstate shows Add big state: each click adds 1.5 MB, so the third click passes the Store tab's 8 MB budget
  readonly bigState = new URLSearchParams(location.search).has('bigstate');

  addFromCode() {
    void this.store.dispatch({ type: 'addItem', text: 'code' });
  }

  addBigState() {
    void this.store.dispatch({ type: 'addBlob', text: 'x'.repeat(1.5 * 1024 * 1024) });
  }
}
