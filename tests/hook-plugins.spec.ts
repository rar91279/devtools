import { describe, it, expect, mock, spyOn } from 'bun:test';
import { createPlugins, MAX_BYTES, MAX_ROWS, MAX_SECTIONS, type PluginContext, type PluginRegistration, type PluginTimelineRow } from '@/hook/plugins';

function setup(opts: { builtIns?: PluginRegistration[]; contexts?: Record<string, PluginContext>; recordTimeline?: (label: string, row: unknown) => void; sanitize?: (value: unknown) => unknown } = {}) {
  const target = new EventTarget();
  let t = 0;
  const emit = mock((_ids: string[]) => {});
  const ready = mock(() => {});
  target.addEventListener('aurelia-devtools-ready', ready);
  const plugins = createPlugins({
    target,
    emit,
    now: () => t,
    sanitize: opts.sanitize ?? ((value) => (typeof value === 'function' ? '[function]' : value)),
    context: (id) => opts.contexts?.[id] ?? null,
    builtIns: () => opts.builtIns ?? [],
    recordTimeline: opts.recordTimeline ?? (() => {}),
  });
  const send = (name: string, detail: unknown) => target.dispatchEvent(new CustomEvent(name, { detail }));
  const register = (detail: Partial<PluginRegistration> & Record<string, unknown>) =>
    send('aurelia-devtools-plugin-register', { api: 2, ...detail });
  const tick = (ms: number) => { t += ms; };
  return { target, plugins, emit, ready, send, register, tick };
}

const content = (title = 'Main') => ({ sections: [{ title, rows: [{ label: 'Items', value: 2 }] }] });

describe('plugin registry', () => {
  it('dispatches aurelia-devtools-ready on install', () => {
    const { ready } = setup();
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('keeps the last registration per id, so registering again on ready lists it once', () => {
    const { plugins, register } = setup();
    register({ id: 'cart', label: 'Cart', panel: () => content() });
    register({ id: 'cart', label: 'Cart 2', panel: () => content() });
    expect(plugins.list().map((p) => p.label)).toEqual(['Cart 2']);
  });

  it('passes a reported version of at most 32 characters through and leaves any other out', () => {
    const { plugins, register, send } = setup();
    register({ id: 'cart', label: 'Cart', version: '1.2.0', panel: () => content() });
    register({ id: 'odd', label: 'Odd', version: 3 as unknown as string, panel: () => content() });
    register({ id: 'blank', label: 'Blank', version: ' ', panel: () => content() });
    register({ id: 'long', label: 'Long', version: 'x'.repeat(33), panel: () => content() });
    send('aurelia-devtools-panel-data', { id: 'old', label: 'Old', version: '0.9.1', rows: [] });
    expect(plugins.panels().map((p) => [p.id, p.version])).toEqual([['blank', undefined], ['cart', '1.2.0'], ['long', undefined], ['odd', undefined], ['old', '0.9.1']]);
    expect(plugins.list().find((p) => p.id === 'cart')?.version).toBe('1.2.0');
  });

  it('calls only the plugin asked for', () => {
    const { plugins, register } = setup();
    const cart = mock(() => content());
    register({ id: 'cart', label: 'Cart', panel: cart });
    register({ id: 'other', label: 'Other', panel: () => content() });
    expect(plugins.panels('other').map((p) => p.id)).toEqual(['other']);
    expect(cart).not.toHaveBeenCalled();
  });

  it('ignores registrations without id, label or api 2', () => {
    const { plugins, send } = setup();
    send('aurelia-devtools-plugin-register', { label: 'x', api: 2 });
    send('aurelia-devtools-plugin-register', { id: 'x', api: 2 });
    send('aurelia-devtools-plugin-register', { id: 'x', label: 'x', api: 1 });
    send('aurelia-devtools-plugin-register', null);
    expect(plugins.list()).toEqual([]);
  });

  it('warns once per ignored registration, naming the id and what it needs', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});
    const { plugins, send } = setup();
    send('aurelia-devtools-plugin-register', { id: 'cart', label: 'Cart' });
    expect(plugins.list()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    const [text, given] = warn.mock.calls[0];
    expect(String(text).startsWith('[Aurelia DevTools]')).toBe(true);
    expect(String(text)).toContain('api: 2');
    expect(given).toEqual({ id: 'cart', label: 'Cart' });
    warn.mockRestore();
  });

  it('lists what each plugin provides without calling it, sorted by order then label', () => {
    const { plugins, register } = setup();
    const panel = mock(() => content());
    register({ id: 'b', label: 'Beta', panel });
    register({ id: 'a', label: 'Alpha', inspector: () => null });
    register({ id: 'z', label: 'Zed', order: -1, panel });
    expect(plugins.list()).toEqual([
      { id: 'z', label: 'Zed', order: -1, builtIn: false, hasPanel: true, hasInspector: false, hasTimeline: false },
      { id: 'a', label: 'Alpha', order: 0, builtIn: false, hasPanel: false, hasInspector: true, hasTimeline: false },
      { id: 'b', label: 'Beta', order: 0, builtIn: false, hasPanel: true, hasInspector: false, hasTimeline: false },
    ]);
    expect(panel).not.toHaveBeenCalled();
  });

  it('unregisters and emits plugins-changed with the remaining ids', () => {
    const { plugins, register, send, emit } = setup();
    register({ id: 'cart', label: 'Cart', panel: () => content() });
    expect(emit).toHaveBeenLastCalledWith(['cart']);
    send('aurelia-devtools-plugin-unregister', { id: 'cart' });
    expect(plugins.list()).toEqual([]);
    expect(emit).toHaveBeenLastCalledWith([]);
  });

  it('lists available built-ins after page plugins with builtIn set', () => {
    const { plugins } = setup({ builtIns: [{ id: 'au:i18n', label: 'i18n', api: 2, order: 100, panel: () => content() }] });
    expect(plugins.list()).toEqual([{ id: 'au:i18n', label: 'i18n', order: 100, builtIn: true, hasPanel: true, hasInspector: false, hasTimeline: false }]);
  });
});

