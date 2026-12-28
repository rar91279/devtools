import { describe, it, expect, beforeEach, afterEach, spyOn } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { ColumnHandle } from '@/panel/column-handle';
import { ColumnMenu } from '@/panel/column-menu';
import { TableColumns } from '@/panel/table-columns';
import { defineElement } from './helpers';

const specs = [
  { id: 'type', label: 'Type' },
  { id: 'title', label: 'Event' },
  { id: 'duration', label: 'Duration' },
];

const template = `<div class="row \${columns.hiddenClass}" style.bind="columns.style" contextmenu.trigger="menu.openAt($event)">
  <span class="cell type">Type<column-handle columns.bind="columns" column="type"></column-handle></span>
  <span class="cell title">Event</span>
  <span class="cell duration"><column-handle columns.bind="columns" column="duration" edge="start"></column-handle>Duration</span>
  <column-menu columns.bind="columns" component.ref="menu"></column-menu>
</div>`;

async function render() {
  const handle = await defineElement('column-handle', ColumnHandle, 'src/panel/column-handle.html');
  const menu = await defineElement('column-menu', ColumnMenu, 'src/panel/column-menu.html');
  const app = class {
    columns = new TableColumns('timeline', 'title', specs);
    menu: ColumnMenu | null = null;
  };
  const fixture = createFixture(template, app, [handle, menu, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  await tasksSettled();
  return fixture;
}

const handleOf = (host: Element, column: string) => host.querySelector(`.cell.${column} [role="separator"]`)!;
const key = (target: Element, k: string, shiftKey = false) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true }));
const pointer = (target: Element, type: string, clientX: number) =>
  target.dispatchEvent(Object.assign(new MouseEvent(type, { clientX, bubbles: true, cancelable: true }), { pointerId: 1 }));

