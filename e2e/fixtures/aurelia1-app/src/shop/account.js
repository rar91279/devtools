import { inlineView } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';

export class App {
  title = 'Account';

  configureRouter(config) {
    config.map([
      { route: ['', 'orders'], name: 'orders', moduleId: PLATFORM.moduleName('shop/order-list'), title: 'Orders' },
      { route: 'invoices', name: 'invoices', moduleId: PLATFORM.moduleName('shop/invoice-list'), title: 'Invoices' },
    ]);
  }
}
inlineView(`<template>
  <h1>\${title}</h1>
  <a class="orders" href="${location.search}#/orders">Orders</a>
  <a class="invoices" href="${location.search}#/invoices">Invoices</a>
  <router-view></router-view>
</template>`)(App);
