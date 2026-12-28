import { afterEach, beforeEach, describe, it, expect } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { previewValue } from '@/shared/value-preview';
import type { ComputedPropertyInfo, DataFlowChain, DataFlowHop, DataFlowSnapshot, Property } from '@/shared/types';
import { FlowChains } from '@/shared/flow-chains';
import { measureBox } from '@/panel/reactivity-graph/graph-drawing';
import { buildGraph } from '@/panel/reactivity-graph/graph-model';
import { MAX_BOXES, ReactivityGraph, type GraphSource } from '@/panel/reactivity-graph/reactivity-graph';
import { defineElement } from './helpers';
import snapshots from './fixtures/data-flow.json';

const template = `<reactivity-graph if.bind="open" source.bind="source" notice.bind="notice" loading.bind="loading" live.bind="live" property.bind="property" close.bind="close" show-row.bind="showRow" select-component.bind="selectComponent" open-member.bind="openMember" editor-reason.bind="editorReason"></reactivity-graph>`;

const chain = (property: string, rest: Partial<DataFlowChain> = {}): DataFlowChain => ({ property, bindable: false, mode: null, expression: null, from: [], reacts: [], to: [], ...rest });
const part = (expression: string, rest: Partial<DataFlowHop> = {}): DataFlowHop => ({ componentId: null, componentName: 'span', property: 'text', expression, mode: 'toView', listeners: [], ...rest });
const value = (name: string, content: unknown, type: string = typeof content): Property => ({ name, value: content, type }) as Property;

const css = readFileSync(resolve(__dirname, '../src/panel/reactivity-graph/reactivity-graph.css'), 'utf8').replaceAll('\r\n', '\n');
const CANVAS = { left: 0, top: 0, width: 900, height: 600 };
const originals = { getContext: HTMLCanvasElement.prototype.getContext, rect: Element.prototype.getBoundingClientRect };

const sourceOf = (snapshot: DataFlowSnapshot, name: string, properties: Property[] = [], computed: ComputedPropertyInfo[] = []): GraphSource => ({ component: { name, key: name, aliases: [], bindables: [], properties }, rows: new FlowChains(snapshot).rows, computed });
const computedRow = (name: string, rest: Partial<ComputedPropertyInfo> = {}): ComputedPropertyInfo => ({ name, hasGetter: true, hasSetter: false, ...rest });

interface Options {
  name?: string;
  property?: string;
  values?: Property[];
  computed?: ComputedPropertyInfo[];
  loaded?: boolean;
}

async function render(snapshot: DataFlowSnapshot, { name = 'counter', property = '', values = [], computed = [], loaded = true }: Options = {}) {
  const element = await defineElement('reactivity-graph', ReactivityGraph, 'src/panel/reactivity-graph/reactivity-graph.html');
  const calls: string[] = [];
  const app = class {
    open = false;
    source: GraphSource | null = loaded ? sourceOf(snapshot, name, values, computed) : null;
    notice: string | null = null;
    loading = false;
    live = true;
    property = property;
    close = () => {
      calls.push('close');
      this.open = false;
    };
    showRow = (row: string) => calls.push(`row ${row}`);
    selectComponent = (id: string) => calls.push(`component ${id}`);
    answer: string | null = null;
    openMember = async (member: string, place: string) => {
      calls.push(`${place} ${member}`);
      return this.answer;
    };
    editorReason: string | null = null;
  };
  const fixture = createFixture(template, app, [element, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  const { appHost } = fixture;
  fixture.component.open = true;
  await tasksSettled();

  const one = <T extends Element = HTMLElement>(selector: string) => appHost.querySelector<T>(selector)!;
  const boxes = () => [...appHost.querySelectorAll<SVGGElement>('.graph-box')];
  const nameOf = (box: Element) => [box.querySelector('.graph-name')!.textContent!, box.querySelector('.graph-target')?.textContent].filter(Boolean).join(' ');
  const box = (text: string) => boxes().find((item) => nameOf(item) === text)!;
  const on = () => boxes().filter((item) => item.classList.contains('on')).map(nameOf);
  const isOpen = () => !!appHost.querySelector('.graph-details');
  const lit = () => boxes().filter((item) => !item.classList.contains('dim')).map(nameOf);
  const texts = (selector: string) => [...appHost.querySelectorAll(selector)].map((item) => item.textContent!.replace(/\s+/g, ' ').trim());
  const button = (text: string) => [...appHost.querySelectorAll('button')].find((item) => (item.getAttribute('aria-label') ?? item.textContent!.trim()) === text);
  const settle = async <T>(run: () => T) => {
    run();
    await tasksSettled();
  };
  const click = (item: Element) => settle(() => item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  const press = (key: string, init: KeyboardEventInit = {}, target: Element = document.activeElement!) => settle(() => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })));
  const focused = () => (document.activeElement?.matches('.graph-box') ? nameOf(document.activeElement) : document.activeElement?.id || document.activeElement?.getAttribute('class'));
  const camera = () => one('.graph-canvas > g').style.transform.match(/-?[\d.]+/g)!.map(Number);
  return Object.assign(fixture, { calls, one, boxes, box, on, lit, isOpen, texts, button, click, press, focused, camera, nameOf });
}

const v2 = snapshots.v2 as Record<string, unknown> as Record<string, DataFlowSnapshot>;
const order = snapshots.madeUp['order-editor'] as unknown as DataFlowSnapshot;

