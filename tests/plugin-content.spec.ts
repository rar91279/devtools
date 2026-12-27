import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { PluginContent } from '@/sidebar/components/plugin-content';
import { PropertyList } from '@/sidebar/components/property-list';
import type { PluginResult } from '@/shared/types';
import { defineElement } from './helpers';

const PluginContentElement = await defineElement('plugin-content', PluginContent, 'src/sidebar/components/plugin-content.html');
const PropertyListElement = await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html');

const base = { id: 'cart', label: 'Cart', order: 0, builtIn: false };

async function render(result: PluginResult, opts: { runAction?: any; refresh?: any; editValue?: any } = {}) {
  const state = { result, runAction: opts.runAction ?? mock(async () => ({ ok: true })), refresh: opts.refresh ?? mock(() => {}), editValue: opts.editValue ?? null };
  const App = class { constructor() { Object.assign(this, state); } };
  const fixture = createFixture(
    '<plugin-content result.bind="result" run-action.bind="runAction" refresh.bind="refresh" edit-value.bind="editValue"></plugin-content>',
    App,
    [PluginContentElement, PropertyListElement, Registration.instance(IPlatform, PLATFORM)]
  );
  await fixture.startPromise;
  return Object.assign(fixture, state);
}

const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('plugin-content', () => {
  it('renders rows, a table with column headers and the summary', async () => {
    const { appHost, stop } = await render({
      ...base,
      content: {
        summary: 'Two items',
        sections: [
          { title: 'Totals', rows: [{ label: 'Items', value: 2 }] },
          { title: 'Lines', table: { columns: ['Sku', 'Qty'], rows: [['A-1', 2, '']] } },
        ],
      },
    });
    expect(text(appHost.querySelector('.plugin-summary')!)).toBe('Two items');
    expect([...appHost.querySelectorAll('.plugin-section-title')].map(text)).toEqual(['Totals', 'Lines']);
    expect(text(appHost.querySelector('.property-name')!)).toBe('Items');
    const headers = [...appHost.querySelectorAll('th')];
    expect(headers.map(text)).toEqual(['Sku', 'Qty']);
    expect(headers[0].getAttribute('scope')).toBe('col');
    expect([...appHost.querySelectorAll('td')].map(text)).toEqual(['A-1', '2', '']);
    await stop(true);
  });

  it('No repeated plugin title: hides a section title equal to the label and keeps the others', async () => {
    const { appHost, stop } = await render({ ...base, content: { sections: [{ title: 'Cart', rows: [{ label: 'Total', value: 3 }] }, { title: 'Items', rows: [{ label: 'A-1', value: 2 }] }] } });
    expect([...appHost.querySelectorAll('.plugin-section-title')].map(text)).toEqual(['Items']);
    await stop(true);
  });

  it('shows a row hint as the hover text and none without a hint', async () => {
    const { appHost, stop } = await render({
      ...base,
      content: { sections: [{ title: 'Totals', rows: [{ label: 'Total', value: 3, hint: 'Items in the cart' }, { label: 'Plain', value: 1 }] }] },
    });
    const values = [...appHost.querySelectorAll('.property-value')].map((el) => el.getAttribute('title'));
    expect(values).toEqual(['3\nItems in the cart', '1']);
    await stop(true);
  });

  it('Plugin row: copies the value of a row, and offers nothing else on it', async () => {
    const writeText = mock(async (_text: string) => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { appHost, stop } = await render({ ...base, content: { sections: [{ title: 'Totals', rows: [{ label: 'Total', value: { net: 3 } }] }] } });
    const buttons = [...appHost.querySelectorAll<HTMLButtonElement>('.property-row button')];
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Copy Total']);
    buttons[0].click();
    await tasksSettled();
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({ net: 3 });
    await stop(true);
  });

  it('keeps markup as text', async () => {
    const { appHost, stop } = await render({ ...base, content: { sections: [{ title: 'T', table: { columns: ['V'], rows: [['<b>x</b>']] } }] } });
    expect(appHost.querySelector('b')).toBeNull();
    expect(text(appHost.querySelector('td')!)).toBe('<b>x</b>');
    await stop(true);
  });

  it('runs an action with the chosen value and re-pulls', async () => {
    const { appHost, runAction, refresh, stop } = await render({
      ...base,
      content: { sections: [], actions: [{ id: 'locale', label: 'Change locale', choices: ['en', 'de'], value: 'en' }, { id: 'clear', label: 'Clear' }] },
    });
    const select = appHost.querySelector('select')!;
    expect(select.getAttribute('aria-label')).toBe('Change locale');
    expect(select.value).toBe('en');
    select.value = 'de';
    select.dispatchEvent(new Event('change'));
    const buttons = [...appHost.querySelectorAll<HTMLButtonElement>('.plugin-actions button')];
    expect(buttons.map(text)).toEqual(['Change locale', 'Clear']);
    buttons[0].click();
    await tasksSettled();
    expect(runAction).toHaveBeenCalledWith('locale', 'de');
    expect(refresh).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('shows a failed action and still re-pulls', async () => {
    const { appHost, refresh, stop } = await render(
      { ...base, content: { sections: [], actions: [{ id: 'x', label: 'Go' }] } },
      { runAction: mock(async () => ({ error: 'nope' })) }
    );
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await tasksSettled();
    await tasksSettled();
    expect(text(appHost.querySelector('.plugin-action-error')!)).toBe('Could not run the action: nope');
    expect(refresh).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('keeps a failed action on a refresh of the same result and drops it for another result', async () => {
    const withAction = (id: string) => ({ ...base, id, content: { sections: [], actions: [{ id: 'x', label: 'Go' }] } });
    const { appHost, component, stop } = await render(withAction('a'), { runAction: mock(async () => ({ error: 'Boom' })) });
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await tasksSettled();
    await tasksSettled();
    (component as any).result = withAction('a');
    await tasksSettled();
    expect(text(appHost.querySelector('.plugin-action-error')!)).toBe('Could not run the action: Boom');
    (component as any).result = withAction('b');
    await tasksSettled();
    expect(appHost.querySelector('.plugin-action-error') === null).toBe(true);
    await stop(true);
  });

  it('shows a plugin error with Retry', async () => {
    const { appHost, refresh, stop } = await render({ ...base, error: 'boom' });
    expect(text(appHost.querySelector('.notice-title')!)).toBe('Cart failed: boom');
    const retry = appHost.querySelector<HTMLButtonElement>('.notice button')!;
    expect(text(retry)).toBe('Retry');
    retry.click();
    expect(refresh).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('notes slow calls, cut content and empty results', async () => {
    const slow = await render({ ...base, slowMs: 120, content: { sections: [], truncated: true } });
    expect(text(slow.appHost)).toContain('Took 120 ms');
    expect(text(slow.appHost)).toContain('Some content was left out (limit reached).');
    await slow.stop(true);
    const refresh = mock(() => {});
    const empty = await render({ ...base, content: null }, { refresh });
    expect(text(empty.appHost)).toBe('Cart has nothing to show yet. Refresh');
    empty.appHost.querySelector<HTMLButtonElement>('.empty button')!.click();
    expect(refresh).toHaveBeenCalledTimes(1);
    await empty.stop(true);
  });
});

describe('plugin-content value editing', () => {
  const editable = (id = 'cart', items = 2) => ({
    ...base, id,
    content: { sections: [{ title: 'Totals', rows: [{ label: 'Items', value: items, edit: 'items' }, { label: 'Total', value: 3 }] }] },
  });

  async function edit(appHost: Element, index: number, typed: string) {
    appHost.querySelectorAll<HTMLElement>('.property-value')[index].click();
    await tasksSettled();
    const input = appHost.querySelector<HTMLInputElement>('.property-editor')!;
    input.value = typed;
    input.dispatchEvent(new Event('blur'));
    await tasksSettled();
    await tasksSettled();
  }

  it('makes rows with edit editable and leaves the others read-only', async () => {
    const { appHost, stop } = await render(editable(), { editValue: mock(async () => ({ ok: true })) });
    const values = [...appHost.querySelectorAll('.property-value')];
    expect(values.map((el) => el.classList.contains('editable'))).toEqual([true, false]);
    expect(values[0].getAttribute('title')).toBe('Click to edit');
    await stop(true);
  });

  it('is read-only without an editValue function', async () => {
    const { appHost, stop } = await render(editable());
    expect([...appHost.querySelectorAll('.property-value')].some((el) => el.classList.contains('editable'))).toBe(false);
    await stop(true);
  });

  it('sends the edit id and typed value, then re-pulls', async () => {
    const editValue = mock(async () => ({ ok: true as const }));
    const { appHost, refresh, stop } = await render(editable(), { editValue });
    await edit(appHost, 0, '7');
    expect(editValue).toHaveBeenCalledWith('items', 7);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('.plugin-edit-error') === null).toBe(true);
    await stop(true);
  });

  it('shows a failed edit until another result is shown', async () => {
    const editValue = mock(async () => ({ error: 'Items must be a whole number' }));
    const { appHost, component, stop } = await render(editable(), { editValue });
    await edit(appHost, 0, '1.5');
    const error = appHost.querySelector('.plugin-edit-error')!;
    expect(text(error)).toBe('Could not set Items: Items must be a whole number');
    expect(error.getAttribute('role')).toBe('alert');
    (component as any).result = editable('cart');
    await tasksSettled();
    expect(appHost.querySelector('.plugin-edit-error') === null).toBe(false);
    (component as any).result = editable('other');
    await tasksSettled();
    expect(appHost.querySelector('.plugin-edit-error') === null).toBe(true);
    await stop(true);
  });
});