describe('provider calls', () => {
  it('calls panel() only on pull and returns the content', () => {
    const { plugins, register } = setup();
    const panel = mock(() => content());
    register({ id: 'cart', label: 'Cart', panel });
    expect(panel).not.toHaveBeenCalled();
    expect(plugins.panels()).toEqual([{ id: 'cart', label: 'Cart', order: 0, builtIn: false, content: content() }]);
  });

  it('isolates a throwing plugin', () => {
    const { plugins, register } = setup();
    register({ id: 'bad', label: 'Bad', panel: () => { throw new Error('boom'); } });
    register({ id: 'good', label: 'Good', panel: () => content() });
    const [bad, good] = plugins.panels();
    expect(bad).toMatchObject({ id: 'bad', error: 'boom' });
    expect(bad.content).toBeUndefined();
    expect(good.content).toEqual(content());
  });

  it('reports calls over 50 ms as slow', () => {
    const { plugins, register, tick } = setup();
    register({ id: 'slow', label: 'Slow', panel: () => (tick(80), content()) });
    register({ id: 'fast', label: 'Fast', panel: () => (tick(10), content()) });
    const results = plugins.panels();
    expect(results.find((r) => r.id === 'slow')?.slowMs).toBe(80);
    expect(results.find((r) => r.id === 'fast')?.slowMs).toBeUndefined();
  });

  it('sanitizes values and drops malformed parts', () => {
    const { plugins, register } = setup();
    register({
      id: 'p', label: 'P',
      panel: () => ({
        summary: 3,
        sections: [{ title: 'S', rows: [{ label: 'fn', value: () => 1, hint: 'h' }, null, { value: 1 }], table: { columns: ['A'], rows: [[() => 1], 'bad'] } }, 'junk'],
        actions: [{ id: 'go', label: 'Go', choices: ['a', 2] }, { label: 'no id' }],
      }) as never,
    });
    expect(plugins.panels()[0].content).toEqual({
      sections: [{ title: 'S', rows: [{ label: 'fn', value: '[function]', hint: 'h' }], table: { columns: ['A'], rows: [['[function]']] } }],
      actions: [{ id: 'go', label: 'Go', choices: ['a', '2'] }],
    });
  });

  it('keeps a null panel result as null content', () => {
    const { plugins, register } = setup();
    register({ id: 'p', label: 'P', panel: () => null });
    expect(plugins.panels()[0].content).toBeNull();
  });

  it('caps sections and rows and marks the content truncated', () => {
    const { plugins, register } = setup();
    const rows = Array.from({ length: MAX_ROWS + 5 }, (_, i) => ({ label: `r${i}`, value: i }));
    const sections = [{ title: 'long', rows }, ...Array.from({ length: MAX_SECTIONS + 3 }, (_, i) => ({ title: `s${i}`, rows: rows.slice(0, 1) }))];
    register({ id: 'p', label: 'P', panel: () => ({ sections }) });
    const result = plugins.panels()[0].content!;
    expect(result.sections).toHaveLength(MAX_SECTIONS);
    expect(result.sections[0].rows).toHaveLength(MAX_ROWS);
    expect(result.truncated).toBe(true);
  });

  it('sanitizes at most one row over the limit of 10000 rows and 10000 table rows', () => {
    const sanitize = mock((value: unknown) => value);
    const { plugins, register } = setup({ sanitize });
    const rows = Array.from({ length: 10_000 }, (_, i) => ({ label: `r${i}`, value: i }));
    const tableRows = Array.from({ length: 10_000 }, (_, i) => [i]);
    register({ id: 'p', label: 'P', panel: () => ({ sections: [{ title: 'rows', rows }, { title: 'table', table: { columns: ['n'], rows: tableRows } }] }) });
    const result = plugins.panels()[0].content!;
    expect(sanitize).toHaveBeenCalledTimes(2 * (MAX_ROWS + 1));
    expect(result.sections[0].rows).toHaveLength(MAX_ROWS);
    expect(result.sections[1].table!.rows).toHaveLength(MAX_ROWS);
    expect(result.truncated).toBe(true);
  });

  it('does not count invalid rows against the limit', () => {
    const { plugins, register } = setup();
    const rows: any[] = [...Array.from({ length: 50 }, () => ({ value: 1 })), ...Array.from({ length: MAX_ROWS }, (_, i) => ({ label: `r${i}`, value: i }))];
    const tableRows: any[] = [...Array.from({ length: 50 }, () => 'not a row'), ...Array.from({ length: MAX_ROWS }, (_, i) => [i])];
    register({ id: 'p', label: 'P', panel: () => ({ sections: [{ title: 'rows', rows }, { title: 'table', table: { columns: ['n'], rows: tableRows } }] }) });
    const result = plugins.panels()[0].content!;
    expect(result.sections[0].rows).toHaveLength(MAX_ROWS);
    expect(result.sections[1].table!.rows).toHaveLength(MAX_ROWS);
    expect(result.truncated).toBeUndefined();
  });

  it('cuts content beyond 64 KB', () => {
    const { plugins, register } = setup();
    const big = 'x'.repeat(10_000);
    register({ id: 'p', label: 'P', panel: () => ({ sections: Array.from({ length: 12 }, (_, i) => ({ title: `s${i}`, rows: [{ label: 'v', value: big }] })) }) });
    const result = plugins.panels()[0].content!;
    expect(JSON.stringify(result).length).toBeLessThanOrEqual(MAX_BYTES);
    expect(result.truncated).toBe(true);
    expect(result.sections.length).toBeGreaterThan(0);
  });

  it('passes the component context to inspector() and skips plugins not asked for', () => {
    const viewModel = { name: 'form' };
    const ctx: PluginContext = { componentId: 'aui-3', name: 'my-form', viewModel, host: null, version: 2 };
    const { plugins, register } = setup({ contexts: { 'aui-3': ctx } });
    const inspector = mock((_ctx: PluginContext) => content('Form'));
    const other = mock(() => content());
    register({ id: 'form', label: 'Form', inspector });
    register({ id: 'other', label: 'Other', inspector: other });
    const results = plugins.sections('aui-3', ['form']);
    expect(inspector).toHaveBeenCalledWith(ctx);
    expect(other).not.toHaveBeenCalled();
    expect(results).toEqual([{ id: 'form', label: 'Form', order: 0, builtIn: false, content: content('Form') }]);
  });

  it('gives an error for an unknown component', () => {
    const { plugins, register } = setup();
    register({ id: 'form', label: 'Form', inspector: () => content() });
    expect(plugins.sections('aui-9')).toEqual({ error: 'This component is no longer on the page.' });
  });
});

