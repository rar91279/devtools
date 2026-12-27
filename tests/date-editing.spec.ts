import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { PropertyList, parseDateInput, localDateText, zoneLabel, applyPushedValue } from '@/sidebar/components/property-list';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { Property } from '@/shared/types';

const template = readFileSync(resolvePath(__dirname, '../src/sidebar/components/property-list.html'), 'utf8');
const PropertyListElement = CustomElement.define({ name: 'property-list', template }, PropertyList);
const ZONE_ERROR = 'Enter a date with a time zone, for example 2026-12-07T10:00:00Z';

let savedTz: string | undefined;
beforeEach(() => {
  savedTz = process.env.TZ;
  process.env.TZ = 'Europe/Berlin';
});
afterEach(() => {
  if (savedTz === undefined) delete process.env.TZ;
  else process.env.TZ = savedTz;
});

describe('date conversion', () => {
  it('reads field values as local time with the kept milliseconds and pasted ISO texts with their zone', () => {
    expect(parseDateInput('2026-12-07T11:00', 0)).toEqual({ time: Date.UTC(2026, 11, 7, 10) });
    expect(parseDateInput('2026-12-07T11:00:05', 123)).toEqual({ time: Date.UTC(2026, 11, 7, 10, 0, 5, 123) });
    const year50 = parseDateInput('0050-01-01T00:00:00', 0);
    expect(new Date(year50.time!).getFullYear()).toBe(50);
    expect(parseDateInput('2026-12-07T10:00:00.250Z', 0, true)).toEqual({ time: Date.UTC(2026, 11, 7, 10, 0, 0, 250) });
    expect(parseDateInput('2026-12-07T11:00:00+01:00', 999, true)).toEqual({ time: Date.UTC(2026, 11, 7, 10) });
    expect(parseDateInput('2026-12-07 11:00', 0, true)).toEqual({ error: ZONE_ERROR });
    expect(parseDateInput('2026-12-07T11:00:00', 0, true)).toEqual({ error: ZONE_ERROR });
    expect(parseDateInput('', 0)).toEqual({ error: 'Enter a date and time' });
  });

  it('formats the field text in local time and empties it outside the field range', () => {
    expect(localDateText(Date.UTC(2026, 11, 7, 10, 0, 0, 123))).toBe('2026-12-07T11:00:00');
    expect(localDateText(new Date(50, 0, 1).setFullYear(50))).toBe('0050-01-01T00:00:00');
    expect(localDateText(NaN)).toBe('');
    expect(localDateText(Date.UTC(10000, 0, 2))).toBe('');
  });

  it('names the offset of the instant', () => {
    expect(zoneLabel(Date.UTC(2026, 11, 7, 10))).toBe('(UTC+1)');
    expect(zoneLabel(Date.UTC(2026, 6, 1, 10))).toBe('(UTC+2)');
    process.env.TZ = 'Asia/Kolkata';
    expect(zoneLabel(0)).toBe('(UTC+5:30)');
    process.env.TZ = 'UTC';
    expect(zoneLabel(0)).toBe('(UTC)');
    process.env.TZ = 'America/Sao_Paulo';
    expect(zoneLabel(Date.UTC(2026, 11, 7))).toBe('(UTC-3)');
  });

  it('moves a spring-forward gap time forward', () => {
    const gap = parseDateInput('2026-03-29T02:30:00', 0);
    expect(localDateText(gap.time!)).toBe('2026-03-29T03:30:00');
  });
});

