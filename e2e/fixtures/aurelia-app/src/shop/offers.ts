import { customElement } from 'aurelia';

@customElement({
  name: 'member-offer',
  template: '<p class="offer">10 % off for members</p>',
})
export class MemberOffer {}

@customElement({
  name: 'product-card',
  template: '<p>${name}: ${price} EUR</p>',
  bindables: ['name', 'price'],
})
export class ProductCard {
  name = '';
  price = 0;
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <p class="customer">Signed in as \${customer.name}, member since \${customer.memberSince}</p>
    <member-offer if.bind="customer.isMember"></member-offer>
    <product-card repeat.for="product of products" name.bind="product.name" price.bind="product.price"></product-card>`,
  dependencies: [MemberOffer, ProductCard],
})
export class OffersApp {
  title = 'Offers';
  customer = { name: 'Ann', memberSince: 2024 };
  products = [{ name: 'Notebook', price: 4 }, { name: 'Pencil', price: 1 }];
}

export { OffersApp as App };
