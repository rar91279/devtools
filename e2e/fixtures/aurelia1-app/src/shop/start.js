import { PLATFORM } from 'aurelia-pal';

// the chunk of these modules loads only with ?fault
const APPS = {
  1: PLATFORM.moduleName('shop/app-1', 'shop'),
  2: PLATFORM.moduleName('shop/app-2', 'shop'),
  3: PLATFORM.moduleName('shop/app-3', 'shop'),
  4: PLATFORM.moduleName('shop/app-4', 'shop'),
  5: PLATFORM.moduleName('shop/app-5', 'shop'),
  6: PLATFORM.moduleName('shop/app-6', 'shop'),
  7: PLATFORM.moduleName('shop/app-7', 'shop'),
  8: PLATFORM.moduleName('shop/app-8', 'shop'),
  9: PLATFORM.moduleName('shop/app-9', 'shop'),
  10: PLATFORM.moduleName('shop/app-10', 'shop'),
};

/** A small shop with one seeded fault, 1 to 10; e2e/helpers/agent-jobs.ts has the question and the answer of each */
export async function startShop(aurelia, fault) {
  const { elements = [], plugins } = await aurelia.loader.loadModule(APPS[fault]);
  aurelia.use.standardConfiguration().globalResources(elements);
  plugins?.addTo(aurelia.use);
  await aurelia.start();
  await aurelia.setRoot(APPS[fault]);
}
