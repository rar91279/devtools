import type { Page } from '@playwright/test';

/** Calls one of our tools as Chrome DevTools for agents does: it dispatches devtoolstooldiscovery on the page */
export const runTool = (app: Page, name: string, args: Record<string, unknown> = {}) =>
  app.evaluate(({ name, args }) => {
    let group: any;
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
    const result = group.tools.find((tool: any) => tool.name === name).execute(args);
    return result && 'host' in result ? { ...result, host: result.host?.localName ?? null } : result;
  }, { name, args });

/** Lets agents change the app until the page reloads, without the Settings page */
export const allowChanges = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.allowAgentActions(true));
