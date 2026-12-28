import { afterEach, describe, it, expect, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { CreationFlame, creationSites, layoutFlame, mergeCreations, MAX_FLAME_CELLS } from '@/panel/tabs/creation-flame';
import type { CreationStack } from '@/shared/types';
import { defineElement } from './helpers';

const FlameElement = await defineElement('creation-flame', CreationFlame, 'src/panel/tabs/creation-flame.html');

const at = (fn: string, file: string, line: number) => `    at ${fn} (http://localhost:4192/${file}:${line}:5)`;
/** V8 order: innermost frame first */
const stack = (...frames: string[]) => frames.join('\n');
const fw = (fn: string, line: number) => at(fn, 'node_modules/.vite/deps/aurelia.js', line);

const STACKS: CreationStack[] = [
  { kind: 'binding', count: 3, stack: stack(at('renderRow', 'src/table.ts', 30), at('render', 'src/app.ts', 20), at('main', 'src/main.ts', 1)) },
  { kind: 'binding', count: 2, stack: stack(at('renderCell', 'src/cell.ts', 9), at('render', 'src/app.ts', 20), at('main', 'src/main.ts', 1)) },
  { kind: 'view', count: 4, stack: stack(fw('$view', 100), at('show', 'src/panel.ts', 7), at('main', 'src/main.ts', 1)) },
];

describe('mergeCreations', () => {
  it('merges shared outer frames and sums their counts', () => {
    const root = mergeCreations(STACKS.slice(0, 2), { kind: 'all', hideFramework: true });
    expect(root.count).toBe(5);
    const [main] = root.children;
    expect(main.name).toBe('main');
    expect(main.count).toBe(5);
    const [render] = main.children;
    expect(render.count).toBe(5);
    expect(render.children.map((c) => [c.name, c.count])).toEqual([['renderRow', 3], ['renderCell', 2]]);
  });

  it('counts only the picked kind', () => {
    const root = mergeCreations(STACKS, { kind: 'view', hideFramework: true });
    expect(root.count).toBe(4);
    expect(root.byKind.view).toBe(4);
    expect(root.byKind.binding).toBe(0);
  });

  it('drops framework frames when hidden and marks them when shown', () => {
    const hidden = mergeCreations([STACKS[2]], { kind: 'all', hideFramework: true });
    expect(hidden.children[0].children[0].children).toEqual([]);
    const shown = mergeCreations([STACKS[2]], { kind: 'all', hideFramework: false });
    const leaf = shown.children[0].children[0].children[0];
    expect(leaf.name).toBe('$view');
    expect(leaf.framework).toBe(true);
  });
});

describe('framework-only stacks and the creator', () => {
  const rh = (fn: string, line: number) => at(fn, 'node_modules/@aurelia/runtime-html/dist/esm/index.mjs', line);
  const bundle = (fn: string, line: number) => at(fn, 'assets/index.js', line);

  it('draws a stack with no app frame as one Framework cell named after its innermost frame', () => {
    const root = mergeCreations([
      { kind: 'binding', count: 3, stack: stack(rh('addBinding', 10), rh('bind', 20)) },
      { kind: 'binding', count: 2, stack: stack(rh('addBinding', 10), rh('render', 30)) },
      { kind: 'view', count: 1, stack: stack(fw('$view', 100)) },
    ], { kind: 'all', hideFramework: true });
    expect(root.children.map((c) => [c.name, c.count, c.site, c.framework, c.children.length])).toEqual([
      ['Framework (templating)', 5, null, true, 0],
      ['Framework', 1, null, true, 0],
    ]);
    expect(root.children[0].creator).toBe('created by the framework (templating)');
  });

  it('names the innermost app frame of the heaviest stack through a node as its creator', () => {
    const root = mergeCreations([
      { kind: 'view', count: 4, stack: stack(rh('$view', 5), at('App.toggleProfile', 'src/app.ts', 42), at('main', 'src/main.ts', 1)) },
      { kind: 'view', count: 1, stack: stack(at('App.addUser', 'src/app.ts', 50), at('main', 'src/main.ts', 1)) },
    ], { kind: 'all', hideFramework: true });
    const [main] = root.children;
    expect(main.creator).toBe('created by App.toggleProfile() (app.ts)');
    expect(main.children.map((c) => c.creator)).toEqual(['created by App.toggleProfile() (app.ts)', 'created by App.addUser() (app.ts)']);
  });

  it('tells framework frames in a bundle apart by their source map origin', () => {
    const origins = new Map([
      ['http://localhost:4192/assets/index.js:10:5', { url: 'http://localhost:4192/node_modules/@aurelia/runtime/dist/esm/index.mjs', file: 'index.mjs', line: 7 }],
      ['http://localhost:4192/assets/index.js:20:5', { url: 'http://localhost:4192/src/app.ts', file: 'app.ts', line: 50 }],
    ]);
    const stacks: CreationStack[] = [{ kind: 'binding', count: 2, stack: stack(bundle('a', 10), bundle('addUser', 20)) }];
    const root = mergeCreations(stacks, { kind: 'all', hideFramework: true, origins });
    expect(root.children.map((c) => [c.name, c.children.length])).toEqual([['addUser', 0]]);
    expect([root.children[0].file, root.children[0].creator]).toEqual(['app.ts:50', 'created by addUser() (app.ts:50)']);
    const onlyFramework = mergeCreations([{ kind: 'binding', count: 1, stack: stack(bundle('a', 10)) }], { kind: 'all', hideFramework: true, origins });
    expect(onlyFramework.children.map((c) => c.name)).toEqual(['Framework (binding)']);
  });

  it('Dev server deps stack names its area', () => {
    const chunk = 'http://localhost:4194/node_modules/.vite/deps/chunk-OXGKXWHN.js?v=4ab66e1b';
    const mapped = (file: string) => ({ url: `http://localhost:4194/node_modules/@aurelia/${file}`, file: 'x.ts', line: 1 });
    const origins = new Map([
      [`${chunk}:7:3`, mapped('platform/src/index.ts')],
      [`${chunk}:10:5`, mapped('runtime-html/src/templating/view.ts')],
      [`${chunk}:20:5`, mapped('runtime-html/src/resources/template-controllers/if.ts')],
    ]);
    const frames = [`    at queue (${chunk}:7:3)`, `    at _ViewFactory.create (${chunk}:10:5)`, `    at If._swap (${chunk}:20:5)`];
    const root = mergeCreations([{ kind: 'view', count: 1, stack: stack(...frames) }], { kind: 'all', hideFramework: true, origins });
    expect(root.children.map((c) => [c.name, c.creator])).toEqual([['Framework (templating)', 'created by the framework (templating)']]);
  });

  it('lists each site to map once, heaviest stacks first, at most the limit, without extension frames', () => {
    const stacks: CreationStack[] = [
      { kind: 'binding', count: 1, stack: stack(bundle('a', 1), bundle('b', 2)) },
      { kind: 'binding', count: 5, stack: stack(bundle('c', 3), bundle('a', 1), '    at x (chrome-extension://abc/build/hook.js:1:1)') },
    ];
    expect(creationSites(stacks).map((s) => s.line)).toEqual([3, 1, 2]);
    expect(creationSites(stacks, 2).map((s) => s.line)).toEqual([3, 1]);
  });
});

describe('layoutFlame', () => {
  it('puts the outermost frame on top with widths in percent of the root', () => {
    const cells = layoutFlame(mergeCreations(STACKS, { kind: 'all', hideFramework: true }));
    const top = cells.filter((c) => c.depth === 0);
    expect(top.map((c) => [c.name, c.width])).toEqual([['main', 100]]);
    const second = cells.filter((c) => c.depth === 1).map((c) => [c.name, Math.round(c.width * 10) / 10, Math.round(c.left * 10) / 10]);
    expect(second).toEqual([['render', 55.6, 0], ['show', 44.4, 55.6]]);
  });

  it('merges nodes under half a percent into one more cell', () => {
    const many: CreationStack[] = [{ kind: 'binding', count: 1000, stack: stack(at('big', 'src/a.ts', 1), at('main', 'src/main.ts', 1)) }];
    for (let i = 0; i < 3; i++) many.push({ kind: 'binding', count: 1, stack: stack(at(`tiny${i}`, 'src/a.ts', 10 + i), at('main', 'src/main.ts', 1)) });
    const cells = layoutFlame(mergeCreations(many, { kind: 'all', hideFramework: true }));
    const row = cells.filter((c) => c.depth === 1);
    expect(row.map((c) => c.name)).toEqual(['big', '…']);
    expect(row[1].count).toBe(3);
    expect(row[1].merged).toBe(true);
  });

  it(`stops at ${MAX_FLAME_CELLS} cells`, () => {
    const deep = Array.from({ length: 3000 }, (_, i) => at(`f${i}`, 'src/deep.ts', i + 1)).join('\n');
    const cells = layoutFlame(mergeCreations([{ kind: 'view', count: 1, stack: deep }], { kind: 'all', hideFramework: true }));
    expect(cells.length).toBe(MAX_FLAME_CELLS);
  });
});

let running: { stop(dispose?: boolean): unknown } | null = null;

async function render(stacks: CreationStack[], unavailable: string[] = [], totals: Record<string, number> | null = null) {
  const open = mock((_site: unknown) => {});
  const openInEditor = mock((_site: unknown) => {});
  const fixture = createFixture(
    '<creation-flame component.ref="flame" stacks.bind="stacks" unavailable.bind="unavailable" totals.bind="totals" open.bind="open" open-in-editor.bind="openInEditor"></creation-flame>',
    class { flame!: CreationFlame; stacks = stacks; unavailable = unavailable; totals = totals; open = open; openInEditor = openInEditor; },
    [FlameElement, Registration.instance(IPlatform, PLATFORM)],
  );
  running = fixture;
  await fixture.startPromise;
  await tasksSettled();
  const el = fixture.appHost;
  const cells = () => [...el.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const cell = (name: string) => cells().find((c) => c.dataset.name === name)!;
  const click = async (target: Element) => {
    (target as HTMLElement).click();
    await tasksSettled();
  };
  const key = async (target: Element, k: string, init: KeyboardEventInit = {}) => {
    const used = !target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
    await tasksSettled();
    return used;
  };
  const kindButton = (label: string) => [...el.querySelectorAll<HTMLButtonElement>('.flame-kinds button')].find((b) => b.textContent!.trim().split(' ')[0] === label)!;
  return { fixture, el, cells, cell, click, key, kindButton, open, openInEditor };
}

describe('creation-flame', () => {
  afterEach(async () => {
    await running?.stop(true);
    running = null;
  });

  it('filters by kind so the top row is as wide as the sampled views', async () => {
    const t = await render(STACKS);
    expect(t.kindButton('All').getAttribute('aria-pressed')).toBe('true');
    await t.click(t.kindButton('Views'));
    expect(t.kindButton('Views').getAttribute('aria-pressed')).toBe('true');
    expect(t.cells().map((c) => c.dataset.name)).toEqual(['main', 'show']);
    expect(t.cell('main').style.width).toBe('100%');
    expect(t.cell('main').getAttribute('title')).toBe('main · main.ts · 4 created (100 %) · created by show() (panel.ts)');
  });

  it('greys a kind whose creation point was not found', async () => {
    const t = await render(STACKS, ['subscription']);
    const button = t.kindButton('Subscriptions');
    expect([button.disabled, button.getAttribute('aria-disabled'), button.title]).toEqual([false, 'true', 'Not found in this app']);
    await t.click(button);
    expect([button.getAttribute('aria-pressed'), t.kindButton('All').getAttribute('aria-pressed')]).toEqual(['false', 'true']);
    expect(t.kindButton('Views').hasAttribute('aria-disabled')).toBe(false);
  });

  it('shows framework frames dimmed while the chip Framework is on, which starts off', async () => {
    const t = await render(STACKS);
    expect(t.cells().some((c) => c.dataset.name === '$view')).toBe(false);
    const chip = t.el.querySelector<HTMLButtonElement>('.flame-framework-chip')!;
    expect([chip.textContent!.trim(), chip.getAttribute('aria-pressed'), chip.title]).toEqual(['Framework', 'false', 'Show frames of Aurelia and node_modules']);
    await t.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(t.cell('$view').classList.contains('flame-framework')).toBe(true);
    await t.click(chip);
    expect(t.cells().some((c) => c.dataset.name === '$view')).toBe(false);
    expect(t.el.querySelector('.flame-toolbar input')).toBeNull();
  });

  it('selects a frame and opens its site in Sources and the editor', async () => {
    const t = await render(STACKS);
    await t.click(t.cell('render'));
    expect(t.cell('render').getAttribute('aria-selected')).toBe('true');
    expect(t.el.querySelector('.flame-detail-name')!.textContent).toContain('render');
    await t.click(t.el.querySelector('.flame-detail .nav-sources')!);
    expect(t.open.mock.calls[0][0]).toEqual({ url: 'http://localhost:4192/src/app.ts', line: 20, column: 5 });
    await t.click(t.el.querySelector('.flame-detail .nav-editor')!);
    expect(t.openInEditor.mock.calls[0][0]).toEqual({ url: 'http://localhost:4192/src/app.ts', line: 20, column: 5 });
  });

  it('names the creator of the selected frame', async () => {
    const t = await render(STACKS);
    await t.click(t.cell('main'));
    expect(t.el.querySelector('.flame-detail-creator')!.textContent!.trim()).toBe('created by show() (panel.ts)');
  });

  it('leaves the creator out when the selected frame is the creator, and puts each name in a label a narrow cell hides', async () => {
    const t = await render(STACKS);
    await t.click(t.cell('show'));
    expect(t.el.querySelector('.flame-detail-name')!.textContent).toContain('show');
    expect(t.el.querySelector('.flame-detail-creator')).toBeNull();
    expect(t.cell('show').querySelector('.flame-label')!.textContent).toBe('show');
    expect(readFileSync('src/panel/tabs/creation-flame.css', 'utf8')).toMatch(/\.flame-cell \{[^}]*container-type: inline-size;[\s\S]*@container \(max-width: [\d.]+px\) \{\s*\.flame-label \{ visibility: hidden; \}/);
  });

  it('offers Sources but no Editor on a framework frame', async () => {
    const t = await render(STACKS);
    await t.click(t.el.querySelector('.flame-framework-chip')!);
    await t.click(t.cell('$view'));
    expect(t.el.querySelector('.flame-detail .nav-sources')).not.toBeNull();
    expect(t.el.querySelector('.flame-detail .nav-editor')).toBeNull();
  });

  it('offers no links on a Framework cell', async () => {
    const t = await render([{ kind: 'view', count: 1, stack: stack(fw('$view', 100)) }]);
    await t.click(t.cell('Framework'));
    expect(t.el.querySelector('.flame-detail .nav-sources')).toBeNull();
    expect(t.el.querySelector('.flame-detail-creator')!.textContent!.trim()).toBe('created by the framework');
  });

  it('moves with the arrow keys: down to the widest child, up to the parent, right to the next frame on the row', async () => {
    const t = await render(STACKS);
    await t.click(t.cell('main'));
    await t.key(t.cell('main'), 'ArrowDown');
    expect(t.cell('render').getAttribute('aria-selected')).toBe('true');
    await t.key(t.cell('render'), 'ArrowRight');
    expect(t.cell('show').getAttribute('aria-selected')).toBe('true');
    expect(t.cell('show').getAttribute('tabindex')).toBe('0');
    await t.key(t.cell('show'), 'ArrowUp');
    expect(t.cell('main').getAttribute('aria-selected')).toBe('true');
  });

  it('prevents the default of the keys it uses, and leaves the others alone', async () => {
    const t = await render(STACKS);
    const press = (k: string, init?: KeyboardEventInit) => t.key(t.el.querySelector('[role="treeitem"][tabindex="0"]')!, k, init);
    for (const k of ['ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', ' ', 'Enter']) expect([k, await press(k)]).toEqual([k, true]);
    expect(t.cell('main').getAttribute('aria-selected')).toBe('true');
    expect([await press('Tab'), await press('ArrowDown', { altKey: true }), await press('ArrowDown', { ctrlKey: true })]).toEqual([false, false, false]);
    expect(t.cell('main').getAttribute('aria-selected')).toBe('true');
  });

  it('shows the created count on each kind chip, and kept of created where stacks stopped at the limit', async () => {
    const t = await render([{ kind: 'view', count: 1, stack: STACKS[2].stack }], [], { component: 2, view: 4, binding: 0, subscription: 0 });
    const chips = [...t.el.querySelectorAll('.flame-kinds button')];
    expect(chips.map((b) => b.textContent!.trim())).toEqual(['All 1 of 6', 'Components 0 of 2', 'Views 1 of 4', 'Bindings', 'Subscriptions']);
    expect(chips.map((b) => b.querySelector('.chip-count')?.textContent ?? null)).toEqual(['1 of 6', '0 of 2', '1 of 4', null, null]);
    expect(chips.map((b) => b.classList.contains('chip-empty'))).toEqual([false, false, false, true, true]);
    expect(chips.map((b) => [b.className.includes('text-btn'), b.className.includes('layer-chip')])).toEqual(Array(5).fill([false, true]));
  });

  it('says how many of the kind were created when none was sampled', async () => {
    const t = await render(STACKS, [], { component: 0, view: 4, binding: 5, subscription: 1 });
    await t.click(t.kindButton('Subscriptions'));
    expect(t.cells().length).toBe(0);
    expect(t.el.querySelector('.flame-empty')!.textContent!.trim()).toBe('1 subscription created, no stacks kept: recording hit its limit.');
    await t.click(t.kindButton('Components'));
    expect(t.el.querySelector('.flame-empty')!.textContent!.trim()).toBe('No components created while recording.');
  });
});
