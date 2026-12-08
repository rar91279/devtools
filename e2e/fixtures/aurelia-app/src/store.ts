import { StateDefaultConfiguration } from '@aurelia/state';

export interface FixtureState {
  count: number;
  items: string[];
  auth: { token: string };
  blobs?: string[];
  rows?: { id: number; name: string }[];
}

type FixtureAction = { type: 'increment' } | { type: 'addItem'; text: string } | { type: 'addBlob'; text: string } | { type: 'addRows'; rows: { id: number; name: string }[] };

export const initialState: FixtureState = { count: 0, items: [], auth: { token: 'fixture-token' } };

export function fixtureHandler(state: FixtureState, action: unknown): FixtureState {
  const act = action as FixtureAction;
  switch (act.type) {
    case 'increment':
      return { ...state, count: state.count + 1 };
    case 'addItem':
      return { ...state, items: [...state.items, act.text] };
    case 'addBlob':
      return { ...state, blobs: [...(state.blobs ?? []), act.text] };
    case 'addRows':
      return { ...state, rows: act.rows };
    default:
      return state;
  }
}

export const StoreConfiguration = StateDefaultConfiguration.init(initialState, fixtureHandler);

const cartHandler = (state: { lines: number }, action: unknown) =>
  (action as { type?: string }).type === 'addLine' ? { lines: state.lines + 1 } : state;

// Built only with ?cart: withStore is newer than some Aurelia 2 releases the compat run installs
export const storeWithCartConfiguration = () => StateDefaultConfiguration.init(initialState, fixtureHandler)
  .withStore('cart', { lines: 0 }, cartHandler);
