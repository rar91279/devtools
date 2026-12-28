import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { MAX_ERRORS, ProblemLog } from '@/panel/problem-log';
import { placed, problemRows } from '@/shared/problems';
import { formatTimestamp } from '@/sidebar/format';
import type { ErrorEntry, TimelineRow, UnknownElement } from '@/shared/types';

const T0 = new Date(2026, 0, 1, 12, 1, 3, 120).getTime();
const site = { url: 'http://localhost/src/app.ts?v=1', line: 42, column: 3 };
const error = (id: number, extra: Partial<ErrorEntry> = {}): ErrorEntry => ({ id, t: T0 + id, message: 'boom', source: 'lifecycle', componentId: 'aui-3', componentName: 'counter', site, ...extra });
const warning = (seq: number, extra: Partial<TimelineRow> = {}): TimelineRow => ({ id: `tl-${seq}`, seq, t: T0 + seq, layer: 'warnings', title: 'AUR0815', count: 1, detail: { message: '[DEV:aurelia] AUR0815\nmore' }, ...extra });
const crad: UnknownElement = { tag: 'user-crad', componentId: 'aui-1', componentName: 'app', count: 2 };
const none = { errors: [], dropped: false, unknown: [], mixed: [], warnings: [] };

describe('problemRows', () => {
  it('Three times: the same error is one row with its number, the newest time and the newest component', () => {
    const rows = problemRows({ ...none, errors: [error(1), error(2), error(3, { componentId: 'aui-9' })] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ countText: '3 times', time: formatTimestamp(T0 + 3), componentId: 'aui-9', kind: 'Error in a lifecycle hook', siteName: 'app.ts', siteFile: 'app.ts', siteLine: '' });
    expect(rows[0].label).toBe(`Error in a lifecycle hook, boom, 3 times, counter, app.ts, ${formatTimestamp(T0 + 3)}`);
    const mapped = placed(rows[0], { file: 'app.ts', line: 7 });
    expect(mapped).toMatchObject({ siteName: 'app.ts:7', siteFile: 'app.ts', siteLine: ':7', label: rows[0].label.replace('app.ts', 'app.ts:7') });
    expect(mapped.search).toContain('app.ts:7');
  });

  it('keeps another kind, message, component or line apart', () => {
    const others = [{}, { source: 'promise' as const }, { message: 'bang' }, { componentName: 'app' }, { site: { ...site, line: 43 } }, { site: { ...site, url: 'http://localhost/other/app.ts' } }];
    expect(problemRows({ ...none, errors: others.map((extra, i) => error(i + 1, extra)) })).toHaveLength(6);
  });

  it('Log full: the number of a merged error reads "3+ times", a warning keeps its exact number', () => {
    const rows = problemRows({ ...none, dropped: true, errors: [error(8), error(9), error(10)], warnings: [warning(1, { count: 4 })] });
    expect(rows.map(({ countText }) => countText)).toEqual(['3+ times', '4 times']);
  });

  it('puts the newest first, also within one millisecond, and what has no time last', () => {
    const rows = problemRows({
      errors: [error(1, { message: 'first', t: T0 }), error(2, { message: 'second', t: T0 })],
      dropped: false,
      unknown: [crad],
      mixed: ['@aurelia/router is 2.0.0, but Aurelia is 2.0.1'],
      warnings: [warning(5)],
    });
    expect(rows.map(({ severity, message, countText }) => [severity, message, countText])).toEqual([
      ['warning', 'AUR0815\nmore', ''],
      ['error', 'second', ''],
      ['error', 'first', ''],
      ['warning', '<user-crad> is not registered', '2 times'],
      ['warning', '@aurelia/router is 2.0.0, but Aurelia is 2.0.1', ''],
    ]);
    expect(rows[3]).toMatchObject({ componentId: 'aui-1', componentName: 'app', time: '' });
    expect(rows[3].advice).toContain("Import or register it, or check the spelling in the component's template.");
    for (const { advice } of rows) expect(advice).not.toMatch(/user-crad|\bapp\b|router|2\.0/);
    expect(rows[0].rowId).toBe('tl-5');
  });
});

function makeHost() {
  return {
    getErrors: mock(async (): Promise<any> => []),
    clearErrors: mock(async (): Promise<any> => true),
    getUnknownElements: mock(async (): Promise<any> => []),
    getPackageVersions: mock(async (): Promise<any> => ({})),
  };
}
const flush = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

