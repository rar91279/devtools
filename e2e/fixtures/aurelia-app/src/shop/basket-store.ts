import { customElement } from 'aurelia';
import { StateDefaultConfiguration } from '@aurelia/state';

interface BasketState {
  lines: string[];
  discount: number;
  note: string;
}

type BasketAction = { type: 'addLine'; name: string } | { type: 'removeLine' } | { type: 'setNote'; note: string };

const empty: BasketState = { lines: [], discount: 0, note: '' };

function basket(state: BasketState, action: unknown): BasketState {
  const act = action as BasketAction;
  switch (act.type) {
    case 'addLine':
      return { ...state, lines: [...state.lines, act.name] };
    case 'removeLine':
      return { ...empty, lines: state.lines.slice(0, -1) };
    case 'setNote':
      return { ...state, note: act.note };
    default:
      return state;
  }
}

@customElement({
  name: 'basket-total',
  template: '<p class="total">${lines.length & state} products, ${discount & state} % discount</p>',
})
export class BasketTotal {}

@customElement({
  name: 'basket-actions',
  template: `
    <button type="button" class="add" click.dispatch="{ type: 'addLine', name: 'Pencil' }">Add pencil</button>
    <button type="button" class="gift" click.dispatch="{ type: 'setNote', note: 'Gift' }">It is a gift</button>
    <button type="button" class="remove" click.dispatch="{ type: 'removeLine' }">Remove last</button>`,
})
export class BasketActions {}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <basket-total></basket-total>
    <basket-actions></basket-actions>`,
  dependencies: [BasketTotal, BasketActions],
})
export class BasketStoreApp {
  title = 'Basket';
}

export const plugins = [StateDefaultConfiguration.init({ ...empty, lines: ['Notebook'], discount: 10 }, basket)];

export { BasketStoreApp as App };
