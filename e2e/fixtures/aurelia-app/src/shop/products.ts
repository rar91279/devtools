import { customElement } from 'aurelia';

const discounts = Array.from({ length: 400 }, (_, i) => ({ from: i * 25, percent: i % 30 }));

@customElement({
  name: 'price-tag',
  template: '<span class="price">${text}</span>',
  bindables: ['amount'],
})
export class PriceTag {
  amount = 0;
  text = '';

  binding() {
    let price = this.amount;
    for (const { from, percent } of discounts) {
      const steps = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
      if (this.amount >= from) price = this.amount * (1 - percent / 100);
      this.text = steps.format(price);
    }
  }
}

@customElement({
  name: 'product-row',
  template: '<p>${product.name}: <price-tag amount.bind="product.price"></price-tag></p>',
  bindables: ['product'],
  dependencies: [PriceTag],
})
export class ProductRow {
  product = { name: '', price: 0 };
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <button type="button" class="all" click.trigger="showAll()">Show all products</button>
    <product-row repeat.for="product of products" product.bind="product"></product-row>`,
  dependencies: [ProductRow],
})
export class ProductsApp {
  title = 'Products';
  products: { name: string; price: number }[] = [];

  showAll() {
    this.products = Array.from({ length: 30 }, (_, i) => ({ name: `Product ${i + 1}`, price: 10 + i }));
  }
}

export { ProductsApp as App };
