import { test, expect } from '@playwright/test';
import { expectFindFocus, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';
import { misplaced, sectionIndents, type SectionIndent } from '../helpers/indent';

// Round 68 services-used-by: a container with only its own event aggregator is listed, and Used by names the components holding a service

const js = (value: string) => JSON.stringify(value);
const click = (panel: Cdp, selector: string) =>
  expect.poll(() => panel.eval<boolean>(`(() => { const el = document.querySelector(${js(selector)}); el?.click(); return !!el; })()`), { timeout: 15000 }).toBe(true);

async function showServicesWithFramework(panel: Cdp) {
  await click(panel, '#tab-services');
  await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-services [role=treeitem]').length`), { timeout: 15000 }).toBeGreaterThan(0);
  await panel.eval(`(() => { const chip = [...document.querySelectorAll('#panel-services .layer-chip')].find((b) => b.textContent.trim() === 'Framework'); if (chip.getAttribute('aria-pressed') !== 'true') chip.click(); return true; })()`);
}

const options = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('#panel-services [role=option]')].map((o) => o.getAttribute('aria-label'))`);

for (const [label, url, aggregator, unused] of [
  ['Aurelia 2', 'http://localhost:4192/', 'IEventAggregator', 'ITemplateCompiler'],
  ['Aurelia 1', 'http://localhost:4175/', 'EventAggregator', 'ViewEngine'],
] as const) {
  test.describe(`Services Used by, ${label}`, () => {
    test('Feature container in Chrome: static-badge registers only its own event aggregator and is listed', async () => {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await showServicesWithFramework(panel);
        await click(panel, '#panel-services [role=treeitem][aria-label^="static-badge,"]');
        await expect.poll(() => options(panel), { timeout: 10000 }).toContainEqual(expect.stringMatching(new RegExp(`^${aggregator}, singleton, framework`)));
        panel.close();
      } finally {
        await context.close();
      }
    });

    test('Used by in Chrome: the root event aggregator lists counter with field ea and the link selects it in Components', async () => {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await showServicesWithFramework(panel);
        await click(panel, `#panel-services [role=option][aria-label^="${aggregator},"]`);
        const items = `[...document.querySelectorAll('#panel-services section[aria-label="Used by components"] li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim())`;
        await expect.poll(() => panel.eval<string[]>(items), { timeout: 10000 }).toContainEqual(expect.stringMatching(/^counter · field ea( · \d+ instances)?$/));
        const header = `document.querySelector('#panel-services section[aria-label="Used by components"] .section-header')`;
        expect(await panel.eval<string[]>(`[${header}.querySelector('.section-title').textContent, ${header}.title]`)).toEqual(['Used by components', 'Services that inject it are not listed.']);
        await click(panel, `#panel-services [role=option][aria-label^="${unused},"]`);
        await expect.poll(() => panel.eval<boolean>(`[...document.querySelectorAll('#panel-services p.empty')].some((p) => p.textContent.trim() === 'No component injects it. Services are not checked.')`)).toBe(true);
        expect(await panel.eval<boolean>(`!!${header}`)).toBe(false);
        await click(panel, `#panel-services [role=option][aria-label^="${aggregator},"]`);
        await click(panel, '#panel-services section[aria-label="Used by components"] button[title^="Select counter in Components"]');
        await expect.poll(() => panel.eval<string>(`document.getElementById('tab-components')?.getAttribute('aria-selected') ?? ''`)).toBe('true');
        await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role=treeitem][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^counter/);
        panel.close();
      } finally {
        await context.close();
      }
    });

    test('Ctrl+F in Services focuses Filter services and DevTools does not open its own Find bar', async () => {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await showServicesWithFramework(panel);
        await expectFindFocus(panel, 'services', 'Filter services');
        panel.close();
      } finally {
        await context.close();
      }
    });

    test('Error notice under the header: a failed Used by read shows its notice at the section body inset', async () => {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await showServicesWithFramework(panel);
        await app.evaluate(() => { (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getRegistrationConsumers = () => ({ error: 'read failed' }); });
        await click(panel, `#panel-services [role=option][aria-label^="${aggregator},"]`);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-services section[aria-label="Used by components"] state-notice .notice-error')`), { timeout: 10000 }).toBe(true);
        expect(misplaced(await panel.eval<SectionIndent[]>(sectionIndents('#panel-services')))).toEqual([]);
        panel.close();
      } finally {
        await context.close();
      }
    });
  });
}
