import { inlineView } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';

export class App {
  title = 'Shop';

  configureRouter(config) {
    config.map([
      { route: ['', 'start'], name: 'start', moduleId: PLATFORM.moduleName('shop/start-page', 'shop'), title: 'Start' },
      { route: 'prices', name: 'prices', moduleId: PLATFORM.moduleName('shop/price-list', 'shop'), title: 'Prices' },
    ]);
  }
}
inlineView(`<template>
  <h1>\${title}</h1>
  <a class="start" href="#/start">Start</a>
  <a class="prices" href="#/prices">Prices</a>
  <router-view></router-view>
</template>`)(App);
