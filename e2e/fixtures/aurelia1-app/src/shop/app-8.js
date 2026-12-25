import { inlineView } from 'aurelia-framework';
import { element } from './element';

const discounts = Array.from({ length: 400 }, (_, i) => ({ from: i * 25, percent: i % 30 }));

const PriceTag = element('price-tag', '<span class="price">${text}</span>', class PriceTag {
  text = '';

  bind() {
    let price = this.amount;
    for (const { from, percent } of discounts) {
      const steps = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
      if (this.amount >= from) price = this.amount * (1 - percent / 100);
      this.text = steps.format(price);
    }
  }
}, ['amount']);

const ProductRow = element('product-row', '<p>${product.name}: <price-tag amount.bind="product.price"></price-tag></p>', class ProductRow {}, ['product']);

export const elements = [PriceTag, ProductRow];

export class App {
  title = 'Products';
  products = [];

  showAll() {
    this.products = Array.from({ length: 30 }, (_, i) => ({ name: `Product ${i + 1}`, price: 10 + i }));
  }
}
inlineView(`<template>
  <h1>\${title}</h1>
  <button type="button" class="all" click.trigger="showAll()">Show all products</button>
  <product-row repeat.for="product of products" product.bind="product"></product-row>
</template>`)(App);
