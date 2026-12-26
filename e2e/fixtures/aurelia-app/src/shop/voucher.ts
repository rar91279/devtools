import { customElement, resolve, singleton } from 'aurelia';

@singleton
export class Basket {
  quantity = 3;
  discount = 0;
  private readonly offer = { code: 'SAVE10', percent: 10, perCustomer: 1 };

  redeem(code: string) {
    if (code !== this.offer.code) return;
    this.discount = this.offer.percent;
    this.settle();
  }

  settle() {
    this.quantity = Math.min(this.quantity, this.offer.perCustomer);
  }
}

@customElement({
  name: 'quantity-field',
  template: `
    <p class="quantity">Notebooks: \${basket.quantity}</p>
    <button type="button" class="more" click.trigger="add()">+</button>`,
})
export class QuantityField {
  readonly basket = resolve(Basket);

  add() {
    this.basket.quantity++;
  }
}

@customElement({
  name: 'voucher-box',
  template: `
    <label>Voucher <input value.bind="code"></label>
    <button type="button" class="voucher" click.trigger="apply()">Apply voucher</button>
    <p class="discount">Discount: \${basket.discount} %</p>`,
})
export class VoucherBox {
  readonly basket = resolve(Basket);
  code = 'SAVE10';

  apply() {
    this.basket.redeem(this.code);
  }
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <quantity-field></quantity-field>
    <voucher-box></voucher-box>`,
  dependencies: [QuantityField, VoucherBox],
})
export class VoucherApp {
  title = 'Basket';
}

export { VoucherApp as App };
