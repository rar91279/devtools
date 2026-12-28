import path from 'path';
import type { BrowserContext, Page } from '@playwright/test';
import { injectHook, waitForAureliaDetection } from './extension-utils';

const BRIDGED = [
  'getComponentTreeV2',
  'getItemTexts',
  'forceBranch',
  'restoreBranch',
  'configureTimeline',
  'getTimeline',
  'clearTimeline',
  'getRouterSnapshot',
  'routerLoad',
  'testRoute',
  'listContainers',
  'listRegistrations',
  'getServiceState',
  'setServiceProperty',
  'findContainerId',
  'getRegistrationConsumers',
  'listResources',
  'getResourceUsage',
  'getStoreSnapshot',
  'getStoreState',
  'storeJumpTo',
  'storePin',
  'storeReset',
  'storeDispatch',
  'storeImport',
  'setPropertyById',
  'setPropertyPath',
  'addPropertyEntry',
  'deletePropertyEntry',
  'enableUpdateHighlight',
  'getUpdateCounts',
  'clearUpdateCounts',
  'getErrors',
  'getErrorCounts',
  'getWarningCounts',
  'getUnknownElements',
  'clearErrors',
  'getMessagingSnapshot',
  'getMessagingListeners',
  'dispatchSignal',
  'publishMessage',
  'configureMessageLog',
  'getMessageLog',
  'clearMessageLog',
  'getMessageJson',
  'startProfiling',
  'stopProfiling',
  'getProfilingStatus',
  'getPlugins',
  'getApps',
  'getPluginPanels',
  'getPluginSections',
  'runPluginAction',
];

export interface BridgeOptions {
  url?: string;
  width?: number;
  tab?: string;
  version?: number;
}

/**
 * Opens panel.html as a page whose debug host forwards hook calls to the real fixture page,
 * and forwards the page's pushed hook batches back to the panel (real inspectedWindow wiring
 * cannot run outside DevTools). Streaming is turned on in the page, as devtools.ts would.
 */
export async function openBridgedPanel(context: BrowserContext, extensionId: string, options: BridgeOptions = {}) {
  const app = await context.newPage();
  await app.goto(options.url ?? '/');
  await waitForAureliaDetection(app, options.version);
  await injectHook(app);

  const panel = await context.newPage();
  await panel.setViewportSize({ width: options.width ?? 1280, height: 720 });
  await panel.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
    app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
  await panel.exposeFunction('__pageUrl', () => app.url());
  // The plugin tabs' calls load build/hook-plugins.js into the page on first use, as the debug host's evalPlugin does
  await panel.exposeFunction('__pluginCall', async (method: string, args: unknown[]) => {
    if (!(await app.evaluate(() => !!(window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_plugins__))) {
      await app.addScriptTag({ path: path.join(__dirname, '..', '..', 'dist', 'build', 'hook-plugins.js') });
    }
    const result = await app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m]?.(...a) ?? null, { m: method, a: args });
    return result ?? { error: 'The page did not answer. Reload the page.' };
  });
  type Batch = { events: unknown[]; dropped: number };
  const forward = (b: Batch) => panel.evaluate((x) => (window as any).__vm.onHookEvents(x.events, x.dropped), b);
  // Batches pushed before the panel is wired (the page load row on setStreaming) are held, not dropped
  let early: Batch[] | null = [];
  await app.exposeFunction('__forwardBatch', (batch: Batch) => (early ? void early.push(batch) : forward(batch)));
  await app.evaluate(() => {
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
    });
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });

  await panel.goto(`chrome-extension://${extensionId}/panel.html`);
  await panel.waitForSelector('panel-app', { timeout: 10000 });
  await panel.evaluate(({ methods, version }) => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    w.__vm = vm;
    Object.assign(vm.debugHost, Object.fromEntries(methods.map((m: string) => [m, call(m)])), {
      // the panel asks on a click or a key only, so the hook may create the observer
      setPropertyWatch: (id: string, prop: unknown, state: unknown) => w.__hookCall('setPropertyWatch', [id, prop, state, true]),
      watchComponent: async () => false,
      unwatchComponent: async () => true,
      revealInElements: async () => true,
      highlight: async () => true,
      getPageUrl: () => w.__pageUrl(),
      selectComponentByKey: async () => undefined,
      evalPlugin: (method: string, ...args: unknown[]) => w.__pluginCall(method, args),
    });
    vm.status.state = 'detected';
    vm.status.version = version;
  }, { methods: BRIDGED, version: options.version ?? 2 });
  const held = early;
  early = null;
  for (const batch of held) await forward(batch);
  await panel.evaluate(() => window.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible: true } })));
  if (options.tab) {
    // A tab that does not fit sits in the More tabs menu, so the tab is selected through the view model
    await panel.evaluate((tab) => ((window as any).__vm.activeTab = tab), options.tab);
  }
  return { app, panel };
}

/** Clicks in the page itself: Playwright clicks on a background page wait for frames that never come. */
export const clickInPage = (app: Page, selector: string) =>
  app.evaluate((s) => (document.querySelector(s) as HTMLElement).click(), selector);
