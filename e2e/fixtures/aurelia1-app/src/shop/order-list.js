import { inlineView } from 'aurelia-framework';

export class OrderList {}
inlineView('<template><h2>Orders</h2><p>No open orders</p></template>')(OrderList);
