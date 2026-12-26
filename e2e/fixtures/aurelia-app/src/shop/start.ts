import Aurelia, { type Constructable } from 'aurelia';
import * as account from './account';
import * as basket from './basket';
import * as basketStore from './basket-store';
import * as delivery from './delivery';
import * as newsletter from './newsletter';
import * as offers from './offers';
import * as order from './order';
import * as prices from './prices';
import * as products from './products';
import * as voucher from './voucher';

// imported statically, so that they end up in the main script, as the code of a real app does
const SHOPS: Record<string, { App: Constructable; plugins?: unknown[] }> = {
  1: delivery,
  2: voucher,
  3: offers,
  4: basket,
  5: prices,
  6: account,
  7: basketStore,
  8: products,
  9: order,
  10: newsletter,
};

/** A small shop with one seeded fault, 1 to 10; e2e/helpers/agent-jobs.ts has the question and the answer of each */
export async function startShop(fault: string) {
  const { App, plugins = [] } = SHOPS[fault];
  await new Aurelia().register(...plugins).app({ host: document.querySelector('app')!, component: App }).start();
}
