import { inlineView } from 'aurelia-framework';
import { element } from './element';

const BasketLine = element('basket-line', `
  <p>\${name}: \${quantity} <button type="button" class="more" click.trigger="add()">+</button></p>`,
class BasketLine {
  quantity = 1;

  add() {
    this.quantity++;
  }
}, ['name']);

const DeliveryPicker = element('delivery-picker', `
  <p class="delivery">Delivery: \${label()}</p>
  <button type="button" class="standard" click.trigger="choose('standard')">Standard</button>
  <button type="button" class="express" click.trigger="choose('express')">Express</button>`,
class DeliveryPicker {
  method = 'standard';

  choose(method) {
    this.method = method;
  }

  label() {
    return this.method === 'express' ? 'Express, tomorrow' : 'Standard, 3 days';
  }
});

export const elements = [BasketLine, DeliveryPicker];

export class App {
  title = 'Basket';
  products = ['Notebook', 'Pencil'];
}
inlineView(`<template>
  <h1>\${title}</h1>
  <basket-line repeat.for="name of products" name.bind="name"></basket-line>
  <delivery-picker></delivery-picker>
</template>`)(App);
