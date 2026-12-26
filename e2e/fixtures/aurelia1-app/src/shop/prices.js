import { inlineView } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';

export class App {
  title = 'Shop';

  configureRouter(config) {
    config.map([
      { route: ['', 'start'], name: 'start', moduleId: PLATFORM.moduleName('shop/start-page'), title: 'Start' },
      { route: 'prices', name: 'prices', moduleId: PLATFORM.moduleName('shop/price-list'), title: 'Prices' },
    ]);
  }
}
inlineView(`<template>
  <h1>\${title}</h1>
  <a class="start" href="${location.search}#/start">Start</a>
  <a class="prices" href="${location.search}#/prices">Prices</a>
  <router-view></router-view>
</template>`)(App);
