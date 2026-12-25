import { inlineView } from 'aurelia-framework';

class RateService {
  rates = new Map([['EUR', 1]]);
  waiting = new Map();

  rateOf(currency) {
    const rate = this.rates.get(currency);
    return rate ? Promise.resolve(rate) : new Promise((resolve) => this.waiting.set(currency, resolve));
  }
}

export class PriceList {
  static inject = [RateService];

  constructor(rates) {
    this.rates = rates;
    this.currency = 'CHF';
    this.rate = 0;
  }

  async canActivate() {
    this.rate = await this.rates.rateOf(this.currency);
    return true;
  }
}
inlineView(`<template>
  <h2>Prices</h2>
  <p>Notebook: 4 EUR</p>
  <p class="rate">1 EUR = \${rate} \${currency}</p>
</template>`)(PriceList);