const css = (file: string) => readFileSync(resolvePath(__dirname, '../src/panel', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const bodyOf = (file: string, selector: string) => {
  const rule = [...css(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].split(',').some((part) => part.trim() === selector) && /(^|;|\s)(gap|--col-gap):/.test(m[2]));
  return rule?.[2] ?? '';
};

describe('column spacing', () => {
  it('comes from one gap of 12 px that every list with column handles uses for its header and its rows', () => {
    expect(bodyOf('column-handle.css', ':root')).toContain('--col-gap: var(--space-4);');
    for (const [file, selector] of [
      ['tabs/resources-tab.css', '.resources-columns'],
      ['tabs/store-tab.css', '.store-row'],
      ['tabs/store-tab.css', '.store-columns'],
      ['tabs/timeline-tab.css', '.timeline-header'],
      ['tabs/timeline-tab.css', '.timeline-row'],
      ['tabs/profiler-tab.css', '.ranked-row'],
    ]) {
      const body = bodyOf(file, selector);
      expect([selector, body.includes('gap: var(--col-gap);'), body.includes('--col-gap:')]).toEqual([selector, true, false]);
    }
  });

  it('keeps a readable service name in a narrow list without widening its row by a long name', () => {
    expect(css('tabs/services-tab.css')).toMatch(/\.services-row > \.services-name \{\s*flex: 1 1 0;\s*min-width: min\(40%, 96px\);/);
  });

  it('pads the cells of a table on both sides of the divider', () => {
    expect(css('../sidebar/styles/lists.css')).toMatch(/\.list-table th,\s*\.list-table td \{\s*padding: 0 var\(--space-3\);/);
  });
});

describe('store log in a low pane', () => {
  it('keeps its only row, such as the initial state, and two rows of a longer log', () => {
    const store = css('tabs/store-tab.css');
    expect(store).toMatch(/\.store-log:has\(\.store-row\) \{\s*min-height: var\(--row\);/);
    expect(store).toMatch(/\.store-log:has\(\.store-row ~ \.store-row\) \{\s*min-height: calc\(2 \* var\(--row\)\);/);
  });
});

describe('column divider', () => {
  it('is one line between two columns of a table: the handle of the next column draws it, if it has one', () => {
    expect(css('column-handle.css')).toMatch(/th:has\(\+ th > column-handle\) > column-handle > \.column-handle\.end:not\(:hover, :focus-visible\)::after \{\s*background: none;/);
  });
});

describe('column-menu', () => {
  it('opens with ArrowDown on Columns, on its first entry', async () => {
    const { appHost, stop } = await render();
    key(appHost.querySelector('[aria-label="Columns"]')!, 'ArrowDown');
    await tasksSettled();
    expect(document.activeElement?.textContent).toBe('Type');
    await stop(true);
  });
});

describe('column-handle', () => {
  let rect: ReturnType<typeof spyOn>;
  beforeEach(() => {
    localStorage.clear();
    rect = spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const width = this.classList.contains('row') ? 600 : this.classList.contains('type') ? 72 : this.classList.contains('duration') ? 64 : 0;
      return { width, height: 20, left: 0, top: 0, right: width, bottom: 20, x: 0, y: 0, toJSON() {} } as DOMRect;
    });
  });
  afterEach(() => rect.mockRestore());

  it('is a labelled vertical separator with its width', async () => {
    const { appHost, stop } = await render();
    const handle = handleOf(appHost, 'type');
    expect(handle.getAttribute('tabindex')).toBe('0');
    expect(handle.getAttribute('aria-orientation')).toBe('vertical');
    expect(handle.getAttribute('aria-label')).toBe('Type column width');
    expect(handle.getAttribute('aria-valuenow')).toBe('72');
    expect(handle.getAttribute('aria-valuemin')).toBe('32');
    expect(handle.getAttribute('aria-valuemax')).toBe('520');
    await stop(true);
  });

  it('steps 8 px per arrow, 32 px with Shift, Enter resets and Home goes to the smallest width', async () => {
    const { appHost, stop } = await render();
    const handle = handleOf(appHost, 'type');
    const row = appHost.querySelector<HTMLElement>('.row')!;
    key(handle, 'ArrowRight');
    key(handle, 'ArrowRight');
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('88');
    expect(row.style.getPropertyValue('--col-type')).toBe('88px');
    key(handle, 'ArrowLeft', true);
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('56');
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.timeline')!).w).toEqual({ type: 56 });
    key(handle, 'Enter');
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('72');
    expect(row.style.getPropertyValue('--col-type')).toBe('');
    key(handle, 'Home');
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe(handle.getAttribute('aria-valuemin'));
    expect(row.style.getPropertyValue('--col-type')).toBe('32px');
    await stop(true);
  });

  it('drags the width, clamped to min and max, and saves on release', async () => {
    const { appHost, stop } = await render();
    const handle = handleOf(appHost, 'type');
    const rendered = appHost.querySelectorAll('.cell').length;
    pointer(handle, 'pointerdown', 100);
    pointer(handle, 'pointermove', 140);
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('112');
    expect(localStorage.getItem('au-devtools.columns.timeline')).toBeNull();
    pointer(handle, 'pointermove', -500);
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('32');
    pointer(handle, 'pointermove', 5000);
    pointer(handle, 'pointerup', 5000);
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('520');
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.timeline')!).w).toEqual({ type: 520 });
    expect(appHost.querySelectorAll('.cell').length).toBe(rendered);
    await stop(true);
  });

  it('grows a column after the main one when its start edge moves left', async () => {
    const { appHost, stop } = await render();
    const handle = handleOf(appHost, 'duration');
    pointer(handle, 'pointerdown', 300);
    pointer(handle, 'pointermove', 260);
    pointer(handle, 'pointerup', 260);
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('104');
    key(handle, 'ArrowRight');
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('96');
    await stop(true);
  });

  it('resets on double click', async () => {
    const { appHost, stop } = await render();
    const handle = handleOf(appHost, 'type');
    key(handle, 'ArrowRight');
    handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();
    expect(handle.getAttribute('aria-valuenow')).toBe('72');
    await stop(true);
  });
});

describe('column-menu', () => {
  beforeEach(() => localStorage.clear());

  const items = (host: Element) => [...host.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')];

  it('lists a checkbox per column with the main one checked and disabled, and Reset columns', async () => {
    const { appHost, stop } = await render();
    const button = appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!;
    expect(button.getAttribute('aria-label')).toBe('Columns');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    await tasksSettled();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(items(appHost).map((item) => [item.textContent!.trim(), item.getAttribute('role'), item.getAttribute('aria-checked'), item.getAttribute('aria-disabled')])).toEqual([
      ['Type', 'menuitemcheckbox', 'true', 'false'],
      ['Event', 'menuitemcheckbox', 'true', 'true'],
      ['Duration', 'menuitemcheckbox', 'true', 'false'],
      ['Reset columns', 'menuitem', null, null],
    ]);
    expect(document.activeElement?.textContent?.trim()).toBe('Type');
    await stop(true);
  });

  it('hides and shows a column without re-rendering rows', async () => {
    const { appHost, stop } = await render();
    const row = appHost.querySelector('.row')!;
    const cell = appHost.querySelector('.cell.duration')!;
    appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!.click();
    await tasksSettled();
    items(appHost)[2].click();
    await tasksSettled();
    expect(row.classList.contains('col-hidden-duration')).toBe(true);
    expect(appHost.querySelector('.cell.duration') === cell).toBe(true);
    appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!.click();
    await tasksSettled();
    expect(items(appHost)[2].getAttribute('aria-checked')).toBe('false');
    items(appHost)[2].click();
    await tasksSettled();
    expect(row.classList.contains('col-hidden-duration')).toBe(false);
    await stop(true);
  });

  it('never hides the main column', async () => {
    const { appHost, stop } = await render();
    appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!.click();
    await tasksSettled();
    items(appHost)[1].click();
    await tasksSettled();
    expect(appHost.querySelector('.row')!.classList.contains('col-hidden-title')).toBe(false);
    await stop(true);
  });

  it('Reset columns restores widths and hidden columns', async () => {
    const { appHost, component, stop } = await render();
    component.columns.resize('type', 140, true);
    component.columns.toggle('duration');
    await tasksSettled();
    appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!.click();
    await tasksSettled();
    items(appHost)[3].click();
    await tasksSettled();
    const row = appHost.querySelector<HTMLElement>('.row')!;
    expect(row.style.getPropertyValue('--col-type')).toBe('');
    expect(row.classList.contains('col-hidden-duration')).toBe(false);
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.timeline')!)).toEqual({ w: {}, h: [] });
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    await stop(true);
  });

  it('moves with arrow keys and closes on Escape back to the button', async () => {
    const { appHost, stop } = await render();
    const button = appHost.querySelector<HTMLButtonElement>('.column-menu-btn')!;
    button.click();
    await tasksSettled();
    const menu = appHost.querySelector('[role="menu"]')!;
    key(menu, 'ArrowDown');
    expect(document.activeElement?.textContent?.trim()).toBe('Event');
    key(menu, 'ArrowUp');
    key(menu, 'ArrowUp');
    expect(document.activeElement?.textContent?.trim()).toBe('Reset columns');
    key(menu, 'Escape');
    await tasksSettled();
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement === button).toBe(true);
    await stop(true);
  });

  it('opens at the pointer on right-click of the header', async () => {
    const { appHost, stop } = await render();
    const event = new MouseEvent('contextmenu', { clientX: 40, clientY: 12, bubbles: true, cancelable: true });
    appHost.querySelector('.cell.title')!.dispatchEvent(event);
    await tasksSettled();
    const menu = appHost.querySelector<HTMLElement>('[role="menu"]')!;
    expect(event.defaultPrevented).toBe(true);
    expect(menu.style.left).toBe('40px');
    expect(menu.style.top).toBe('12px');
    await stop(true);
  });
});