describe('date pushes', () => {
  it('keeps the date row and shows a pushed ISO text the way the hook does', () => {
    const row: Property = { name: 'createdAt', type: 'date', value: 'Date 2026-12-07T10:00:00.000Z' };
    applyPushedValue(row, '2026-12-08T10:00:00.000Z');
    expect(row.type).toBe('date');
    expect(row.value).toBe('Date 2026-12-08T10:00:00.000Z');
    applyPushedValue(row, 'Invalid Date');
    expect(row.value).toBe('Invalid Date');
  });

  it('turns a null row into a date row and a date row into a string row by the pushed type', () => {
    const row: Property = { name: 'createdAt', type: 'null', value: 'null', canEdit: true };
    applyPushedValue(row, '2026-12-08T10:00:00.000Z', 'date');
    expect([row.type, row.value]).toEqual(['date', 'Date 2026-12-08T10:00:00.000Z']);
    applyPushedValue(row, 'tomorrow', 'string');
    expect([row.type, row.value]).toEqual(['string', 'tomorrow']);
  });

  it('asks for a read again only when a row turns into an object, array, Map or Set', () => {
    const row: Property = { name: 'user', type: 'null', value: 'null', canEdit: true };
    expect(applyPushedValue(row, 1, 'number')).toBe(false);
    expect(applyPushedValue(row, { a: 1 }, 'object')).toBe(true);
    expect(row.type).toBe('object');
    const list: Property = { name: 'items', type: 'array', value: 'Array(1)', canExpand: true };
    expect(applyPushedValue(list, [1, 2], 'array')).toBe(false);
  });

  it('drops the stale debug id when an object row turns null, so the next object asks for a read', () => {
    const row: Property = { name: 'user', type: 'object', value: 'Object', canExpand: true, debugId: 5, isExpanded: true, expandedValue: { properties: [] } };
    expect(applyPushedValue(row, null, 'null')).toBe(false);
    expect([row.canExpand, row.debugId, row.isExpanded, row.expandedValue]).toEqual([false, undefined, false, undefined]);
    expect(applyPushedValue(row, { a: 2 }, 'object')).toBe(true);
  });
});

