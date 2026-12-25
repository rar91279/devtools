import Aurelia from 'aurelia';

/** A small shop with one seeded fault, 1 to 10; e2e/helpers/agent-jobs.ts has the question and the answer of each */
export async function startShop(fault: string) {
  const { App, plugins = [] } = await import(`./app-${fault}.ts`);
  await new Aurelia().register(...plugins).app({ host: document.querySelector('app')!, component: App }).start();
}
