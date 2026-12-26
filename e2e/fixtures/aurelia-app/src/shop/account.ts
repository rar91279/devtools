import { customElement, resolve, singleton } from 'aurelia';
import { RouterConfiguration } from '@aurelia/router';

@singleton
export class Session {
  readonly user = 'Ann';
  readonly roles = ['customer', 'billing'];
}

@customElement({ name: 'order-list', template: '<h2>Orders</h2><p>No open orders</p>' })
export class OrderList {}

@customElement({ name: 'invoice-list', template: '<h2>Invoices</h2><p>2 invoices</p>' })
export class InvoiceList {
  private readonly session = resolve(Session);

  canLoad() {
    return this.session.roles.includes('accounting') ? true : `orders${location.search}`;
  }
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <a class="orders" href="orders${location.search}">Orders</a>
    <a class="invoices" href="invoices${location.search}">Invoices</a>
    <au-viewport></au-viewport>`,
})
export class AccountApp {
  static routes = [
    { path: ['', 'orders'], component: OrderList, title: 'Orders' },
    { path: 'invoices', component: InvoiceList, title: 'Invoices' },
  ];

  title = 'Account';
}

export const plugins = [RouterConfiguration];

export { AccountApp as App };
