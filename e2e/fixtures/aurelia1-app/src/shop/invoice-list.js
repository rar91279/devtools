import { inlineView } from 'aurelia-framework';
import { Redirect } from 'aurelia-router';

class Session {
  user = 'Ann';
  roles = ['customer', 'billing'];
}

export class InvoiceList {
  static inject = [Session];

  constructor(session) {
    this.session = session;
  }

  canActivate() {
    return this.session.roles.includes('accounting') ? true : new Redirect('orders');
  }
}
inlineView('<template><h2>Invoices</h2><p>2 invoices</p></template>')(InvoiceList);
