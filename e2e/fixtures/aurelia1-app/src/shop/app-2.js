import { inlineView } from 'aurelia-framework';
import { element } from './element';

class Basket {
  quantity = 3;
  discount = 0;
  offer = { code: 'SAVE10', percent: 10, perCustomer: 1 };

  redeem(code) {
    if (code !== this.offer.code) return;
    this.discount = this.offer.percent;
    this.settle();
  }

  settle() {
    this.quantity = Math.min(this.quantity, this.offer.perCustomer);
  }
}

const QuantityField = element('quantity-field', `
  <p class="quantity">Notebooks: \${basket.quantity}</p>
  <button type="button" class="more" click.trigger="add()">+</button>`,
class QuantityField {
  static inject = [Basket];

  constructor(basket) {
    this.basket = basket;
  }

  add() {
    this.basket.quantity++;
  }
});

const VoucherBox = element('voucher-box', `
  <label>Voucher <input value.bind="code"></label>
  <button type="button" class="voucher" click.trigger="apply()">Apply voucher</button>
  <p class="discount">Discount: \${basket.discount} %</p>`,
class VoucherBox {
  static inject = [Basket];

  constructor(basket) {
    this.basket = basket;
    this.code = 'SAVE10';
  }

  apply() {
    this.basket.redeem(this.code);
  }
});

export const elements = [QuantityField, VoucherBox];

export class App {
  title = 'Basket';
}
inlineView(`<template>
  <h1>\${title}</h1>
  <quantity-field></quantity-field>
  <voucher-box></voucher-box>
</template>`)(App);