describe('reactivity-graph', () => {
  let view: Awaited<ReturnType<typeof render>>;

  beforeEach(() => {
    localStorage.clear();
    HTMLCanvasElement.prototype.getContext = (() => ({ font: '', measureText: (text: string) => ({ width: text.length * 6.6 }) })) as never;
    Element.prototype.getBoundingClientRect = () => ({ ...CANVAS }) as DOMRect;
  });
  afterEach(async () => {
    await view?.stop(true);
    HTMLCanvasElement.prototype.getContext = originals.getContext;
    Element.prototype.getBoundingClientRect = originals.rect;
  });

  it('opens the whole component as a modal dialog with the focus on the graph', async () => {
    view = await render(v2.counter);
    const dialog = view.one<HTMLDialogElement>('dialog');
    expect(dialog.open).toBe(true);
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe('Reactivity of counter');
    expect(view.boxes()).toHaveLength(12);
    expect(view.appHost.querySelectorAll('.graph-edge')).toHaveLength(9);
    expect(view.focused()).toBe('graph-canvas');
    expect(view.one('.graph-canvas').getAttribute('aria-label')).toBe('Reactivity graph of counter');
    expect(view.boxes().filter((box) => box.getAttribute('tabindex') === '0')).toHaveLength(1);
    expect(view.isOpen()).toBe(false);
    expect(view.one('.graph-zoom').getAttribute('title')).toContain('Drag to move');
  });

  it('opens on the chain of one property with its box focused, and the details closed', async () => {
    view = await render(v2.counter, { property: 'value' });
    expect(view.focused()).toBe('value');
    expect(view.boxes().map(view.nameOf).sort()).toEqual(['<span class="counter-va… text', '<span class="counter-va… title', 'app.counter', 'counter-badge.count', 'doubled', 'logValue()', 'value', 'valueChanged()'].sort());
    expect(view.one('.graph-canvas').getAttribute('aria-label')).toBe('Chain of value');
    expect(view.one<HTMLSelectElement>('select').value).toBe('value');
    expect([view.box('value').getAttribute('aria-pressed'), view.isOpen()]).toEqual(['true', false]);
    expect(view.lit()).toHaveLength(8);
  });

  it('gives each kind its own class and word, and says kind, name, value and reason in the accessible name', async () => {
    view = await render({ chains: [chain('note', { observe: 'none' }), chain('sum', { getter: true, observe: 'dirty', reads: ['note'] })] }, { values: [value('note', 'hi')] });
    const [note, sum] = [view.box('note'), view.box('sum')];
    expect([note.getAttribute('class'), sum.getAttribute('class')]).toEqual(['graph-box kind-property', 'graph-box kind-getter']);
    expect([note, sum].map((box) => box.querySelector('.graph-kind')!.textContent)).toEqual(['property', 'getter']);
    expect(note.getAttribute('aria-label')).toBe('note, property, value "hi", Not observed: changing note does not update the view., goes to sum');
    expect(sum.querySelector('.graph-reason')!.textContent).toStartWith('Dirty-checked');
    expect(note.querySelector('title')!.textContent).toContain('make it @observable');
  });

  describe('the reason in a box', () => {
    const reasonOf = async (name: string, rest: Partial<DataFlowChain>) => {
      view = await render({ chains: [chain(name, rest)] });
      return [...view.one('.graph-box').querySelectorAll('.graph-reason')].map((line) => line.textContent!);
    };

    it('breaks at a word onto a second line when it does not fit one, and the box grows by that line', async () => {
      const [node] = buildGraph(new FlowChains({ chains: [chain('a')] }).rows, () => '').nodes;
      expect(measureBox({ ...node, reason: 'Not observed.' }).lines.map((line) => line.text)).toEqual(['a', 'Not observed.']);
      expect(await reasonOf('total', { observe: 'none' })).toEqual(['Not observed: changing total does', 'not update the view.']);
      const box = view.one('.graph-box');
      expect([box.querySelector('.graph-shape')!.getAttribute('width'), box.querySelector('.graph-shape')!.getAttribute('height')]).toEqual(['264', '64']);
      expect([...box.querySelectorAll('.graph-reason')].map((line) => line.getAttribute('y'))).toEqual(['36', '52']);
      expect(box.getAttribute('aria-label')).toBe('total, property, Not observed: changing total does not update the view.');
    });

    it('breaks a long name at a capital when the reason needs that to fit', async () => {
      expect(await reasonOf('customerNumber', { observe: 'none' })).toEqual(['Not observed: changing customer', 'Number does not update the view.']);
      await view.stop(true);
      expect(await reasonOf('customer', { observe: 'none' })).toEqual(['Not observed: changing customer', 'does not update the view.']);
    });

    it('cuts only what two lines cannot hold', async () => {
      const lines = await reasonOf('selectedCustomerName', { observe: 'unread' });
      expect(lines).toEqual(["Not read by this component's view:", 'changing selectedCustomerName runs…']);
      expect(view.one('.graph-box title').textContent).toContain('but updates nothing here.');
    });
  });

  it('draws every box as the same rounded box on the grid, with a dot, a word and at most four lines', async () => {
    view = await render(order, { values: [value('discount', 'x'.repeat(200))] });
    const shapes = view.boxes().map((box) => box.querySelector('.graph-shape')!);
    expect(new Set(shapes.map((shape) => `${shape.tagName} ${shape.getAttribute('rx')}`))).toEqual(new Set(['rect 6']));
    for (const shape of shapes) {
      expect([144, 184, 224, 264]).toContain(Number(shape.getAttribute('width')));
      expect([32, 48, 64, 80]).toContain(Number(shape.getAttribute('height')));
    }
    expect(view.boxes().every((box) => box.querySelectorAll('.graph-dot').length === 1 && !!box.querySelector('.graph-kind')!.textContent)).toBe(true);
    const words = (kind: string) => view.one(`.kind-${kind} .graph-kind`).textContent;
    expect(['source', 'property', 'callback', 'page', 'child'].map(words)).toEqual(['source', 'property', 'callback', 'page part', 'child']);
  });

  it('says "controller" in the box of a template controller and "template controller" in its details and name', async () => {
    view = await render({ chains: [chain('open', { to: [part('open', { componentName: 'if', property: '', controller: true, depth: 0 })] })] });
    const box = view.one('.kind-controller');
    expect(box.querySelector('.graph-kind')!.textContent).toBe('controller');
    expect(box.getAttribute('aria-label')).toContain('template controller');
    await view.click(box);
    expect(view.one('.graph-details header').textContent).toContain('template controller');
  });

  it('shows a value in the colour of its property row, also after it changed', async () => {
    view = await render(v2.counter, { values: [value('value', 1), value('label', 'hi')] });
    const tone = (name: string) => view.box(name).querySelector('.graph-value')!.getAttribute('class');
    expect([tone('value'), tone('label')]).toEqual(['graph-value type-number', 'graph-value type-string']);
    Object.assign(view.component.source!.component.properties[0], { value: 'two', type: 'string' });
    await tasksSettled();
    expect(tone('value')).toBe('graph-value type-string');
  });

  it('gives a box one of the four widths and keeps every box in place while a value fits its width', async () => {
    view = await render(v2.counter, { values: [value('value', 1)] });
    const places = () => view.boxes().map((box) => box.getAttribute('transform'));
    const before = places();
    view.component.source!.component.properties[0].value = 100 as never;
    await tasksSettled();
    expect([view.box('value').querySelector('.graph-value')!.textContent, places()]).toEqual(['100', before]);
  });

  it('opens at 100 % with its property in the left third when the chain would not fit readably', async () => {
    const names = ['name', ...Array.from({ length: 12 }, (_, i) => `step${i}`)];
    const long = { chains: names.map((name, i) => chain(name, i ? { getter: true, reads: [names[i - 1]] } : {})) };
    view = await render(long, { property: 'name' });
    expect(view.camera()).toEqual([24, 24, 1]);
    await view.stop(true);
    view = await render(long, { property: 'step6' });
    const [x, , zoom] = view.camera();
    const left = x + Number(view.box('step6').getAttribute('transform')!.match(/[\d.]+/)![0]);
    expect([zoom, left]).toEqual([1, 300]);
    await view.stop(true);
    view = await render(long);
    expect(view.camera()).toEqual([24, 24, 1]);
  });

  it('opens at the zoom that fits when the 11 px text stays above 10 px', async () => {
    const column = { chains: [chain('hub', { to: Array.from({ length: 9 }, (_, i) => part(`hub + ${i}`)) })] };
    view = await render(column);
    const fitted = (600 - 48) / (9 * 48 + 8 * 16);
    expect(view.camera()[2]).toBeCloseTo(fitted);
    expect(11 * view.camera()[2]).toBeGreaterThanOrEqual(10);
    await view.stop(true);
    column.chains[0].to.push(part('hub + 9'));
    view = await render(column);
    expect(view.camera()[2]).toBe(1);
  });

  it('names the mode of an arrow and gives a two-way arrow two heads', async () => {
    view = await render(v2.counter);
    const { id } = [...view.appHost.querySelectorAll<SVGElement>('.graph-word')].find((word) => word.textContent === 'twoWay')!.dataset;
    const arrow = view.one(`.graph-edge[data-id="${id}"]`);
    expect(arrow.querySelector('path')!.getAttribute('marker-start')).toBe('url(#graph-arrow)');
    expect(view.appHost.querySelectorAll('[marker-start]')).toHaveLength(1);
  });

  it('names toView only while the chain is lit, and every other mode always', async () => {
    view = await render(v2.counter);
    const words = [...view.appHost.querySelectorAll('.graph-word')];
    expect(words.filter((word) => word.matches('.graph-default')).every((word) => word.textContent === 'toView')).toBe(true);
    expect(words.filter((word) => !word.matches('.graph-default')).map((word) => word.textContent).sort()).toEqual(['fromView', 'twoWay']);
    expect(css).toMatch(/\.graph-word\.graph-default \{\s*visibility: hidden;\s*\}\s*\.graph-word\.graph-default\.on \{\s*visibility: visible;/);
  });

  it('draws the words over all arrows, on the canvas colour, and lights and dims them with their arrow', async () => {
    view = await render(v2.counter, { property: '' });
    const parts = [...view.one('.graph-edge').parentElement!.children].map((element) => element.getAttribute('class')!.split(' ')[0]);
    expect(parts.lastIndexOf('graph-edge')).toBeLessThan(parts.indexOf('graph-word'));
    expect(css).toMatch(/\.graph-word \{[^}]*paint-order: stroke;\s*stroke: var\(--bg\);/);
    view.box('doubled').focus();
    const state = (element: Element) => [element.classList.contains('on'), element.classList.contains('dim')];
    const words = [...view.appHost.querySelectorAll<SVGElement>('.graph-word')];
    expect(new Set(words.map((word) => String(state(word))))).toEqual(new Set(['true,false', 'false,true']));
    for (const word of words) expect(state(word)).toEqual(state(view.one(`.graph-edge[data-id="${word.dataset.id}"]`)));
  });

  it('hides the value of a secret name in the box, the details and the accessible name', async () => {
    view = await render({ chains: [chain('password', { to: [part('password')] })] }, { property: 'password', values: [value('password', 'hunter2')] });
    await view.press('Enter');
    expect(view.box('password').querySelector('.graph-value')!.textContent).toBe('[hidden]');
    expect(view.texts('.graph-details code')).toEqual(['[hidden]']);
    expect(view.appHost.innerHTML).not.toContain('hunter2');
  });

  const previews: Array<[string, unknown, string, boolean]> = [
    ['an object', { user: 'ann', token: 'hunter2' }, 'object', true],
    ['an object with a spaced key', { user: 'ann', 'access token': 'hunter2' }, 'object', true],
    ['a Map', new Map([['user', 'ann'], ['token', 'hunter2']]), 'map', true],
    ['a Map with a comma in the key', new Map([['token, old', 'hunter2']]), 'map', true],
    ['an object without a secret key', { user: 'ann', note: 'my token' }, 'object', false],
    ['a Map without a secret key', new Map([['user', 'token']]), 'map', false],
    ['an array', ['token'], 'array', false],
  ];
  for (const [title, content, type, hidden] of previews) {
    it(`${hidden ? 'hides' : 'shows'} the preview of ${title}`, async () => {
      const text = previewValue(content);
      view = await render({ chains: [chain('login', { to: [part('login.user')] })] }, { property: 'login', values: [value('login', text, type)] });
      await view.press('Enter');
      expect(view.texts('.graph-details code')).toEqual([hidden ? '[hidden]' : text]);
      expect(view.appHost.innerHTML).not.toContain('hunter2');
    });
  }

  it('cuts a very long value once for the box, the accessible name and the details', async () => {
    view = await render({ chains: [chain('html', { to: [part('html')] })] }, { property: 'html', values: [value('html', 'x'.repeat(500_000))] });
    await view.press('Enter');
    expect(view.one('.graph-details code').textContent).toBe(`"${'x'.repeat(299)}…`);
    expect(view.box('html').getAttribute('aria-label')!.length).toBeLessThan(500);
    expect(view.appHost.innerHTML.length).toBeLessThan(20_000);
  });

  it('shows the getter value the inspector holds, and none for a pending getter', async () => {
    const values = [value('value', 2)];
    view = await render(v2.counter, { property: 'doubled', values, computed: [computedRow('doubled', { value: '4', type: 'number' })] });
    await view.press('Enter');
    expect(view.box('doubled').querySelector('.graph-value')!.textContent).toBe('4');
    expect(view.box('doubled').getAttribute('aria-label')).toContain('value 4');
    expect(view.texts('.graph-details code')).toEqual(['4']);
    await view.stop(true);
    view = await render(v2.counter, { property: 'doubled', values, computed: [computedRow('doubled', { pending: true })] });
    expect(view.box('doubled').querySelector('.graph-value') === null).toBe(true);
    expect(view.calls).toEqual([]);
  });

  it('shows a text getter with one pair of quotes and hides a secret one', async () => {
    const snapshot = { chains: [chain('name'), chain('initials', { getter: true, reads: ['name'] }), chain('apiKey', { getter: true, reads: ['name'] })] };
    view = await render(snapshot, { values: [value('name', 'Ann')], computed: [computedRow('initials', { value: '"A"', type: 'string' }), computedRow('apiKey', { value: '"hunter2"', type: 'string' })] });
    expect(['initials', 'apiKey'].map((name) => view.box(name).querySelector('.graph-value')!.textContent)).toEqual(['"A"', '[hidden]']);
    expect(view.appHost.innerHTML).not.toContain('hunter2');
  });

  it('opens a callback, watcher or getter in Sources and the editor, and says in the details what went wrong', async () => {
    view = await render(v2.counter);
    const opens = () => [...view.appHost.querySelectorAll('.graph-details .nav-action')].map((button) => button.getAttribute('aria-label'));
    for (const [name, member] of [['valueChanged()', 'valueChanged'], ['logValue()', 'logValue'], ['doubled', 'doubled']]) {
      await view.click(view.box(name));
      expect(opens()).toEqual([`Open ${member} in Sources`, `Open ${member} in editor`]);
    }
    await view.click(view.button('Open doubled in Sources')!);
    await view.click(view.button('Open doubled in editor')!);
    expect(view.calls).toEqual(['sources doubled', 'editor doubled']);
    expect(view.appHost.querySelector('.graph-open-error') === null).toBe(true);
    view.component.answer = 'Could not open doubled in Sources: gone';
    await view.click(view.button('Open doubled in Sources')!);
    await tasksSettled();
    expect(view.texts('.graph-open-error')).toEqual(['Could not open doubled in Sources: gone']);
    await view.click(view.box('value'));
    expect([opens(), view.texts('.graph-open-error')]).toEqual([[], []]);
    await view.click(view.box('doubled'));
    expect(view.texts('.graph-open-error')).toEqual([]);
  });

  it('closes before Editor leads to Settings, which would open below it', async () => {
    view = await render(v2.counter, { property: 'doubled' });
    await view.press('Enter');
    view.component.editorReason = 'Set your project folder.';
    await tasksSettled();
    expect(view.button('Open doubled in editor')!.getAttribute('title')).toBe('Set your project folder.');
    await view.click(view.button('Open doubled in editor')!);
    expect(view.calls).toEqual(['close', 'editor doubled']);
  });

  it('says in the choice of a property which ones have a reason', async () => {
    view = await render({ chains: [chain('ok'), chain('price', { observe: 'none' }), chain('sum', { getter: true, observe: 'dirty', reads: [] }), chain('rate', { bindable: true, mode: 'oneTime', observe: 'unread', from: [part('rate', { componentId: 'aui-1', mode: 'oneTime', binding: 'rate.one-time="rate"' })] })] });
    expect(view.texts('option')).toEqual(['Whole component', 'Chain of ok', 'Chain of price (not observed)', 'Chain of sum (dirty-checked)', "Chain of rate (not read by this component's view, one time)"]);
  });

  it('lights up everything a box comes from and leads to; focus also dims the rest, hover never does', async () => {
    view = await render(order);
    const all = view.boxes().length;
    view.box('discount').focus();
    const lit = view.lit();
    for (const name of ['lines', 'subtotal', 'discount', 'total']) expect(lit).toContain(name);
    for (const name of ['taxRate', 'lastSaved']) expect(lit).not.toContain(name);
    expect(view.on()).toEqual(lit);
    view.box('lastSaved').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(view.on()).toContain('lastSaved');
    expect(view.on()).not.toContain('discount');
    expect(view.lit()).toEqual(expect.arrayContaining([...lit, 'lastSaved']));
    view.box('lastSaved').dispatchEvent(new MouseEvent('pointerout', { bubbles: true }));
    expect([view.lit(), view.on()]).toEqual([lit, lit]);
    view.one<HTMLElement>('.graph-view').focus();
    expect([view.lit().length, view.on()]).toEqual([all, []]);
    view.box('lastSaved').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect([view.lit().length, view.on()[0]]).toEqual([all, 'lastSaved']);
  });

  it('describes a clicked box, follows its links and clears on a click beside the boxes', async () => {
    view = await render(v2.counter);
    await view.click(view.box('value'));
    expect(view.box('value').getAttribute('aria-pressed')).toBe('true');
    expect(view.texts('.graph-details h4')).toEqual(['Comes from', 'Goes to']);
    expect(view.texts('.graph-from li')).toEqual(['app.counter twoWay']);
    expect(view.texts('.graph-to li')).toContain('doubled');
    expect(view.texts('.graph-to li')).toContain('app.counter twoWay');
    expect(view.texts('.graph-leads')).toEqual(['Leads to 1 getter, 2 callbacks, 2 page parts, 1 child property, 1 parent property.']);
    await view.click(view.button('doubled')!);
    expect([view.focused(), view.one('h3').textContent]).toEqual(['doubled', 'doubled']);
    expect(view.box('value').getAttribute('aria-pressed')).toBe('false');
    await view.click(view.one('.graph-canvas'));
    expect(view.appHost.querySelector('h3') === null).toBe(true);
  });

  it('shows the details only on demand and leaves zoom and position alone', async () => {
    view = await render(v2.counter);
    const camera = view.camera();
    expect(view.isOpen()).toBe(false);
    await view.click(view.box('value'));
    expect([view.one('h3').textContent, view.camera()]).toEqual(['value', camera]);
    await view.click(view.one('.graph-canvas'));
    expect([view.isOpen(), view.camera()]).toEqual([false, camera]);
    view.box('doubled').focus();
    await view.press('Enter');
    expect(view.one('h3').textContent).toBe('doubled');
    await view.press('Enter');
    expect([view.isOpen(), view.box('doubled').getAttribute('aria-pressed'), view.focused()]).toEqual([false, 'false', 'doubled']);
  });

  it('keeps the chain of the focused box lit while Enter opens and closes the details', async () => {
    view = await render(v2.counter);
    view.box('doubled').focus();
    const chainOfDoubled = view.on();
    expect(chainOfDoubled).toContain('doubled');
    expect(chainOfDoubled.length).toBeLessThan(view.boxes().length);
    for (const open of [true, false]) {
      await view.press('Enter');
      expect([view.isOpen(), view.on(), view.lit()]).toEqual([open, chainOfDoubled, chainOfDoubled]);
    }
    await view.stop(true);
    view = await render(v2.counter, { property: 'value' });
    const all = view.boxes().map(view.nameOf);
    expect([view.focused(), view.on()]).toEqual(['value', all]);
    for (const open of [true, false]) {
      await view.press('Enter');
      expect([view.isOpen(), view.on()]).toEqual([open, all]);
    }
  });

  it('keeps the details closed through a refresh of an opened chain', async () => {
    view = await render(v2.counter, { property: 'value', values: [value('value', 1)] });
    view.component.source!.component.properties[0].value = 7 as never;
    await tasksSettled();
    expect([view.isOpen(), view.box('value').getAttribute('aria-pressed')]).toEqual([false, 'true']);
  });

  it('lists the neighbours with the colour and the word of their kind', async () => {
    view = await render(v2.counter);
    await view.click(view.box('doubled'));
    expect([...view.appHost.querySelectorAll('.graph-details li')].map((row) => row.getAttribute('class'))).toEqual(['kind-bindable', 'kind-page']);
    expect(view.button('value')!.getAttribute('title')).toBe('bindable');
  });

  it('switches between the whole component and one chain, from the list and from the details', async () => {
    view = await render(v2.counter);
    await view.click(view.box('doubled'));
    await view.click(view.button('Show only this chain')!);
    expect([view.focused(), view.one<HTMLSelectElement>('select').value, view.boxes().length]).toEqual(['doubled', 'doubled', 4]);
    expect(view.button('Show only this chain') === undefined).toBe(true);
    const select = view.one<HTMLSelectElement>('select');
    select.value = '';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await tasksSettled();
    expect([view.boxes().length, view.isOpen()]).toEqual([12, false]);
  });

  it('shows the whole component when a link leads out of the chain', async () => {
    view = await render(v2.counter, { property: 'doubled' });
    await view.click(view.box('value'));
    await view.click(view.button('valueChanged()')!);
    expect([view.boxes().length, view.focused(), view.one('h3').textContent]).toEqual([12, 'valueChanged()', 'valueChanged()']);
  });

  it('gives left-out hops no link', async () => {
    view = await render({ chains: [chain('name', { bindable: true, mode: 'toView', from: [part('name', { componentId: 'aui-1', componentName: 'app', property: 'name', binding: 'name.bind="name"' })], more: 4 })] }, { property: 'name' });
    await view.click(view.box('app.name'));
    expect(view.texts('.graph-from li')).toEqual(['and 4 more']);
    expect(view.appHost.querySelectorAll('.graph-from button')).toHaveLength(0);
  });

  it('zooms with keys, buttons and Ctrl and the wheel, pans and fits', async () => {
    view = await render(v2.counter);
    const start = view.camera();
    expect(view.button('100 %') === undefined).toBe(start[2] !== 1);
    await view.press('+');
    expect(view.camera()[2]).toBeCloseTo(start[2] * 1.25);
    await view.press('ArrowRight');
    expect(view.camera()[0]).toBeLessThan(start[0]);
    await view.press('0');
    expect(view.camera()[2]).toBeLessThanOrEqual(1);
    const fitted = view.camera();
    await view.click(view.button('Zoom out')!);
    expect(view.camera()[2]).toBeCloseTo(fitted[2] * 0.8);
    await view.click(view.button('Fit')!);
    expect(view.camera()).toEqual(fitted);
    const wheel = (init: WheelEventInit) => view.one('.graph-canvas').dispatchEvent(Object.assign(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }), { ctrlKey: !!init.ctrlKey, clientX: 0, clientY: 0 }));
    expect(wheel({ deltaY: 40 })).toBe(false);
    expect(view.camera()[1]).toBeCloseTo(fitted[1] - 40);
    wheel({ deltaY: -300, ctrlKey: true });
    expect(view.camera()[2]).toBeCloseTo(Math.min(3, fitted[2] * Math.E));
  });

  it('fits a graph that needs less than the smallest zoom step, and zooming out from there never zooms in', async () => {
    Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width: 120, height: 60 }) as DOMRect;
    view = await render(order);
    await view.press('0');
    const fitted = view.camera()[2];
    expect(fitted).toBeLessThan(0.2);
    await view.press('-');
    expect(view.camera()[2]).toBe(fitted);
  });

  it('keeps the box the arrow keys went to in sight when the size changes', async () => {
    const original = globalThis.ResizeObserver;
    let resized = () => {};
    globalThis.ResizeObserver = class { constructor(run: () => void) { resized = run; } observe() {} disconnect() {} } as never;
    Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width: 300, height: 200 }) as DOMRect;
    try {
      view = await render(order);
      const start = view.camera();
      await view.press('End', {}, view.boxes()[0]);
      const there = view.camera();
      expect(there).not.toEqual(start);
      Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width: 310, height: 200 }) as DOMRect;
      resized();
      expect(view.camera()).toEqual(there);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('brings the clicked box into view when the details take their room, and moves nothing else', async () => {
    const original = globalThis.ResizeObserver;
    let resized = () => {};
    globalThis.ResizeObserver = class { constructor(run: () => void) { resized = run; } observe() {} disconnect() {} } as never;
    const resize = (width: number) => {
      Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width }) as DOMRect;
      resized();
    };
    try {
      view = await render(v2.counter);
      const start = view.camera();
      await view.click(view.boxes()[0]);
      resize(640);
      expect(view.camera()).toEqual(start);
      await view.press('0');
      await view.press('+');
      const last = view.boxes().reduce((a, b) => (Number(b.getAttribute('transform')!.match(/[\d.]+/)![0]) > Number(a.getAttribute('transform')!.match(/[\d.]+/)![0]) ? b : a));
      await view.click(last);
      resize(400);
      const [x, , zoom] = view.camera();
      expect(x + (Number(last.getAttribute('transform')!.match(/[\d.]+/)![0]) + Number(last.querySelector('.graph-shape')!.getAttribute('width'))) * zoom).toBeCloseTo(400 - 24);
      const there = view.camera();
      await view.click(view.one('.graph-canvas'));
      resize(660);
      expect(view.camera()).toEqual(there);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('keeps the chain of the clicked box beside the details when it fits, else the box', async () => {
    const original = globalThis.ResizeObserver;
    let resized = () => {};
    globalThis.ResizeObserver = class { constructor(run: () => void) { resized = run; } observe() {} disconnect() {} } as never;
    const resize = (width: number) => {
      Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width }) as DOMRect;
      resized();
    };
    const number = (text: string | null) => Number(text!.match(/[\d.]+/)![0]);
    /** Left and right edge of these boxes on the canvas */
    const span = (boxes: Element[]) => {
      const [x, , zoom] = view.camera();
      const left = boxes.map((box) => number(box.getAttribute('transform')));
      return [x + Math.min(...left) * zoom, x + Math.max(...boxes.map((box, i) => left[i] + number(box.querySelector('.graph-shape')!.getAttribute('width')))) * zoom];
    };
    const chainBoxes = () => view.boxes().filter((box) => box.classList.contains('on'));
    try {
      view = await render(v2.counter);
      const zoom = view.camera()[2];
      await view.press('ArrowLeft', { shiftKey: true });
      await view.click(view.box('value'));
      const [left, right] = span(chainBoxes());
      const room = Math.ceil(right - left) + 48;
      expect(right).toBeGreaterThan(room - 24);
      resize(room);
      expect(span(chainBoxes())[1]).toBeLessThanOrEqual(room - 24 + 0.01);
      expect(span(chainBoxes())[0]).toBeGreaterThanOrEqual(24 - 0.01);
      expect(view.camera()[2]).toBe(zoom);
      await view.press('ArrowRight', { shiftKey: true });
      const moved = view.camera();
      await view.click(view.box('doubled'));
      expect(view.camera()).not.toEqual(moved);
      expect(span(chainBoxes())[0]).toBeGreaterThanOrEqual(24 - 0.01);
      resize(260);
      const [boxLeft, boxRight] = span([view.box('doubled')]);
      expect([boxLeft >= 24 - 0.01, boxRight <= 260 - 24 + 0.01]).toEqual([true, true]);
      const there = view.camera();
      await view.press('Enter', {}, view.box('doubled'));
      expect(view.isOpen()).toBe(false);
      resize(room);
      expect(view.camera()).toEqual(there);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('fits again when the size changes after Fit', async () => {
    const original = globalThis.ResizeObserver;
    let resized = () => {};
    globalThis.ResizeObserver = class { constructor(run: () => void) { resized = run; } observe() {} disconnect() {} } as never;
    try {
      view = await render(order);
      await view.press('0');
      const [, , fitted] = view.camera();
      expect(fitted).toBeLessThan(1);
      Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width: 450, height: 300 }) as DOMRect;
      resized();
      expect(view.camera()[2]).toBeLessThan(fitted);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('glides to a box and to Fit, but follows the pointer and the zoom at once', async () => {
    view = await render(order);
    const glides = () => view.one('.graph-canvas > g').classList.contains('graph-glide');
    expect(glides()).toBe(false);
    await view.press('End', {}, view.boxes()[0]);
    expect(glides()).toBe(true);
    await view.press('+');
    expect(glides()).toBe(false);
    await view.press('0');
    expect(glides()).toBe(true);
    view.one('.graph-canvas').dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 10 }));
    expect(glides()).toBe(false);
  });

  it('drags with the pointer without selecting the box under it', async () => {
    view = await render(v2.counter);
    const canvas = view.one('.graph-canvas');
    canvas.setPointerCapture = () => {};
    const [x, y] = view.camera();
    const send = (type: string, clientX: number, clientY: number) => canvas.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY, button: 0, buttons: 1 }), { pointerId: 1 }));
    send('pointerdown', 10, 10);
    send('pointermove', 12, 10);
    expect(view.camera().slice(0, 2)).toEqual([x, y]);
    send('pointermove', 40, 30);
    expect(view.camera().slice(0, 2)).toEqual([x + 30, y + 20]);
    await view.click(view.box('value'));
    expect(view.appHost.querySelector('h3') === null).toBe(true);
  });

  it('moves the focus with the arrow keys along the arrows and keeps one tab stop', async () => {
    view = await render(v2.counter, { property: 'value' });
    await view.press('ArrowLeft');
    expect(view.focused()).toBe('app.counter');
    await view.press('ArrowRight');
    expect(view.focused()).toBe('value');
    await view.press('ArrowRight');
    const next = view.focused()!;
    expect(next).not.toBe('value');
    expect(view.boxes().filter((box) => box.getAttribute('tabindex') === '0').map(view.nameOf)).toEqual([next]);
    await view.press('Home');
    await view.press('Enter');
    expect(view.one('h3').textContent).toBe(view.focused()!);
  });

  it('reaches every box with the arrow keys', async () => {
    view = await render(order);
    const reached = new Set<string>();
    const queue = [view.boxes()[0]];
    for (const at of queue) {
      if (reached.has(at.dataset.id!)) continue;
      reached.add(at.dataset.id!);
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
        at.focus();
        at.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        queue.push(document.activeElement as unknown as SVGGElement);
      }
    }
    expect(reached.size).toBe(view.boxes().length);
  });

  it('closes with Escape, Close and the browser, and tells the caller once', async () => {
    for (const leave of [() => view.press('Escape'), () => view.click(view.button('Close')!), async () => (view.one<HTMLDialogElement>('dialog').close(), await tasksSettled())]) {
      view = await render(v2.counter);
      await leave();
      expect(view.calls).toEqual(['close']);
      expect(view.appHost.querySelector('dialog') === null).toBe(true);
      await view.stop(true);
    }
    view = await render(v2.counter);
  });

  it('does not let Escape through to DevTools', async () => {
    view = await render(v2.counter);
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    view.one('.graph-canvas').dispatchEvent(event);
    await tasksSettled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('closes before it shows the row or selects the component', async () => {
    view = await render(v2.counter, { property: 'doubled' });
    await view.press('Enter');
    await view.click(view.button('Show row')!);
    expect(view.calls).toEqual(['close', 'row doubled']);
    await view.stop(true);
    view = await render(v2.counter);
    await view.click(view.box('app.counter'));
    expect(view.button('Show row') === undefined).toBe(true);
    await view.click(view.button('Select in Components')!);
    expect(view.calls).toEqual(['close', 'component aui-1']);
  });

  describe('Find in graph', () => {
    const line = (count: number) => ({ chains: Array.from({ length: count }, (_, i) => chain(`field${i}`)) });
    const cust: DataFlowSnapshot = { chains: [
      ...['custName', 'custMail', 'custCity'].map((name) => chain(name, { to: [part(name)] })),
      chain('total', { getter: true, reads: ['custName'] }),
      ...line(20).chains,
    ] };
    const row = () => view.one('search-row');
    const field = () => view.one<HTMLInputElement>('.search-field');
    const count = () => view.one('.search-count')?.textContent ?? '';
    const type = async (text: string) => {
      field().focus();
      field().value = text;
      field().dispatchEvent(new Event('input', { bubbles: true }));
      await tasksSettled();
    };
    const marked = () => view.boxes().filter((box) => box.classList.contains('match')).map(view.nameOf);
    const pressed = () => view.boxes().filter((box) => box.getAttribute('aria-pressed') === 'true').map(view.nameOf);
    const places = () => view.boxes().map((box) => box.getAttribute('transform'));
    const find = () => view.press('f', { ctrlKey: true });

    it('stands under the bar above 20 boxes; with 20 or fewer Ctrl+F or / opens it and Escape hides it', async () => {
      view = await render(line(21));
      expect(row().hasAttribute('hidden')).toBe(false);
      expect(view.one('.graph-bar').nextElementSibling === row()).toBe(true);
      await view.stop(true);
      view = await render(line(20));
      expect(row().hasAttribute('hidden')).toBe(true);
      for (const [key, init] of [['f', { ctrlKey: true }], ['f', { metaKey: true }], ['/', {}]] as const) {
        await view.press(key, init);
        expect([row().hasAttribute('hidden'), document.activeElement === field(), field().placeholder]).toEqual([false, true, 'Find in graph']);
        await view.press('Escape');
        expect([row().hasAttribute('hidden'), view.focused()]).toEqual([true, 'graph-canvas']);
      }
      expect(view.calls).toEqual([]);
    });

    it('marks every box whose name or binding holds the text and moves nothing', async () => {
      view = await render(cust);
      const [before, camera] = [places(), view.camera()];
      await type('cust');
      expect(marked().sort()).toEqual(['custCity', 'custMail', 'custName']);
      expect(count()).toBe('3 matches');
      expect([places(), view.camera(), pressed(), view.lit().length]).toEqual([before, camera, [], view.boxes().length]);
      await type('zzz');
      expect([marked(), count(), view.one('[aria-label="Next match"]').getAttribute('aria-disabled')]).toEqual([[], 'No matches', 'true']);
    });

    it('never finds a value, hidden or not', async () => {
      view = await render({ chains: [chain('password'), chain('note')] }, { values: [value('password', 'hunter2'), value('note', 'hello')] });
      await find();
      for (const text of ['hunter', 'hello', 'hidden']) {
        await type(text);
        expect([count(), marked()]).toEqual(['No matches', []]);
      }
    });

    it('steps with Enter and Shift+Enter, wraps, keeps focus, zoom and closed details, and says where it is', async () => {
      view = await render(cust);
      await type('cust');
      const order = marked();
      const zoom = view.camera()[2];
      for (const [shiftKey, at] of [[false, 0], [false, 1], [false, 2], [false, 0], [true, 2]] as const) {
        await view.press('Enter', { shiftKey });
        expect([count(), pressed(), view.isOpen(), document.activeElement === field(), view.camera()[2]]).toEqual([`${at + 1} of 3`, [order[at]], false, true, zoom]);
      }
      expect(view.one('.sr-only[role="status"]').textContent).toBe(`Match 3 of 3: ${order[2]}`);
      await type('custN');
      expect(count()).toBe('1 match');
    });

    it('brings the match into view', async () => {
      Element.prototype.getBoundingClientRect = () => ({ ...CANVAS, width: 300, height: 200 }) as DOMRect;
      view = await render(cust);
      await type('field19');
      await view.press('Enter');
      const [x, y, zoom] = view.camera();
      const [left, top] = view.box('field19').getAttribute('transform')!.match(/[\d.]+/g)!.map(Number);
      expect([x + left * zoom >= 24, x + left * zoom < 300, y + top * zoom >= 24, y + top * zoom < 200]).toEqual([true, true, true, true]);
    });

    it('lights the chain of the match and never dims another one', async () => {
      view = await render(cust);
      await type('cust');
      await view.press('Enter');
      const lit = view.lit();
      for (const name of ['custName', 'total', 'custMail', 'custCity']) expect(lit).toContain(name);
      expect(lit).not.toContain('field0');
      expect(view.on()).not.toContain('custMail');
    });

    it('open details follow a step', async () => {
      view = await render(cust);
      await view.click(view.box('total'));
      await type('custMail');
      await view.press('Enter');
      expect([view.one('h3').textContent, document.activeElement === field()]).toEqual(['custMail', true]);
    });

    it('Down goes to the current match, else to the first', async () => {
      view = await render(cust);
      await type('cust');
      const order = marked();
      await view.press('ArrowDown');
      expect(view.focused()).toBe(order[0]);
      field().focus();
      await view.press('Enter');
      await view.press('Enter');
      await view.press('ArrowDown');
      expect([view.focused(), count()]).toEqual([order[1], '2 of 3']);
    });

    it('Escape clears the text, goes back to the graph and then closes it, also from a button of the row', async () => {
      view = await render(cust);
      await type('cust');
      await view.press('Escape');
      expect([field().value, marked(), document.activeElement === field(), view.calls]).toEqual(['', [], true, []]);
      await view.press('Escape');
      expect([view.focused(), row().hasAttribute('hidden'), view.calls]).toEqual(['graph-canvas', false, []]);
      await type('cust');
      const next = view.one<HTMLButtonElement>('[aria-label="Next match"]');
      next.focus();
      await view.press('Escape');
      expect([field().value, document.activeElement === field(), view.calls]).toEqual(['', true, []]);
      await view.press('Escape');
      await view.press('Escape');
      expect(view.calls).toEqual(['close']);
    });

    it('searches only the drawn chain, and never "and n more"', async () => {
      view = await render({ chains: [chain('name', { bindable: true, mode: 'toView', from: [part('name', { componentId: 'aui-1', componentName: 'app', property: 'name', binding: 'name.bind="name"' })], more: 4 }), chain('surname')] }, { property: 'name' });
      await find();
      await type('name');
      expect(marked().sort()).toEqual(['app.name', 'name']);
      await type('more');
      expect(count()).toBe('No matches');
      await type('name');
      const select = view.one<HTMLSelectElement>('select');
      select.value = '';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await tasksSettled();
      expect([marked().sort(), count()]).toEqual([['app.name', 'name', 'surname'], '3 matches']);
    });

    it('stays through a refresh, and counts anew when the current match is gone', async () => {
      view = await render(cust, { values: [value('custMail', 'a')] });
      await type('cust');
      const order = marked();
      await view.press('Enter');
      await view.press('Enter');
      view.component.source = sourceOf(cust, 'counter', [value('custMail', 'a text that needs a wider box')]);
      await tasksSettled();
      expect([marked().sort(), count(), pressed(), field().value]).toEqual([[...order].sort(), '2 of 3', [order[1]], 'cust']);
      const camera = view.camera();
      view.component.source = sourceOf({ chains: cust.chains.filter((item) => item.property !== order[1]) }, 'counter', []);
      await tasksSettled();
      expect([marked(), count(), pressed(), view.camera()]).toEqual([order.filter((name) => name !== order[1]), '2 matches', [], camera]);
    });

    it('keeps the row while it has the focus and the boxes get fewer', async () => {
      view = await render(line(21));
      field().focus();
      view.component.source = sourceOf(line(5), 'counter');
      await tasksSettled();
      expect([row().hasAttribute('hidden'), document.activeElement === field()]).toEqual([false, true]);
    });

    describe('above the limit', () => {
      const parts = (property: string, count: number) => chain(property, { to: Array.from({ length: count }, (_, i) => part(`${property} + ${i}`)) });
      const bindings = () => view.boxes().filter((box) => box.classList.contains('match')).map((box) => box.querySelector('.graph-quiet')?.textContent ?? '');

      it('opens a chain that holds the match, also one the chain had cut away', async () => {
        view = await render({ chains: [parts('hub', 397), parts('name', 1)] });
        expect([view.boxes().length, row().hasAttribute('hidden')]).toEqual([0, false]);
        await type('hub + 396');
        expect(count()).toBe('1 match');
        await view.press('Enter');
        expect([view.one<HTMLSelectElement>('select').value, view.boxes().length <= 300, count(), document.activeElement === field()]).toEqual(['hub', true, '1 of 1', true]);
        expect(bindings()).toEqual(['text hub + 396']);
        expect(pressed()).toHaveLength(1);
        view.component.source = sourceOf({ chains: [parts('hub', 398), parts('name', 1)] }, 'counter');
        await tasksSettled();
        expect([bindings(), count(), pressed().length]).toEqual([['text hub + 396'], '1 of 1', 1]);
      });

      it('goes on through all matches from chain to chain, until the user picks a chain', async () => {
        view = await render({ chains: [parts('hub', 397), parts('custName', 2), chain('custMail')] });
        await type('cust');
        const total = Number(count().split(' ')[0]);
        expect(total).toBe(4);
        const scopes: string[] = [];
        for (let i = 0; i < total; i++) {
          await view.press('Enter');
          expect([count(), pressed().length]).toEqual([`${i + 1} of ${total}`, 1]);
          scopes.push(view.one<HTMLSelectElement>('select').value);
        }
        expect(new Set(scopes)).toEqual(new Set(['custName', 'custMail']));
        const select = view.one<HTMLSelectElement>('select');
        select.value = 'custName';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await tasksSettled();
        expect(count()).toBe('3 matches');
      });
    });
  });

  describe('while it stays open', () => {
    const copy = (snapshot: DataFlowSnapshot): DataFlowSnapshot => JSON.parse(JSON.stringify(snapshot));
    const counter = (content: unknown = 1) => sourceOf(copy(v2.counter), 'counter', [value('value', content)]);
    const elements = () => new Map(view.boxes().map((box) => [box.dataset.id!, box]));
    const sameNodes = (before: Map<string, Element>) => [...elements()].filter(([id, box]) => before.get(id) === box).length;
    const update = async (change: (app: typeof view.component) => void) => {
      change(view.component);
      await tasksSettled();
    };
    const arrow = () => view.one('.graph-edge path');

    it('changes only the text when a snapshot has the same structure', async () => {
      view = await render(v2.counter, { values: [value('value', 1)] });
      view.box('value').focus();
      await view.press('+');
      const [before, camera, path] = [elements(), view.camera(), arrow()];
      await update((app) => (app.source = counter(2)));
      expect(sameNodes(before)).toBe(12);
      expect(arrow() === path).toBe(true);
      expect(view.box('value').querySelector('.graph-value')!.textContent).toBe('2');
      expect(view.box('value').getAttribute('aria-label')).toContain('value 2');
      expect(view.box('value').querySelector('title')!.textContent).toContain('\n2');
      expect([view.focused(), view.camera()]).toEqual(['value', camera]);
    });

    it('shows a pushed value without a new snapshot, in the box and in the details', async () => {
      view = await render(v2.counter, { property: 'value', values: [value('value', 1)] });
      await view.press('Enter');
      const before = elements();
      await update((app) => (app.source!.component.properties[0].value = 7 as never));
      expect(view.box('value').querySelector('.graph-value')!.textContent).toBe('7');
      expect(view.texts('.graph-details code')).toEqual(['7']);
      expect(sameNodes(before)).toBe(before.size);
    });

    it('empties the box of a getter whose value is no longer known without moving anything, and fills it again', async () => {
      const counted = (content: number, computed: ComputedPropertyInfo[]) => sourceOf(copy(v2.counter), 'counter', [value('value', content)], computed);
      const four = [computedRow('doubled', { value: '4', type: 'number' })];
      view = await render(v2.counter, { values: [value('value', 2)], computed: four });
      const [before, path] = [elements(), arrow()];
      const shown = () => view.box('doubled').querySelector('.graph-value')!.textContent;
      await update((app) => (app.source = counted(3, [])));
      expect([shown(), view.box('doubled').getAttribute('aria-label')!.includes('value 4'), sameNodes(before), arrow() === path]).toEqual(['', false, 12, true]);
      await update((app) => (app.source = counted(2, four)));
      expect([shown(), arrow() === path]).toEqual(['4', true]);
    });

    it('widens a box for a longer value and keeps elements, focus, selection, highlight and position', async () => {
      view = await render(v2.counter, { values: [value('value', 1)] });
      await view.click(view.box('doubled'));
      await view.press('+');
      const [before, camera, lit] = [elements(), view.camera(), view.lit()];
      const width = () => Number(view.box('value').querySelector('.graph-ring')!.getAttribute('width'));
      const narrow = width();
      await update((app) => (app.source = counter('a text that needs a wider box')));
      expect(width()).toBeGreaterThan(narrow);
      expect(view.box('value').querySelector('.graph-value')!.textContent).toBe('"a text that needs a wider box"');
      expect(sameNodes(before)).toBe(12);
      expect([view.focused(), view.camera(), view.lit(), view.one('h3').textContent]).toEqual(['doubled', camera, lit, 'doubled']);
      expect(view.box('doubled').getAttribute('aria-pressed')).toBe('true');
    });

    it('keeps the boxes that stay when the structure changes, and the focus on them', async () => {
      view = await render(v2.counter);
      view.box('value').focus();
      const [before, camera] = [elements(), view.camera()];
      const next = copy(v2.counter);
      next.chains.unshift(chain('extra', { to: [part('extra')] }));
      await update((app) => (app.source = sourceOf(next, 'counter')));
      expect(view.boxes()).toHaveLength(14);
      expect(sameNodes(before)).toBe(12);
      expect([view.focused(), view.camera()]).toEqual(['value', camera]);
      expect([...view.one('select').querySelectorAll('option')].map((option) => option.textContent)).toContain('Chain of extra');
      expect(view.boxes().filter((box) => box.getAttribute('tabindex') === '0')).toHaveLength(1);
    });

    it('moves the focus to the nearest box when the focused one is gone', async () => {
      view = await render(v2.counter);
      await view.click(view.box('doubled'));
      const next = copy(v2.counter);
      next.chains = next.chains.filter((item) => item.property !== 'doubled');
      next.chains[0].reacts = next.chains[0].reacts.filter((item) => item.member !== 'doubled');
      await update((app) => (app.source = sourceOf(next, 'counter')));
      expect(document.activeElement!.matches('.graph-box')).toBe(true);
      expect(view.appHost.querySelector('h3') === null).toBe(true);
    });

    it('falls back to the whole component when the shown property is gone', async () => {
      view = await render(v2.counter, { property: 'doubled' });
      const next = copy(v2.counter);
      next.chains = next.chains.filter((item) => item.property !== 'doubled');
      await update((app) => (app.source = sourceOf(next, 'counter')));
      expect(view.one<HTMLSelectElement>('select').value).toBe('');
      expect(view.one('.graph-canvas').getAttribute('aria-label')).toBe('Reactivity graph of counter');
    });

    it('keeps the last graph until the next component has loaded, then shows that one whole', async () => {
      view = await render(v2.counter, { property: 'value' });
      await update((app) => (app.source = null));
      expect(view.boxes()).toHaveLength(8);
      await update((app) => (app.source = sourceOf(v2['user-card'], 'user-card')));
      expect(view.one('h2').textContent).toBe('Reactivity of user-card');
      expect(view.one<HTMLSelectElement>('select').value).toBe('');
      expect(view.boxes()).toHaveLength(13);
      expect(view.focused()).toBe('graph-canvas');
    });

    it('says "This component is no longer on the page." and keeps the boxes', async () => {
      view = await render(v2.counter);
      expect(view.one('.graph-notice').textContent).toBe('');
      await update((app) => (app.notice = 'This component is no longer on the page.'));
      expect([view.one('[role="status"]').textContent, view.boxes().length]).toEqual(['This component is no longer on the page.', 12]);
    });

    it('dims the last graph with the busy bar during a reload and offers no way into the old component', async () => {
      view = await render(v2.counter, { property: 'value' });
      expect(view.appHost.querySelectorAll('.loading-bar, .graph-old')).toHaveLength(0);
      await view.press('Enter');
      expect(view.button('Show row') === undefined).toBe(false);
      await update((app) => Object.assign(app, { source: null, loading: true, live: false, notice: 'Finding counter on the reloaded page…' }));
      expect(view.appHost.querySelectorAll('.loading-bar')).toHaveLength(1);
      expect(view.one('.graph-main').classList.contains('graph-old')).toBe(true);
      expect(view.button('Show row') === undefined).toBe(true);
      await update((app) => Object.assign(app, { source: counter(3), loading: false, live: true, notice: null }));
      expect([view.one<HTMLSelectElement>('select').value, view.box('value').querySelector('.graph-value')!.textContent]).toEqual(['value', '3']);
      expect(view.appHost.querySelectorAll('.loading-bar, .graph-old')).toHaveLength(0);
    });

    it('opens before the data is there and starts on the property once it is', async () => {
      view = await render(v2.counter, { property: 'value', loaded: false });
      expect([view.one('h2').textContent, view.boxes().length, view.appHost.querySelectorAll('.loading-bar').length]).toEqual(['Reactivity', 0, 1]);
      await update((app) => (app.source = counter()));
      expect([view.focused(), view.isOpen()]).toEqual(['value', false]);
    });
  });

  it('says when a component has nothing to draw', async () => {
    view = await render({ chains: [] });
    expect(view.texts('.graph-message')).toEqual(['This component has no bound or observed properties.']);
    expect(view.appHost.querySelector('.graph-details p') === null).toBe(true);
  });

  describe('a component above the limit', () => {
    const wide = (count: number): DataFlowSnapshot => ({ chains: [chain('hub', { to: Array.from({ length: count - 3 }, (_, i) => part(`hub + ${i}`)) }), chain('name', { to: [part('name')] })] });

    it('draws 300 boxes and no whole graph of 301, and offers the properties', async () => {
      view = await render(wide(MAX_BOXES));
      expect(view.boxes()).toHaveLength(300);
      await view.stop(true);
      view = await render(wide(MAX_BOXES + 1));
      expect(view.boxes()).toHaveLength(0);
      expect(view.texts('.graph-message')).toEqual(['This component has 301 boxes. Pick a property to see its chain.']);
      const select = view.one<HTMLSelectElement>('select');
      expect(document.activeElement === select).toBe(true);
      select.value = 'name';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await tasksSettled();
      expect([view.boxes().length, view.appHost.querySelector('.graph-message') === null]).toEqual([2, true]);
    });

    it('cuts a chain that is too long itself', async () => {
      view = await render(wide(400), { property: 'hub' });
      expect(view.boxes().length).toBeLessThanOrEqual(300);
      expect(view.boxes().map(view.nameOf)).toContain('and 100 more');
      const count = view.boxes().length;
      const more = view.box('and 100 more');
      const arrow = view.one('.graph-edge[data-id$=">more:cut:to"]');
      const point = (box: Element) => box.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
      point(more);
      expect([view.on().sort(), arrow.classList.contains('on')]).toEqual([['and 100 more', 'hub'], true]);
      point(view.box('hub'));
      expect([view.on().length, arrow.classList.contains('on')]).toEqual([count, true]);
      point(more);
      await view.click(more);
      expect([view.focused(), view.lit().sort()]).toEqual(['and 100 more', ['and 100 more', 'hub']]);
      await view.press('ArrowLeft');
      expect([view.focused(), arrow.classList.contains('on')]).toEqual(['hub', true]);
    });
  });

  it('draws the Aurelia 1 snapshot the same way', async () => {
    view = await render((snapshots.v1 as unknown as Record<string, DataFlowSnapshot>).counter, { property: 'value' });
    expect(view.focused()).toBe('value');
    expect(view.boxes().map(view.nameOf)).toContain('app.counter');
  });
});

