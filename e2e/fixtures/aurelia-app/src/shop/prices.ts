import { customElement, resolve, singleton } from 'aurelia';
import { RouterConfiguration } from '@aurelia/router';

@singleton
export class RateService {
  private readonly rates = new Map([['EUR', 1]]);
  private readonly waiting = new Map<string, (rate: number) => void>();

  rateOf(currency: string): Promise<number> {
    const rate = this.rates.get(currency);
    return rate ? Promise.resolve(rate) : new Promise((resolve) => this.waiting.set(currency, resolve));
  }
}

@customElement({
  name: 'currency-note',
  template: '<p class="rate">1 EUR = ${rate} ${currency}</p>',
  bindables: ['currency'],
})
export class CurrencyNote {
  currency = 'EUR';
  rate = 0;
  private readonly rates = resolve(RateService);

  async binding() {
    this.rate = await this.rates.rateOf(this.currency);
  }
}

@customElement({
  name: 'price-list',
  template: `
    <h2>Prices</h2>
    <p>Notebook: 4 EUR</p>
    <currency-note currency="CHF"></currency-note>`,
  dependencies: [CurrencyNote],
})
export class PriceList {}

@customElement({ name: 'start-page', template: '<h2>Start</h2>' })
export class StartPage {}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <a class="start" href="start${location.search}">Start</a>
    <a class="prices" href="prices${location.search}">Prices</a>
    <au-viewport></au-viewport>`,
})
export class PricesApp {
  static routes = [
    { path: ['', 'start'], component: StartPage, title: 'Start' },
    { path: 'prices', component: PriceList, title: 'Prices' },
  ];

  title = 'Shop';
}

export const plugins = [RouterConfiguration];

export { PricesApp as App };