describe('plugin actions', () => {
  it('calls onAction with the value and a null context for panel actions', () => {
    const { plugins, register } = setup();
    const onAction = mock(() => undefined);
    register({ id: 'cart', label: 'Cart', panel: () => content(), onAction });
    expect(plugins.runAction('cart', 'clear', 'all')).toEqual({ ok: true });
    expect(onAction).toHaveBeenCalledWith('clear', 'all', null);
  });

  it('passes the component context for inspector actions', () => {
    const ctx: PluginContext = { componentId: 'aui-3', name: 'my-form', viewModel: {}, host: null, version: 2 };
    const { plugins, register } = setup({ contexts: { 'aui-3': ctx } });
    const onAction = mock(() => undefined);
    register({ id: 'form', label: 'Form', inspector: () => content(), onAction });
    plugins.runAction('form', 'validate', undefined, 'aui-3');
    expect(onAction).toHaveBeenCalledWith('validate', undefined, ctx);
  });

  it('reports unknown plugins, missing handlers and throws', () => {
    const { plugins, register } = setup();
    register({ id: 'quiet', label: 'Quiet', panel: () => content() });
    register({ id: 'loud', label: 'Loud', panel: () => content(), onAction: () => { throw new Error('nope'); } });
    expect(plugins.runAction('nope', 'x')).toEqual({ error: 'Unknown plugin nope' });
    expect(plugins.runAction('quiet', 'x')).toEqual({ error: 'Quiet has no actions' });
    expect(plugins.runAction('loud', 'x')).toEqual({ error: 'nope' });
  });

  it('reports async providers and handlers as errors and catches their rejection', async () => {
    const { plugins, register } = setup({ contexts: { 'aui-1': { id: 'aui-1' } as unknown as PluginContext } });
    const rejected = (() => Promise.reject(new Error('x'))) as never;
    register({ id: 'slow', label: 'Slow', panel: (async () => content()) as never, inspector: rejected, onAction: rejected, onEdit: rejected });
    const unhandled = mock(() => {});
    process.on('unhandledRejection', unhandled);
    const [panel] = plugins.panels();
    expect(panel.content).toBeUndefined();
    expect(panel.error).toBe('Slow: panel() returned a Promise; return synchronously');
    expect((plugins.sections('aui-1') as { error?: string }[])[0].error).toBe('Slow: inspector() returned a Promise; return synchronously');
    expect(plugins.runAction('slow', 'go')).toEqual({ error: 'Slow: onAction() returned a Promise; return synchronously' });
    expect(plugins.editValue('slow', 'n', 1)).toEqual({ error: 'Slow: onEdit() returned a Promise; return synchronously' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('runs built-in actions', () => {
    const onAction = mock(() => undefined);
    const { plugins } = setup({ builtIns: [{ id: 'au:i18n', label: 'i18n', api: 2, panel: () => content(), onAction }] });
    expect(plugins.runAction('au:i18n', 'locale', 'de')).toEqual({ ok: true });
    expect(onAction).toHaveBeenCalledWith('locale', 'de', null);
  });
});

describe('legacy panel events', () => {
  it('shows aurelia-devtools-panel-data as a static panel', () => {
    const { plugins, send } = setup();
    send('aurelia-devtools-panel-data', { id: 'cart', label: 'Cart', rows: [{ label: 'Items', value: 2 }] });
    expect(plugins.panels()).toEqual([
      { id: 'cart', label: 'Cart', order: 0, builtIn: false, content: { sections: [{ title: 'Cart', rows: [{ label: 'Items', value: 2 }] }] } },
    ]);
  });

  it('maps the old aliases, summary and top-level table', () => {
    const { plugins, send } = setup();
    send('aurelia-devtools-panel-data', {
      panelId: 'p', title: 'Old', order: 2, description: 'About',
      blocks: [{ title: 'B', entries: [{ name: 'n', text: 't' }, 'plain'] }],
      table: { columns: ['A'], rows: [[1]] },
    });
    expect(plugins.panels()[0]).toEqual({
      id: 'p', label: 'Old', order: 2, builtIn: false,
      content: {
        summary: 'About',
        sections: [{ title: 'B', rows: [{ label: 'n', value: 't' }, { label: '', value: 'plain' }] }, { title: 'Old', table: { columns: ['A'], rows: [[1]] } }],
      },
    });
  });

  it('removes one legacy panel or clears them all, keeping v2 plugins', () => {
    const { plugins, send, register } = setup();
    register({ id: 'v2', label: 'V2', panel: () => content() });
    send('aurelia-devtools-panel-data', { id: 'a', rows: [] });
    send('aurelia-devtools-panel-data', { id: 'b', rows: [] });
    send('aurelia-devtools-panel-remove', { id: 'a' });
    expect(plugins.list().map((p) => p.id)).toEqual(['b', 'v2']);
    send('aurelia-devtools-panel-clear', {});
    expect(plugins.list().map((p) => p.id)).toEqual(['v2']);
  });
});

describe('plugin value editing', () => {
  const editable = (items: unknown) => ({ sections: [{ title: 'Main', rows: [{ label: 'Items', value: items, edit: 'items' }, { label: 'Total', value: 3 }] }] });

  it('calls onEdit with the edit id, value and a null context for panel rows', () => {
    const { plugins, register } = setup();
    let items: unknown = 2;
    const onEdit = mock((_id: string, value: unknown) => { items = value; });
    register({ id: 'cart', label: 'Cart', panel: () => editable(items), onEdit });
    expect(plugins.editValue('cart', 'items', 5)).toEqual({ ok: true });
    expect(onEdit).toHaveBeenCalledWith('items', 5, null);
    expect(plugins.panels()[0].content?.sections[0].rows?.[0]).toEqual({ label: 'Items', value: 5, edit: 'items' });
  });

  it('passes the component context for inspector rows', () => {
    const ctx: PluginContext = { componentId: 'aui-3', name: 'my-form', viewModel: {}, host: null, version: 2 };
    const { plugins, register } = setup({ contexts: { 'aui-3': ctx } });
    const onEdit = mock(() => undefined);
    register({ id: 'form', label: 'Form', inspector: () => editable(1), onEdit });
    expect(plugins.editValue('form', 'items', 'x', 'aui-3')).toEqual({ ok: true });
    expect(onEdit).toHaveBeenCalledWith('items', 'x', ctx);
  });

  it('removes edit from rows of plugins without onEdit', () => {
    const { plugins, register } = setup();
    register({ id: 'cart', label: 'Cart', panel: () => editable(2) });
    expect(plugins.panels()[0].content?.sections[0].rows?.[0]).toEqual({ label: 'Items', value: 2 });
  });

  it('passes only text, numbers, true/false and null', () => {
    const { plugins, register } = setup();
    const onEdit = mock(() => undefined);
    register({ id: 'cart', label: 'Cart', panel: () => editable(2), onEdit });
    for (const value of ['a', 1, true, null]) expect(plugins.editValue('cart', 'items', value)).toEqual({ ok: true });
    for (const value of [{}, [1], undefined]) expect(plugins.editValue('cart', 'items', value)).toEqual({ error: 'Only text, numbers, true/false and null can be set' });
    expect(onEdit).toHaveBeenCalledTimes(4);
  });

  it('reports unknown plugins, plugins without onEdit and throws', () => {
    const { plugins, register } = setup();
    register({ id: 'quiet', label: 'Quiet', panel: () => editable(1) });
    register({ id: 'cart', label: 'Cart', panel: () => editable(1), onEdit: () => { throw new Error('Items must be a whole number'); } });
    expect(plugins.editValue('nope', 'items', 1)).toEqual({ error: 'Unknown plugin nope' });
    expect(plugins.editValue('quiet', 'items', 1)).toEqual({ error: 'Quiet has no editable values' });
    expect(plugins.editValue('cart', 'items', 'abc')).toEqual({ error: 'Items must be a whole number' });
  });
});

describe('plugin Timeline rows', () => {
  function timelineSetup() {
    const recorded: Array<{ label: string; row: unknown }> = [];
    const s = setup({ recordTimeline: (label, row) => recorded.push({ label, row }) });
    const records: Array<((row: PluginTimelineRow) => void) | null> = [];
    const timeline = mock((record: ((row: PluginTimelineRow) => void) | null) => { records.push(record); });
    return { ...s, recorded, records, timeline };
  }

  it('lists hasTimeline', () => {
    const { plugins, register, timeline } = timelineSetup();
    register({ id: 'cart', label: 'Cart', panel: () => content(), timeline });
    register({ id: 'other', label: 'Other', panel: () => content() });
    expect(plugins.list().map((p) => [p.id, p.hasTimeline])).toEqual([['cart', true], ['other', false]]);
  });

  it('does not call timeline while not recording', () => {
    const { plugins, register, timeline } = timelineSetup();
    register({ id: 'cart', label: 'Cart', timeline });
    plugins.syncTimeline(false);
    expect(timeline).not.toHaveBeenCalled();
  });

  it('gives record on start, null on stop, and record rows carry the plugin label', () => {
    const { plugins, register, timeline, records, recorded } = timelineSetup();
    register({ id: 'cart', label: 'Cart', timeline });
    plugins.syncTimeline(true);
    expect(typeof records[0]).toBe('function');
    records[0]!({ title: 'Item added' });
    plugins.syncTimeline(true);
    expect(timeline).toHaveBeenCalledTimes(1);
    plugins.syncTimeline(false);
    expect(records[1]).toBeNull();
    expect(recorded).toEqual([{ label: 'Cart', row: { title: 'Item added' } }]);
  });

  it('ignores an old record after stop, restart or unregister', () => {
    const { plugins, register, send, records, recorded, timeline } = timelineSetup();
    register({ id: 'cart', label: 'Cart', timeline });
    plugins.syncTimeline(true);
    const first = records[0]!;
    plugins.syncTimeline(true, true);
    expect(records[1]).toBeNull();
    expect(typeof records[2]).toBe('function');
    first({ title: 'old' });
    expect(recorded).toEqual([]);
    send('aurelia-devtools-plugin-unregister', { id: 'cart' });
    expect(records[3]).toBeNull();
    records[2]!({ title: 'gone' });
    expect(recorded).toEqual([]);
    expect(timeline).toHaveBeenCalledTimes(4);
  });

  it('gives record to a plugin that registers while recording', () => {
    const { plugins, register, records } = timelineSetup();
    plugins.syncTimeline(true);
    const timeline = mock((record: unknown) => void records.push(record as never));
    register({ id: 'late', label: 'Late', timeline });
    expect(typeof records[0]).toBe('function');
    expect(timeline).toHaveBeenCalledTimes(1);
  });

  it('keeps recording when timeline throws', () => {
    const { plugins, register, records } = timelineSetup();
    register({ id: 'bad', label: 'Bad', timeline: () => { throw new Error('boom'); } });
    register({ id: 'good', label: 'Good', timeline: (record: unknown) => void records.push(record as never) });
    expect(() => plugins.syncTimeline(true)).not.toThrow();
    expect(typeof records[0]).toBe('function');
    expect(() => plugins.syncTimeline(false)).not.toThrow();
  });
});
