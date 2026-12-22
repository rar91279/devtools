import { test, expect, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Services container tree on the first visit in real DevTools (round 56). SERVICES_LOOP=<n> repeats each scenario n times and logs every miss instead of failing; SERVICES_THROTTLE=<rate> slows the page CPU

const LOOP = Number(process.env.SERVICES_LOOP ?? 0);
const THROTTLE = Number(process.env.SERVICES_THROTTLE ?? 0);
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

interface Sample {
  answers: Array<{ at: number; count: number | string }>;
  treeChangedAfterFirst: boolean;
  containers: number;
  selected: string | null;
  rows: number;
  header: string;
  hookCount: number | null;
}

const RECORDER = `(() => {
  const vm = ${VM};
  const rec = window.__servicesRec = { start: performance.now(), answers: [], treeChanged: 0 };
  const host = vm.debugHost;
  const list = host.listContainers.bind(host);
  host.listContainers = async () => {
    const result = await list();
    rec.answers.push({ at: Math.round(performance.now() - rec.start), count: Array.isArray(result) ? result.length : String(result?.error ?? result) });
    return result;
  };
  vm.onTreeChanged(() => { if (rec.answers.length) rec.treeChanged++; });
  return true;
})()`;

const SAMPLE = `(() => {
  const vm = ${VM};
  const tab = vm.servicesTab;
  const rec = window.__servicesRec;
  return {
    answers: rec.answers,
    treeChangedAfterFirst: rec.treeChanged > 0,
    containers: tab?.containers.length ?? -1,
    selected: tab?.selectedContainerId ?? null,
    rows: document.querySelectorAll('#panel-services [role=treeitem]').length,
    header: document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected="true"]')?.getAttribute('aria-label') ?? '',
  };
})()`;

const click = (panel: Cdp, selector: string) => expect.poll(() => panel.eval<boolean>(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el?.click(); return !!el; })()`), { timeout: 15000 }).toBe(true);

const hookCount = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.listContainers?.().length ?? null).catch(() => null);

async function sample(app: Page, panel: Cdp, waitMs: number): Promise<Sample> {
  await new Promise((resolve) => setTimeout(resolve, waitMs));
  return { ...(await panel.eval<Omit<Sample, 'hookCount'>>(SAMPLE)), hookCount: await hookCount(app) };
}

const servicesShown = (panel: Cdp) => panel.eval<boolean>(`document.getElementById('tab-services')?.getAttribute('aria-selected') === 'true'`);

// Right after a reload Components can still list the old page's row, whose container lookup fails; like a user, click again
async function showServicesFromComponents(panel: Cdp) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await click(panel, '#tab-components');
    // A click on the previous page's row only finds that row again in the new tree; until then the inspector shows the old selection
    await expect.poll(() => panel.eval<boolean>(`(() => {
      if (${VM}.selectedElement?.name === 'service-scope') return true;
      document.querySelector('#panel-components [role="treeitem"][aria-label^="service-scope"]')?.click();
      return false;
    })()`), { timeout: 15000 }).toBe(true);
    await expect.poll(() => panel.eval<boolean>(`(() => {
      const item = [...document.querySelectorAll('#panel-components [role=menuitem]')].find((i) => i.textContent.trim() === 'Show in Services');
      if (item) return (item.click(), true);
      const button = document.querySelector('#panel-components button[aria-label="More actions"]');
      if (button?.getAttribute('aria-expanded') !== 'true') button?.click();
      return false;
    })()`), { timeout: 15000 }).toBe(true);
    if (await expect.poll(() => servicesShown(panel), { timeout: 2000 }).toBe(true).then(() => true, () => false)) return;
  }
}

const rootMiss = (s: Sample) => s.rows === 0 || !s.header.startsWith('Root container');
const scopeMiss = (s: Sample) => s.rows === 0 || s.selected === null || !s.header.startsWith('service-scope,');

type Scenario = 'a' | 'b' | 'c';

async function run(scenario: Scenario, url: string): Promise<Array<[string, Sample, boolean]>> {
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    if (THROTTLE) await (await context.newCDPSession(app)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(RECORDER);
    const out: Array<[string, Sample, boolean]> = [];
    if (scenario === 'b') {
      await showServicesFromComponents(panel);
      const s = await sample(app, panel, 3000);
      out.push(['b', s, scopeMiss(s)]);
    } else {
      await click(panel, '#tab-services');
      const s = await sample(app, panel, 3000);
      out.push(['a', s, rootMiss(s)]);
    }
    if (scenario === 'c') {
      await panel.eval(`(window.__servicesRec = { start: performance.now(), answers: [], treeChanged: 0 }, true)`);
      await app.reload();
      const reloaded = await sample(app, panel, 3000);
      out.push(['c-a', reloaded, rootMiss(reloaded)]);
      await app.reload();
      await showServicesFromComponents(panel);
      const shown = await sample(app, panel, 3000);
      out.push(['c-b', shown, scopeMiss(shown)]);
    }
    panel.close();
    return out;
  } finally {
    await context.close();
  }
}

for (const [label, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
  test.describe(`Services container tree on the first visit, ${label}`, () => {
    for (const scenario of ['a', 'b', 'c'] as Scenario[]) {
      test(`scenario ${scenario}`, async () => {
        test.setTimeout(LOOP ? LOOP * 60_000 : 90_000);
        const misses: string[] = [];
        let samples = 0;
        for (let i = 0; i < Math.max(1, LOOP); i++) {
          for (const [name, s, miss] of await run(scenario, url)) {
            samples++;
            if (miss) misses.push(`${label} ${name} run ${i + 1}: ${JSON.stringify(s)}`);
            if (!LOOP) expect(miss, JSON.stringify(s)).toBe(false);
          }
        }
        if (LOOP) console.log(`[services-loop] ${label} scenario ${scenario}${THROTTLE ? ` throttle ${THROTTLE}x` : ''}: ${misses.length} misses in ${samples} samples\n${misses.join('\n')}`);
      });
    }
  });
}