describe('date editor', () => {
  const owner = { name: 'plain-note', key: 'plain-note', instanceId: 'aui-1', aliases: [], bindables: [], properties: [] };
  const date = (value: string, extra: Partial<Property> = {}): Property => ({ name: 'createdAt', type: 'date', value, canEdit: true, ...extra });

  function stubHost() {
    return {
      getExpandedValue: mock().mockResolvedValue(null),
      setPropertyById: mock().mockResolvedValue({ ok: true }),
      setPropertyPath: mock().mockResolvedValue({ ok: true }),
      setDatePath: mock().mockResolvedValue({ ok: true }),
    } as any;
  }

  function render(host: any, properties: Property[], attrs = 'owner.bind="owner"') {
    class App {
      properties = properties;
      owner = owner;
      setPath = async () => ({ ok: true });
    }
    return createFixture(
      `<property-list properties.bind="properties" editable.bind="true" ${attrs}></property-list>`,
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
  }

  const field = (root: Element) => root.querySelector<HTMLInputElement>('input.property-editor');
  async function open(root: Element) {
    root.querySelector('.property-value')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tasksSettled();
    return field(root)!;
  }
  async function key(target: Element, k: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    await tasksSettled();
  }
  async function change(input: HTMLInputElement, text: string) {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tasksSettled();
  }
  async function paste(input: HTMLInputElement, text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true }) as any;
    event.clipboardData = { getData: () => text };
    input.dispatchEvent(event);
    await tasksSettled();
  }
  const zone = (root: Element) => root.querySelector('.date-zone')?.textContent?.trim();
  const alert = (root: Element) => root.querySelector('.property-error')?.textContent?.trim();

  it('opens a datetime-local field in local time with the zone next to it and the instant as title', async () => {
    const { appHost, startPromise, stop } = render(stubHost(), [date('Date 2026-12-07T10:00:00.000Z')]);
    await startPromise;
    const input = await open(appHost);
    expect(input.type).toBe('datetime-local');
    expect(input.getAttribute('step')).toBe('1');
    expect(input.value).toStartWith('2026-12-07T11:00');
    expect(zone(appHost)).toBe('(UTC+1)');
    expect(input.title).toBe('2026-12-07T10:00:00.000Z (UTC)');
    await stop(true);
  });

  it('follows a daylight-saving offset while the field changes', async () => {
    const { appHost, startPromise, stop } = render(stubHost(), [date('Date 2026-12-07T10:00:00.123Z')]);
    await startPromise;
    const input = await open(appHost);
    await change(input, '2026-07-01T12:00:00');
    expect(zone(appHost)).toBe('(UTC+2)');
    expect(input.title).toBe('2026-07-01T10:00:00.123Z (UTC)');
    await stop(true);
  });

  it('opens the date field on a null row that a push turned into a Date', async () => {
    const host = stubHost();
    const row: Property = { name: 'createdAt', type: 'null', value: 'null', canEdit: true };
    const { appHost, startPromise, stop } = render(host, [row]);
    await startPromise;
    applyPushedValue(row, '2026-12-07T10:00:00.000Z', 'date');
    await tasksSettled();
    const input = await open(appHost);
    expect(input.type).toBe('datetime-local');
    expect(input.value).toStartWith('2026-12-07T11:00');
    await stop(true);
  });

  it('writes nothing for an unchanged field', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-12-07T10:00:00.123Z')]);
    await startPromise;
    await key(await open(appHost), 'Enter');
    expect(host.setDatePath).not.toHaveBeenCalled();
    expect(field(appHost) === null).toBe(true);
    await stop(true);
  });

  it('writes nothing for an unchanged field in the repeated hour when clocks go back', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-10-25T01:30:00.000Z')]);
    await startPromise;
    const input = await open(appHost);
    expect(input.value).toStartWith('2026-10-25T02:30');
    await key(input, 'Enter');
    expect(host.setDatePath).not.toHaveBeenCalled();
    await stop(true);
  });

  it('writes the changed instant with the old milliseconds and shows it', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-12-07T10:00:00.123Z')]);
    await startPromise;
    const input = await open(appHost);
    await change(input, '2026-12-08T11:00:00');
    await key(input, 'Enter');
    expect(host.setDatePath.mock.calls).toEqual([['aui-1', ['createdAt'], Date.UTC(2026, 11, 8, 10, 0, 0, 123)]]);
    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('Date 2026-12-08T10:00:00.123Z');
    await stop(true);
  });

  it('cancels on Escape', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-12-07T10:00:00.000Z')]);
    await startPromise;
    const input = await open(appHost);
    await change(input, '2026-12-08T11:00:00');
    await key(input, 'Escape');
    expect(host.setDatePath).not.toHaveBeenCalled();
    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('Date 2026-12-07T10:00:00.000Z');
    await stop(true);
  });

  it('takes a pasted ISO time with a zone and its own milliseconds', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-12-07T10:00:00.123Z')]);
    await startPromise;
    const input = await open(appHost);
    await paste(input, '2026-12-09T08:30:00.250Z');
    expect(input.value).toStartWith('2026-12-09T09:30');
    await key(input, 'Enter');
    expect(host.setDatePath.mock.calls).toEqual([['aui-1', ['createdAt'], Date.UTC(2026, 11, 9, 8, 30, 0, 250)]]);
    await stop(true);
  });

  it('refuses pasted text without a zone and keeps the field', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Date 2026-12-07T10:00:00.000Z')]);
    await startPromise;
    const input = await open(appHost);
    await paste(input, '2026-12-07 11:00');
    expect(alert(appHost)).toBe(`Could not set value: ${ZONE_ERROR}`);
    expect(input.value).toStartWith('2026-12-07T11:00');
    await stop(true);
  });

  it('keeps an Invalid Date saved empty and refuses an emptied valid date', async () => {
    const host = stubHost();
    const { appHost, startPromise, stop } = render(host, [date('Invalid Date'), date('Date 2026-12-07T10:00:00.000Z', { name: 'updatedAt' })]);
    await startPromise;
    const invalid = await open(appHost);
    expect(invalid.value).toBe('');
    await key(invalid, 'Enter');
    appHost.querySelectorAll('.property-value')[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tasksSettled();
    const valid = field(appHost)!;
    await change(valid, '');
    await key(valid, 'Enter');
    expect(host.setDatePath).not.toHaveBeenCalled();
    expect(alert(appHost)).toBe('Could not set value: Enter a date and time');
    await stop(true);
  });

  it('keeps dates read only in a list with its own writer', async () => {
    const { appHost, startPromise, stop } = render(stubHost(), [date('Date 2026-12-07T10:00:00.000Z')], 'set-path.bind="setPath"');
    await startPromise;
    expect((await open(appHost)) === null).toBe(true);
    await stop(true);
  });
});
