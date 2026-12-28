import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { CommandPalette, type PaletteEntry } from '@/panel/command-palette';
import { defineElement } from './helpers';

const template = `<input id="before"><command-palette if.bind="open" entries.bind="entries" close.bind="close"></command-palette>`;

async function render(entries: PaletteEntry[]) {
  const palette = await defineElement('command-palette', CommandPalette, 'src/panel/command-palette.html');
  const close = mock();
  const app = class {
    open = false;
    entries = entries;
    close = () => {
      close();
      this.open = false;
    };
  };
  const fixture = createFixture(template, app, [palette, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  (fixture.appHost.querySelector('#before') as HTMLInputElement).focus();
  fixture.component.open = true;
  await tasksSettled();
  const field = () => fixture.appHost.querySelector<HTMLInputElement>('command-palette [role="combobox"]')!;
  const labels = () => [...fixture.appHost.querySelectorAll('[role="option"] .palette-label')].map((row) => row.textContent!.trim());
  const type = async (text: string) => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await tasksSettled();
  };
  const press = async (key: string) => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await tasksSettled();
  };
  return Object.assign(fixture, { close, field, labels, type, press });
}

const component = (label: string, run = mock()): PaletteEntry => ({ group: 'Components', label, run });

describe('command-palette', () => {
  it('is a labelled modal dialog whose combobox controls a listbox and has the focus', async () => {
    const { appHost, field, stop } = await render([component('app-root')]);
    const dialog = appHost.querySelector('command-palette [role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label')).toBe('Run a command');
    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(field().getAttribute('placeholder')).toBe('Type a tab, action, component or service');
    const list = appHost.querySelector('[role="listbox"]')!;
    expect(field().getAttribute('aria-controls')).toBe(list.id);
    expect(document.activeElement?.getAttribute('role')).toBe('combobox');
    await stop(true);
  });

  it("shows an entry's shortcut in its detail slot as a key", async () => {
    const { appHost, stop } = await render([{ group: 'Actions', label: 'Turn on Track updates', shortcut: 'Alt+U', run: mock() }, component('app-root')]);
    const rows = [...appHost.querySelectorAll('[role="option"]')];
    expect([rows[0].querySelector('kbd.palette-detail')?.textContent, rows[1].querySelector('kbd')]).toEqual(['Alt+U', null]);
    await stop(true);
  });

  it('matches every typed word in any order, case-insensitive', async () => {
    const { labels, type, stop } = await render([component('app-root'), component('user-card'), component('user-list'), { group: 'Tabs', label: 'Go to Memory', run: mock() }]);
    expect(labels()).toEqual(['app-root', 'user-card', 'user-list', 'Go to Memory']);
    await type('Card USER');
    expect(labels()).toEqual(['user-card']);
    await type('tabs mem');
    expect(labels()).toEqual(['Go to Memory']);
    await stop(true);
  });

  it('says when nothing matches; the button clears the field, and Esc on it closes', async () => {
    const { appHost, field, labels, type, close, stop } = await render([component('app-root')]);
    await type('zzz');
    const note = appHost.querySelector('.palette-more')!;
    expect(note.textContent!.trim()).toBe('No commands match "zzz". Clear search');
    note.querySelector('button')!.click();
    await tasksSettled();
    expect([field().value, document.activeElement === field(), labels()]).toEqual(['', true, ['app-root']]);
    await type('zzz');
    const button = appHost.querySelector<HTMLButtonElement>('.palette-more button')!;
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    button.dispatchEvent(enter);
    expect([enter.defaultPrevented, close.mock.calls.length]).toEqual([false, 0]);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(close).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('leaves entries that need a typed word out while the field is empty, and spaces are no word', async () => {
    const { labels, type, stop } = await render([component('app-root'), { ...component('a[href]'), whenTyped: true }]);
    expect(labels()).toEqual(['app-root']);
    await type('href');
    expect(labels()).toEqual(['a[href]']);
    await type('  ');
    expect(labels()).toEqual(['app-root']);
    await stop(true);
  });

  it('entries that come while it is open join what is typed and keep the active row', async () => {
    const { appHost, component: app, field, labels, press, type, stop } = await render([component('auth-panel'), component('auth-user')]);
    await type('auth');
    await press('ArrowDown');
    app.entries = [...app.entries, { group: 'Services', label: 'AuthService', detail: 'Root container', whenTyped: true, run: mock() }];
    await tasksSettled();
    expect([field().value, labels()]).toEqual(['auth', ['auth-panel', 'auth-user', 'AuthService']]);
    expect(appHost.querySelector('[role="option"][aria-selected="true"] .palette-label')!.textContent).toBe('auth-user');
    await stop(true);
  });

  it('matches the frame name shown as a row detail', async () => {
    const { labels, type, stop } = await render([component('app-root'), { ...component('app-root'), detail: 'checkout-frame' }]);
    await type('checkout app');
    expect(labels()).toEqual(['app-root']);
    await stop(true);
  });

  it('shows at most 50 rows and says how many more match', async () => {
    const { appHost, labels, type, stop } = await render([...Array.from({ length: 120 }, (_, i) => component(`row-${i}`)), component('other')]);
    await type('row');
    expect(labels().length).toBe(50);
    expect(appHost.querySelector('.palette-more')!.textContent!.trim()).toBe('70 more, type to narrow');
    await type('row-11');
    expect(appHost.querySelector('.palette-more')).toBeNull();
    await stop(true);
  });

  it('moves the active row with the arrow keys, wrapping at the ends', async () => {
    const { appHost, field, press, stop } = await render([component('a-one'), component('a-two'), component('a-three')]);
    const active = () => appHost.querySelector('[role="option"][aria-selected="true"]')!;
    expect(active().querySelector('.palette-label')!.textContent).toBe('a-one');
    await press('ArrowUp');
    expect(active().querySelector('.palette-label')!.textContent).toBe('a-three');
    expect(field().getAttribute('aria-activedescendant')).toBe(active().id);
    await press('ArrowDown');
    expect(active().querySelector('.palette-label')!.textContent).toBe('a-one');
    expect(field().getAttribute('aria-activedescendant')).toBe(active().id);
    await stop(true);
  });

  it('Enter runs the active row and closes', async () => {
    const run = mock();
    const { appHost, close, press, type, stop } = await render([component('app-root'), component('user-card', run)]);
    await type('card');
    await press('Enter');
    expect(run).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('command-palette')).toBeNull();
    await stop(true);
  });

  it('a click runs that row', async () => {
    const run = mock();
    const { appHost, close, stop } = await render([component('app-root'), component('user-card', run)]);
    (appHost.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await tasksSettled();
    expect(run).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('a pointer press outside the dialog closes it, one inside does not', async () => {
    const { appHost, close, field, stop } = await render([component('app-root')]);
    field().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await tasksSettled();
    expect(close).not.toHaveBeenCalled();
    appHost.querySelector('#before')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await tasksSettled();
    expect(close).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('command-palette')).toBeNull();
    await stop(true);
  });

  it('works the same on a second opening: empty field, and Escape, Enter and a press outside close it', async () => {
    const run = mock();
    const { appHost, component: app, field, labels, press, type, stop } = await render([component('app-root', run), component('memory')]);
    const isOpen = () => !!appHost.querySelector('command-palette');
    const reopen = async () => {
      app.open = true;
      await tasksSettled();
      expect([field().value, labels()]).toEqual(['', ['app-root', 'memory']]);
    };
    await type('mem');
    await press('Escape');
    await reopen();
    await press('Escape');
    expect(isOpen()).toBe(false);
    await reopen();
    await press('Enter');
    expect([isOpen(), run.mock.calls.length]).toEqual([false, 1]);
    await reopen();
    appHost.querySelector('#before')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await tasksSettled();
    expect(isOpen()).toBe(false);
    await stop(true);
  });

  it('Escape closes and gives the focus back to where it was', async () => {
    const run = mock();
    const { appHost, close, press, stop } = await render([component('app-root', run)]);
    await press('Escape');
    expect(close).toHaveBeenCalledTimes(1);
    expect(run).not.toHaveBeenCalled();
    expect(appHost.querySelector('command-palette')).toBeNull();
    expect(document.activeElement?.id).toBe('before');
    await stop(true);
  });
});
