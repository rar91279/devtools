import { inlineView } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';
import { Store } from 'aurelia-store';
import { element } from './element';

const empty = { lines: [], discount: 0, note: '' };

function addLine(state, name) {
  return { ...state, lines: [...state.lines, name] };
}

function removeLine(state) {
  return { ...empty, lines: state.lines.slice(0, -1) };
}

function setNote(state, note) {
  return { ...state, note };
}

const BasketTotal = element('basket-total', '<p class="total">${state.lines.length} products, ${state.discount} % discount</p>', class BasketTotal {
  static inject = [Store];

  constructor(store) {
    this.store = store;
  }

  bind() {
    this.subscription = this.store.state.subscribe((state) => (this.state = state));
  }

  unbind() {
    this.subscription.unsubscribe();
  }
});

const BasketActions = element('basket-actions', `
  <button type="button" class="add" click.trigger="store.dispatch('addLine', 'Pencil')">Add pencil</button>
  <button type="button" class="gift" click.trigger="store.dispatch('setNote', 'Gift')">It is a gift</button>
  <button type="button" class="remove" click.trigger="store.dispatch('removeLine')">Remove last</button>`,
class BasketActions {
  static inject = [Store];

  constructor(store) {
    this.store = store;
    Object.entries({ addLine, removeLine, setNote }).forEach(([name, action]) => store.registerAction(name, action));
  }
});

export const elements = [BasketTotal, BasketActions];
export const plugins = { addTo: (use) => use.plugin(PLATFORM.moduleName('aurelia-store'), { initialState: { ...empty, lines: ['Notebook'], discount: 10 } }) };

export class App {
  title = 'Basket';
}
inlineView(`<template>
  <h1>\${title}</h1>
  <basket-total></basket-total>
  <basket-actions></basket-actions>
</template>`)(App);
