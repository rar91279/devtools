import { inlineView } from 'aurelia-framework';
import { element } from './element';

const MemberOffer = element('member-offer', '<p class="offer">10 % off for members</p>', class MemberOffer {});

const ProductCard = element('product-card', '<p>${name}: ${price} EUR</p>', class ProductCard {}, ['name', 'price']);

export const elements = [MemberOffer, ProductCard];

export class App {
  title = 'Offers';
  customer = { name: 'Ann', memberSince: 2024 };
  products = [{ name: 'Notebook', price: 4 }, { name: 'Pencil', price: 1 }];
}
inlineView(`<template>
  <h1>\${title}</h1>
  <p class="customer">Signed in as \${customer.name}, member since \${customer.memberSince}</p>
  <member-offer if.bind="customer.isMember"></member-offer>
  <product-card repeat.for="product of products" name.bind="product.name" price.bind="product.price"></product-card>
</template>`)(App);
