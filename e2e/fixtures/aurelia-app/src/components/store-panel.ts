import { resolve } from 'aurelia';
import { IStore } from '@aurelia/state';

// Registered only with the store (see main.ts), so ?nostore leaves <store-panel> inert
export class StorePanel {
  private readonly store = resolve(IStore);
  private readonly host = resolve(HTMLElement);

  // ?bigstate adds Add big state (1.5 MB per click, so the third passes the Store tab's 8 MB budget) and Add big list (50 000 rows to open); built in code, so the component tree stays the same
  attached() {
    if (!new URLSearchParams(location.search).has('bigstate')) return;
    const button = Object.assign(document.createElement('button'), { className: 'store-big-btn', textContent: 'Add big state' });
    button.addEventListener('click', () => void this.store.dispatch({ type: 'addBlob', text: 'x'.repeat(1.5 * 1024 * 1024) }));
    const list = Object.assign(document.createElement('button'), { className: 'store-big-list-btn', textContent: 'Add big list' });
    list.addEventListener('click', () => void this.store.dispatch({ type: 'addRows', rows: Array.from({ length: 50000 }, (_, id) => ({ id, name: `row ${id}` })) }));
    this.host.querySelector('.store-panel')!.append(button, list);
  }

  addFromCode() {
    void this.store.dispatch({ type: 'addItem', text: 'code' });
  }
}
