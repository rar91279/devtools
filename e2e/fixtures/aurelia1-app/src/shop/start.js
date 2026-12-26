import { PLATFORM } from 'aurelia-pal';

// without a chunk name, so that they end up in the main script, as the code of a real app does
const SHOPS = {
  1: PLATFORM.moduleName('shop/delivery'),
  2: PLATFORM.moduleName('shop/voucher'),
  3: PLATFORM.moduleName('shop/offers'),
  4: PLATFORM.moduleName('shop/basket'),
  5: PLATFORM.moduleName('shop/prices'),
  6: PLATFORM.moduleName('shop/account'),
  7: PLATFORM.moduleName('shop/basket-store'),
  8: PLATFORM.moduleName('shop/products'),
  9: PLATFORM.moduleName('shop/order'),
  10: PLATFORM.moduleName('shop/newsletter'),
};

/** A small shop with one seeded fault, 1 to 10; e2e/helpers/agent-jobs.ts has the question and the answer of each */
export async function startShop(aurelia, fault) {
  const { elements = [], plugins } = await aurelia.loader.loadModule(SHOPS[fault]);
  aurelia.use.standardConfiguration().globalResources(elements);
  plugins?.addTo(aurelia.use);
  await aurelia.start();
  await aurelia.setRoot(SHOPS[fault]);
}
