import { resolve } from 'aurelia';
import { IStore } from '@aurelia/state';

// Registered only with the store (see main.ts), so ?nostore leaves <store-panel> inert
export class StorePanel {
  private readonly store = resolve(IStore);

  addFromCode() {
    void this.store.dispatch({ type: 'addItem', text: 'code' });
  }
}
