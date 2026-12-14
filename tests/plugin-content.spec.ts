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

async function render(result: PluginResult, opts: { runAction?: any; refresh?: any } = {}) {
  const state = { result, runAction: opts.runAction ?? mock(async () => ({ ok: true })), refresh: opts.refresh ?? mock(() => {}) };
  const App = class { constructor() { Object.assign(this, state); } };
  const fixture = createFixture(
    '<plugin-content result.bind="result" run-action.bind="runAction" refresh.bind="refresh"></plugin-content>',
    App,
    [PluginContentElement, PropertyListElement, Registration.instance(IPlatform, PLATFORM)]
  );
  await fixture.startPromise;
  return Object.assign(fixture, state);
}

const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('plugin-content', () => {
  it('renders rows, a table with column headers and the summary', async () => {
    const { appHost, tearDown } = await render({
      ...base,
      content: {
        summary: 'Two items',
        sections: [
          { title: 'Totals', rows: [{ label: 'Items', value: 2 }] },
          { title: 'Lines', table: { columns: ['Sku', 'Qty'], rows: [['A-1', 2]] } },
        ],
      },
    });
    expect(text(appHost.querySelector('.plugin-summary')!)).toBe('Two items');
    expect([...appHost.querySelectorAll('.plugin-section-title')].map(text)).toEqual(['Totals', 'Lines']);
    expect(text(appHost.querySelector('.property-name')!)).toBe('Items');
    const headers = [...appHost.querySelectorAll('th')];
    expect(headers.map(text)).toEqual(['Sku', 'Qty']);
    expect(headers[0].getAttribute('scope')).toBe('col');
    expect([...appHost.querySelectorAll('td')].map(text)).toEqual(['"A-1"', '2']);
    await tearDown();
  });

  it('shows a row hint as the hover text and none without a hint', async () => {
    const { appHost, tearDown } = await render({
      ...base,
      content: { sections: [{ title: 'Totals', rows: [{ label: 'Total', value: 3, hint: 'Items in the cart' }, { label: 'Plain', value: 1 }] }] },
    });
    const values = [...appHost.querySelectorAll('.property-value')].map((el) => el.getAttribute('title'));
    expect(values).toEqual(['3\nItems in the cart', '1']);
    await tearDown();
  });

  it('keeps markup as text', async () => {
    const { appHost, tearDown } = await render({ ...base, content: { sections: [{ title: 'T', table: { columns: ['V'], rows: [['<b>x</b>']] } }] } });
    expect(appHost.querySelector('b')).toBeNull();
    expect(text(appHost.querySelector('td')!)).toBe('"<b>x</b>"');
    await tearDown();
  });

  it('runs an action with the chosen value and re-pulls', async () => {
    const { appHost, runAction, refresh, tearDown } = await render({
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
    await tearDown();
  });

  it('shows a failed action and still re-pulls', async () => {
    const { appHost, refresh, tearDown } = await render(
      { ...base, content: { sections: [], actions: [{ id: 'x', label: 'Go' }] } },
      { runAction: mock(async () => ({ error: 'nope' })) }
    );
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await tasksSettled();
    await tasksSettled();
    expect(text(appHost.querySelector('.plugin-action-error')!)).toBe('Action failed: nope');
    expect(refresh).toHaveBeenCalledTimes(1);
    await tearDown();
  });

  it('keeps a failed action on a refresh of the same result and drops it for another result', async () => {
    const withAction = (id: string) => ({ ...base, id, content: { sections: [], actions: [{ id: 'x', label: 'Go' }] } });
    const { appHost, component, tearDown } = await render(withAction('a'), { runAction: mock(async () => ({ error: 'Boom' })) });
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await tasksSettled();
    await tasksSettled();
    (component as any).result = withAction('a');
    await tasksSettled();
    expect(text(appHost.querySelector('.plugin-action-error')!)).toBe('Action failed: Boom');
    (component as any).result = withAction('b');
    await tasksSettled();
    expect(appHost.querySelector('.plugin-action-error') === null).toBe(true);
    await tearDown();
  });

  it('shows a plugin error with Retry', async () => {
    const { appHost, refresh, tearDown } = await render({ ...base, error: 'boom' });
    expect(text(appHost.querySelector('.notice-title')!)).toBe('Cart failed: boom');
    const retry = appHost.querySelector<HTMLButtonElement>('.notice button')!;
    expect(text(retry)).toBe('Retry');
    retry.click();
    expect(refresh).toHaveBeenCalledTimes(1);
    await tearDown();
  });

  it('notes slow calls, cut content and empty results', async () => {
    const slow = await render({ ...base, slowMs: 120, content: { sections: [], truncated: true } });
    expect(text(slow.appHost)).toContain('Took 120 ms');
    expect(text(slow.appHost)).toContain('Some content was left out (limit reached).');
    await slow.tearDown();
    const empty = await render({ ...base, content: null });
    expect(text(empty.appHost)).toBe('Nothing to show.');
    await empty.tearDown();
  });
});
