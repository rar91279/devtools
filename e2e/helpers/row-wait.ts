import { expect } from '@playwright/test';
import type { Cdp } from './devtools-cdp';

// A missing Components row once took 10-15 s to fail with nothing to go on; these name the cause.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
export const TREE_ROW = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})`;

/** Counts the panel's tree-changed events from now on, for rowDiagnostics */
export const countTreeChanges = (panel: Cdp) => panel.eval(`(window.__treeChanges ??= (${VM}.onTreeChanged(() => window.__treeChanges++), 0), true)`);

// Runs in the inspected page through the panel's own inspectedWindow, so no Playwright page is needed
const HOOK_STATE = `(() => {
  const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (!h) return 'no hook';
  const tree = h.getComponentTreeV2();
  const names = [];
  const walk = (nodes) => nodes.forEach((n) => (names.push(n.componentId + ' ' + n.name), walk(n.children)));
  if (tree && tree.apps) walk(tree.apps);
  return 'apps ' + JSON.stringify(h.getApps().map((a) => a.version)) + ', hook tree ' + ((tree && tree.error) || names.join(', '));
})()`;

export async function rowDiagnostics(panel: Cdp): Promise<string> {
  return panel.eval<string>(`(async () => {
    const hook = await new Promise((resolve) => chrome.devtools.inspectedWindow.eval(${JSON.stringify(HOOK_STATE)}, (result, error) => resolve(error ? 'hook unreadable: ' + JSON.stringify(error) : result)));
    const rows = [...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].map((r) => r.id.slice(5) + ' ' + r.querySelector('.node-name').textContent.trim());
    const tab = ${VM}.componentsTab;
    const state = tab ? JSON.stringify({ error: tab.error, looking: tab.looking, busy: tab.busy, apps: tab.snapshot ? tab.snapshot.apps.length : null }) : 'no components tab';
    return hook + '; panel rows ' + rows.join(', ') + '; tree-changed ' + (window.__treeChanges ?? 'not counted') + '; components tab ' + state;
  })()`);
}

/** Waits for the Components row; on timeout prints the hook tree, app versions and tree-changed count, then fails as before */
export async function waitForRow(panel: Cdp, name: string, timeout = 15000): Promise<void> {
  try {
    await expect.poll(() => panel.eval<boolean>(`!!${TREE_ROW(name)}`), { timeout }).toBe(true);
  } catch (error) {
    console.log(`Row ${name} missing: ${await rowDiagnostics(panel)}`);
    throw error;
  }
}
