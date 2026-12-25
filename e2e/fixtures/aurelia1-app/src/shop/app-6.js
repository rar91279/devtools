import { inlineView } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';

export class App {
  title = 'Account';

  configureRouter(config) {
    config.map([
      { route: ['', 'orders'], name: 'orders', moduleId: PLATFORM.moduleName('shop/order-list', 'shop'), title: 'Orders' },
      { route: 'invoices', name: 'invoices', moduleId: PLATFORM.moduleName('shop/invoice-list', 'shop'), title: 'Invoices' },
    ]);
  }
}
inlineView(`<template>
  <h1>\${title}</h1>
  <a class="orders" href="#/orders">Orders</a>
  <a class="invoices" href="#/invoices">Invoices</a>
  <router-view></router-view>
</template>`)(App);
