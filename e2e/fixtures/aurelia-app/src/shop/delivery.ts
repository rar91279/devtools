import { customElement } from 'aurelia';

@customElement({
  name: 'basket-line',
  template: `
    <p>\${name}: \${quantity} <button type="button" class="more" click.trigger="add()">+</button></p>`,
  bindables: ['name'],
})
export class BasketLine {
  name = '';
  quantity = 1;

  add() {
    this.quantity++;
  }
}

@customElement({
  name: 'delivery-picker',
  template: `
    <p class="delivery">Delivery: \${label()}</p>
    <button type="button" class="standard" click.trigger="choose('standard')">Standard</button>
    <button type="button" class="express" click.trigger="choose('express')">Express</button>`,
})
export class DeliveryPicker {
  method = 'standard';

  choose(method: string) {
    this.method = method;
  }

  label() {
    return this.method === 'express' ? 'Express, tomorrow' : 'Standard, 3 days';
  }
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <basket-line repeat.for="name of products" name.bind="name"></basket-line>
    <delivery-picker></delivery-picker>`,
  dependencies: [BasketLine, DeliveryPicker],
})
export class DeliveryApp {
  title = 'Basket';
  products = ['Notebook', 'Pencil'];
}

export { DeliveryApp as App };
