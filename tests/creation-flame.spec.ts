import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { CreationFlame, layoutFlame, mergeCreations, MAX_FLAME_CELLS } from '@/panel/tabs/creation-flame';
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

async function render(stacks: CreationStack[], unavailable: string[] = [], totals: Record<string, number> | null = null) {
  const open = mock((_site: unknown) => {});
  const openInEditor = mock((_site: unknown) => {});
  const fixture = createFixture(
    '<creation-flame component.ref="flame" stacks.bind="stacks" unavailable.bind="unavailable" totals.bind="totals" open.bind="open" open-in-editor.bind="openInEditor"></creation-flame>',
    class { flame!: CreationFlame; stacks = stacks; unavailable = unavailable; totals = totals; open = open; openInEditor = openInEditor; },
    [FlameElement, Registration.instance(IPlatform, PLATFORM)],
  );
  await fixture.startPromise;
  await tasksSettled();
  const el = fixture.appHost;
  const cells = () => [...el.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const cell = (name: string) => cells().find((c) => c.dataset.name === name)!;
  const click = async (target: Element) => {
    (target as HTMLElement).click();
    await tasksSettled();
  };
  const key = async (target: Element, k: string) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    await tasksSettled();
  };
  const kindButton = (label: string) => [...el.querySelectorAll<HTMLButtonElement>('.flame-kinds button')].find((b) => b.textContent!.replace('✓', '').trim().split(' ')[0] === label)!;
  return { fixture, el, cells, cell, click, key, kindButton, open, openInEditor };
}

describe('creation-flame', () => {
  it('filters by kind so the top row is as wide as the sampled views', async () => {
    const t = await render(STACKS);
    expect(t.kindButton('All').getAttribute('aria-pressed')).toBe('true');
    await t.click(t.kindButton('Views'));
    expect(t.kindButton('Views').getAttribute('aria-pressed')).toBe('true');
    expect(t.cells().map((c) => c.dataset.name)).toEqual(['main', 'show']);
    expect(t.cell('main').style.width).toBe('100%');
    expect(t.cell('main').getAttribute('title')).toBe('main · main.ts:1 · 4 sampled (100%)');
  });

  it('greys a kind whose creation point was not found', async () => {
    const t = await render(STACKS, ['subscription']);
    const button = t.kindButton('Subscriptions');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('title')).toBe('Not found in this app');
  });

  it('shows framework frames dimmed once Hide framework frames is off', async () => {
    const t = await render(STACKS);
    expect(t.cells().some((c) => c.dataset.name === '$view')).toBe(false);
    const box = t.el.querySelector<HTMLInputElement>('.flame-hide-framework input')!;
    expect(box.checked).toBe(true);
    box.click();
    await tasksSettled();
    expect(t.cell('$view').classList.contains('flame-framework')).toBe(true);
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

  it('shows sampled of created on each kind chip', async () => {
    const t = await render([{ kind: 'view', count: 1, stack: STACKS[2].stack }], [], { component: 2, view: 4, binding: 0, subscription: 0 });
    const chips = [...t.el.querySelectorAll('.flame-kinds button')].map((b) => b.textContent!.replace('✓', '').trim());
    expect(chips).toEqual(['All 1 of 6', 'Components 0 of 2', 'Views 1 of 4', 'Bindings 0 of 0', 'Subscriptions 0 of 0']);
  });

  it('says how many of the kind were created when none was sampled', async () => {
    const t = await render(STACKS, [], { component: 0, view: 4, binding: 5, subscription: 1 });
    await t.click(t.kindButton('Subscriptions'));
    expect(t.cells().length).toBe(0);
    expect(t.el.querySelector('.flame-empty')!.textContent!.trim()).toBe('1 subscription created, none sampled (1 in 10). Record longer, or pick another kind.');
    await t.click(t.kindButton('Components'));
    expect(t.el.querySelector('.flame-empty')!.textContent!.trim()).toBe('No components created while recording.');
  });
});
