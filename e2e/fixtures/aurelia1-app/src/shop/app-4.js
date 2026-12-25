import { inlineView } from 'aurelia-framework';
import { element } from './element';

const BasketLines = element('basket-lines', `
  <p repeat.for="line of lines" class="line">\${line.name}
    <button type="button" class="more" click.trigger="add(line)">+</button> \${line.quantity}
    <button type="button" class="remove" click.trigger="removeLine(line)">Remove</button>
  </p>`,
class BasketLines {
  lines = [{ name: 'Notebook', quantity: 1 }, { name: 'Pencil', quantity: 2 }];

  add(line) {
    line.quantity++;
  }

  remove(line) {
    this.lines.splice(this.lines.indexOf(line), 1);
  }
});

const DeliveryNote = element('delivery-note', '<p>${text}</p>', class DeliveryNote {
  text = 'Delivered in 3 days';
});

export const elements = [BasketLines, DeliveryNote];

export class App {
  title = 'Basket';
}
inlineView(`<template>
  <h1>\${title}</h1>
  <basket-lines></basket-lines>
  <delivery-note></delivery-note>
</template>`)(App);