describe('ProblemLog', () => {
  it('reads the page once, then follows the pushes', async () => {
    const host = makeHost();
    host.getErrors.mockResolvedValue([error(1)]);
    const log = new ProblemLog(host);
    expect(log.found).toBeNull();
    await log.read();
    log.add([error(2)]);
    expect(log.rows[0].countText).toBe('2 times');
    expect(host.getErrors).toHaveBeenCalledTimes(1);
  });

  it('knows a quiet page from one that did not answer', async () => {
    const host = makeHost();
    const log = new ProblemLog(host);
    await log.read();
    expect(log.found).toBe(false);
    log.reset();
    host.getErrors.mockResolvedValue({ error: 'unavailable' });
    await log.read();
    expect(log.found).toBeNull();
  });

  it('is not quiet before the unregistered elements are read', async () => {
    const host = makeHost();
    let answer!: (value: unknown) => void;
    host.getUnknownElements.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const log = new ProblemLog(host);
    const read = log.read();
    await flush();
    expect(log.found).toBeNull();
    answer([crad]);
    await read;
    expect(log.found).toBe(true);
  });

  it('reads the log again when a push leaves a gap, and never counts an error twice', async () => {
    const host = makeHost();
    const log = new ProblemLog(host);
    await log.read();
    host.getErrors.mockResolvedValue([error(1), error(2), error(3)]);
    log.add([error(3)]);
    expect(log.rows[0].countText).toBe('');
    await flush();
    expect(log.rows[0].countText).toBe('3 times');
    log.add([error(3)]);
    expect(log.rows[0].countText).toBe('3 times');
  });

  it('follows the page when errors were cleared elsewhere, and keeps a push that overtook the read', async () => {
    const host = makeHost();
    const messages = () => log.rows.map(({ message }) => message);
    host.getErrors.mockResolvedValue([error(1, { message: 'a' }), error(2, { message: 'b' }), error(3, { message: 'c' })]);
    const log = new ProblemLog(host);
    await log.read();
    host.getErrors.mockResolvedValue([error(2, { message: 'b' })]);
    await log.read();
    expect(messages()).toEqual(['b']);
    let answer!: (value: unknown) => void;
    host.getErrors.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const read = log.read();
    log.add([error(4, { message: 'd' })]);
    answer([]);
    await read;
    expect(messages()).toEqual(['d']);
  });

  it('keeps as many errors as the page and says that there were more', async () => {
    const host = makeHost();
    const log = new ProblemLog(host);
    host.getErrors.mockResolvedValue(Array.from({ length: MAX_ERRORS }, (_, i) => error(i + 1)));
    await log.read();
    expect(log.rows[0].countText).toBe('200 times');
    log.add([error(MAX_ERRORS + 1)]);
    expect(log.rows[0].countText).toBe('200+ times');
    log.reset();
    host.getErrors.mockResolvedValue(Array.from({ length: MAX_ERRORS }, (_, i) => error(i + 5)));
    await log.read();
    expect(log.rows[0].countText).toBe('200+ times');
  });

  it('Clear empties the list and the page, stays found, and what is still true comes back with the next read', async () => {
    const host = makeHost();
    host.getErrors.mockResolvedValue([error(1)]);
    host.getUnknownElements.mockResolvedValue([crad]);
    const log = new ProblemLog(host);
    await log.read();
    log.setWarnings([warning(4)]);
    expect(log.rows).toHaveLength(3);
    expect(await log.clear()).toBeNull();
    expect(host.clearErrors).toHaveBeenCalledWith();
    expect(log.rows).toEqual([]);
    expect(log.found).toBe(true);
    log.setWarnings([warning(4)]);
    expect(log.rows).toEqual([]);
    log.setWarnings([warning(5, { count: 2 })]);
    expect(log.rows.map(({ kind }) => kind)).toEqual(['Aurelia warning']);
    host.getErrors.mockResolvedValue([]);
    await log.read();
    expect(log.rows.map(({ kind }) => kind)).toEqual(['Aurelia warning', 'Unregistered element']);
  });

  it('keeps the list and gives the reason when the page refuses to clear', async () => {
    const host = makeHost();
    host.getErrors.mockResolvedValue([error(1)]);
    host.clearErrors.mockResolvedValue({ error: 'unavailable' });
    const log = new ProblemLog(host);
    await log.read();
    expect(await log.clear()).toBe('unavailable');
    expect(log.rows).toHaveLength(1);
  });

  it('drops the answer of an earlier page, and one the page gave before a Clear', async () => {
    const host = makeHost();
    let answer!: (value: unknown) => void;
    host.getErrors.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const log = new ProblemLog(host);
    const old = log.read();
    log.reset();
    answer([error(1)]);
    await old;
    expect(log.rows).toEqual([]);
    expect(log.found).toBeNull();
    const reading = log.read();
    await log.clear();
    answer([error(1)]);
    await reading;
    expect(log.rows).toEqual([]);
  });

  it('forgets the errors of one component', async () => {
    const host = makeHost();
    host.getErrors.mockResolvedValue([error(1), error(2, { componentId: 'aui-4', componentName: 'app' })]);
    const log = new ProblemLog(host);
    await log.read();
    log.removeComponent('aui-3');
    expect(log.rows.map(({ componentName }) => componentName)).toEqual(['app']);
  });

  it('lists the Aurelia 2 packages of another version, none on Aurelia 1', async () => {
    const host = makeHost();
    const log = new ProblemLog(host);
    host.getPackageVersions.mockResolvedValue({ aurelia: { version: '2.0.1', url: 'x' }, '@aurelia/router': { version: '2.0.0', url: 'y' } });
    await log.read();
    await flush();
    expect(log.rows.map(({ kind, message }) => `${kind}: ${message}`)).toEqual(['Mixed versions: @aurelia/router is 2.0.0, but Aurelia is 2.0.1']);
    log.reset();
    host.getPackageVersions.mockResolvedValue({ 'aurelia-framework': { version: '1.4.1', url: 'x' }, 'aurelia-binding': { version: '2.5.4', url: 'y' } });
    await log.read();
    await flush();
    expect(log.rows).toEqual([]);
  });
});
