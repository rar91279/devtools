import { resolve } from 'aurelia';
import { IStore } from '@aurelia/state';

// Registered only with the store (see main.ts), so ?nostore leaves <store-panel> inert
export class StorePanel {
  private readonly store = resolve(IStore);
  private readonly host = resolve(HTMLElement);

  // ?bigstate adds Add big state: each click adds 1.5 MB, so the third click passes the Store tab's 8 MB budget; built in code, so the component tree stays the same
  attached() {
    if (!new URLSearchParams(location.search).has('bigstate')) return;
    const button = Object.assign(document.createElement('button'), { className: 'store-big-btn', textContent: 'Add big state' });
    button.addEventListener('click', () => void this.store.dispatch({ type: 'addBlob', text: 'x'.repeat(1.5 * 1024 * 1024) }));
    this.host.querySelector('.store-panel')!.append(button);
  }

  addFromCode() {
    void this.store.dispatch({ type: 'addItem', text: 'code' });
  }
}