describe('reactivity-graph styles', () => {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [selector.trim(), body] as const);

  it('animates only without reduced motion and has colours for forced colours', () => {
    const [before, motion] = css.split('@media (prefers-reduced-motion: no-preference)');
    expect([before.includes('transition'), motion.split('transition').length]).toEqual([false, 4]);
    expect(motion).toMatch(/^ \{\s*\.graph-box,\s*\.graph-edge \{ transition: opacity 120ms; \}\s*\.graph-word \{ transition: fill 120ms; \}\s*\.graph-glide \{ transition: transform 160ms ease-out; \}\s*\}/);
    expect(css).toMatch(/forced-colors: active\) \{[\s\S]*--text: CanvasText/);
  });

  it('uses magenta only for the selection, the focus and the lit chain', () => {
    const magenta = rules.filter(([, body]) => /var\(--(accent|wf-component)/.test(body)).map(([selector]) => selector);
    expect(magenta).toEqual(['.graph-canvas:focus-visible', '.graph-box[aria-pressed="true"] .graph-shape', '.graph-box:focus-visible .graph-ring', '.graph-edge.on path']);
  });

  it('marks a match in a colour of its own, with plain texts, also in forced colours', () => {
    expect(css).toMatch(/\.graph-box\.match \.graph-shape \{\s*fill: var\(--graph-match\);/);
    expect(css).toMatch(/\.graph-box\.match text \{\s*color: var\(--text\);/);
    expect(css).toMatch(/forced-colors: active\) \{[\s\S]*\.graph-box\.match \{[^}]*--graph-match: Mark;[^}]*--text: MarkText;/);
  });

  it('colours the kinds by four roles, and has no shadow, gradient or glow', () => {
    const roles = rules.filter(([, body]) => /^\s*--kind: var/.test(body)).map(([selector, body]) => [selector.replace(/\s+/g, ' '), body.match(/var\((--[\w-]+)\)/)![1]]);
    expect(roles).toEqual([
      ['.kind-source', '--wf-request'],
      ['.kind-bindable, .kind-property, .kind-more', '--text-muted'],
      ['.kind-getter, .kind-callback, .kind-watcher', '--wf-template'],
      ['.kind-page, .kind-controller, .kind-child', '--wf-navigation'],
    ]);
    expect(css).not.toMatch(/box-shadow|drop-shadow|gradient|blur/);
  });

  it('belongs to the panel only', () => {
    for (const entry of ['sidebar', 'sources']) expect(readFileSync(resolve(__dirname, `../src/${entry}/main.ts`), 'utf8')).not.toContain('reactivity-graph');
  });
});
