import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn, type Mock } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { PropertyList, convertEditedValue, applyPushedValue, parseNewValue, CHANGED_MARK_MS, heldRows, keepProperties } from '@/sidebar/components/property-list';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { SourceSites } from '@/sidebar/source-sites';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { IHighlightService } from '@/sidebar/highlight-service';
import { toProperties as stateProperties } from '@/sidebar/store-format';
import type { Property } from '@/shared/types';

const template = readFileSync(resolvePath(__dirname, '../src/sidebar/components/property-list.html'), 'utf8');
const PropertyListElement = CustomElement.define({ name: 'property-list', template }, PropertyList);

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    getExpandedValue: mock().mockResolvedValue(null),
    setPropertyById: mock().mockResolvedValue({ ok: true }),
    setPropertyPath: mock().mockResolvedValue({ ok: true }),
    addPropertyEntry: mock().mockResolvedValue({ ok: true }),
    deletePropertyEntry: mock().mockResolvedValue({ ok: true }),
    ...overrides,
  } as unknown as SidebarDebugHost;
}

function prop(overrides: Partial<Property>): Property {
  return { name: 'value', value: 1, type: 'number', ...overrides };
}

describe('convertEditedValue', () => {
  it('parses numbers and rejects garbage', () => {
    expect(convertEditedValue('number', '42')).toEqual({ applied: true, value: 42, type: 'number' });
    expect(convertEditedValue('number', '  ')).toEqual({ applied: false, type: 'number', error: 'Enter a number' });
    expect(convertEditedValue('number', 'abc')).toEqual({ applied: false, type: 'number', error: 'Enter a number' });
  });

  it('accepts NaN and the infinities as numbers', () => {
    expect(convertEditedValue('number', 'NaN')).toEqual({ applied: true, value: NaN, type: 'number' });
    expect(convertEditedValue('number', 'Infinity')).toEqual({ applied: true, value: Infinity, type: 'number' });
    expect(convertEditedValue('number', '-Infinity')).toEqual({ applied: true, value: -Infinity, type: 'number' });
  });

  it('parses booleans case-insensitively', () => {
    expect(convertEditedValue('boolean', 'TRUE')).toEqual({ applied: true, value: true, type: 'boolean' });
    expect(convertEditedValue('boolean', 'false')).toEqual({ applied: true, value: false, type: 'boolean' });
    expect(convertEditedValue('boolean', 'yes')).toEqual({ applied: false, type: 'boolean', error: 'Enter true or false' });
  });

  it('parses bigints', () => {
    expect(convertEditedValue('bigint', '9007199254740993')).toEqual({
      applied: true,
      value: BigInt('9007199254740993'),
      type: 'bigint',
    });
    expect(convertEditedValue('bigint', '1.5')).toEqual({ applied: false, type: 'bigint', error: 'Enter a whole number' });
    expect(convertEditedValue('bigint', '  ')).toEqual({ applied: false, type: 'bigint', error: 'Enter a whole number' });
  });

  it('keeps null and undefined on empty input and reads other text as a new value', () => {
    expect(convertEditedValue('null', '')).toEqual({ applied: true, value: null, type: 'null' });
    expect(convertEditedValue('undefined', '')).toEqual({ applied: true, value: undefined, type: 'undefined' });
    expect(convertEditedValue('undefined', 'undefined')).toEqual({ applied: true, value: undefined, type: 'undefined' });
    expect(convertEditedValue('null', 'text')).toEqual({ applied: true, value: 'text', type: 'string' });
    expect(convertEditedValue('null', '42')).toEqual({ applied: true, value: 42, type: 'number' });
    expect(convertEditedValue('undefined', 'true')).toEqual({ applied: true, value: true, type: 'boolean' });
    expect(convertEditedValue('null', '{"name":"Ann"}')).toEqual({ applied: true, value: { name: 'Ann' }, type: 'object' });
    expect(convertEditedValue('null', '[1]')).toEqual({ applied: true, value: [1], type: 'array' });
    expect(convertEditedValue('undefined', 'null')).toEqual({ applied: true, value: null, type: 'null' });
  });

  it('reads the words undefined and null as those values on either row, and quoted text as text', () => {
    expect(convertEditedValue('null', 'undefined')).toEqual({ applied: true, value: undefined, type: 'undefined' });
    expect(convertEditedValue('null', ' undefined ')).toEqual({ applied: true, value: undefined, type: 'undefined' });
    expect(convertEditedValue('undefined', 'null')).toEqual({ applied: true, value: null, type: 'null' });
    expect(convertEditedValue('null', 'null')).toEqual({ applied: true, value: null, type: 'null' });
    expect(convertEditedValue('null', '"undefined"')).toEqual({ applied: true, value: 'undefined', type: 'string' });
  });

  it('treats everything else as a string', () => {
    expect(convertEditedValue('string', 'hello')).toEqual({ applied: true, value: 'hello', type: 'string' });
    expect(convertEditedValue('object', 'hello')).toEqual({ applied: true, value: 'hello', type: 'string' });
  });
});

describe('PropertyList view model', () => {
  let list: PropertyList;
  let debugHost: ReturnType<typeof stubDebugHost>;

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = stubDebugHost();
    list = Object.create(PropertyList.prototype);
    list.properties = [];
    list.owner = null;
    list.editable = true;
    list.copyable = true;
    list.copiedProperty = null;
    (list as any).copiedTimer = null;
    (list as any).debugHost = debugHost;
    (list as any).lastRows = new Map();
    (list as any).mapEntries = new WeakSet();
    (list as any).announcer = new Announcer();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('sends a top-level edit through the setValue binding instead of the component id', async () => {
    const setValue = mock(async (_name: string, _value: unknown) => ({ error: 'read-only' }));
    list.setValue = setValue;
    list.owner = { instanceId: 'aui-4' } as any;
    (debugHost as any).setPropertyById = mock();
    const property = prop({ name: 'loggedIn', type: 'boolean', value: true, isEditing: true });
    list.commitEdit(property, 'false');
    expect(setValue.mock.calls).toEqual([['loggedIn', false]]);
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    expect(property.value).toBe(true);
    expect(property.editError).toBe('Could not set value: read-only');
  });

  it('displays functions without string quotes', () => {
    expect(list.displayValue('[Function]', 'function')).toBe('[Function]');
    expect(list.displayValue('text', 'string')).toBe('"text"');
  });

  it('shows hook previews of objects and arrays without string quotes', () => {
    expect(list.displayValue('User {name: "Ann"}', 'object')).toBe('User {name: "Ann"}');
    expect(list.displayValue('Array(2) [{…}, {…}]', 'array')).toBe('Array(2) [{…}, {…}]');
    expect(list.displayValue('Ann', 'context-string')).toBe('"Ann"');
  });

  it('exposes flattened rows', () => {
    list.owner = { instanceId: 'aui-1' } as any;
    list.properties = [
      prop({ name: 'a' }),
      prop({ name: 'b', isExpanded: true, expandedValue: { properties: [prop({ name: 'child' })] } }),
    ];
    expect(list.rows.map((r) => `${r.property.name}@${r.depth}`)).toEqual(['a@0', 'b@0', 'child@1']);
    expect(list.rows.every((r) => r.editable)).toBe(true);
    list.editable = false;
    expect(list.rows.some((r) => r.editable)).toBe(false);
  });

  it('only allows editing primitive or explicitly editable properties', () => {
    expect(list.canEdit(prop({ type: 'string' }))).toBe(true);
    expect(list.canEdit(prop({ type: 'object' }))).toBe(false);
    expect(list.canEdit(prop({ type: 'object', canEdit: true }))).toBe(true);
    list.editable = false;
    expect(list.canEdit(prop({ type: 'string' }))).toBe(false);
  });

  it('beginEdit marks editable properties and ignores others', () => {
    const editable = prop({ type: 'string' });
    const locked = prop({ type: 'object' });
    list.beginEdit(editable);
    list.beginEdit(locked);
    expect(editable.isEditing).toBe(true);
    expect(locked.isEditing).toBeUndefined();
  });

  it('editorText shows raw text without quotes and opens null rows empty', () => {
    expect(list.editorText(prop({ value: 'hi', type: 'string' }))).toBe('hi');
    expect(list.editorText(prop({ value: 0, type: 'number' }))).toBe('0');
    expect(list.editorText(prop({ value: null, type: 'null' }))).toBe('');
    expect(list.editorText(prop({ value: undefined, type: 'undefined' }))).toBe('');
  });

  it('commitEdit applies the converted value and sends a nested edit by path', () => {
    list.owner = { instanceId: 'aui-4' } as any;
    const property = prop({ name: 'name', type: 'string', value: 'A', isEditing: true });

    const result = list.commitEdit(property, 'Ann', ['users', 0, 'name']);

    expect(result).toEqual({ applied: true, value: 'Ann' });
    expect(property.value).toBe('Ann');
    expect(property.isEditing).toBe(false);
    expect((debugHost as any).setPropertyPath.mock.calls).toEqual([['aui-4', ['users', 0, 'name'], 'Ann']]);
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
  });

  it('commitEdit keeps the row in edit with a message when conversion fails', () => {
    const property = prop({ value: 5, isEditing: true });

    const result = list.commitEdit(property, 'nope');

    expect(result.applied).toBe(false);
    expect(property.value).toBe(5);
    expect(property.isEditing).toBe(true);
    expect(property.editError).toBe('Could not set value: Enter a number');
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
  });

  it('cancelEdit clears an input message', () => {
    const property = prop({ value: 5, isEditing: true });
    list.commitEdit(property, 'nope');
    list.cancelEdit(property);
    expect(property.isEditing).toBe(false);
    expect(property.editError).toBeNull();
  });

  it('writes the parsed value of an edited null row', () => {
    list.owner = { instanceId: 'aui-4' } as any;
    const property = prop({ name: 'selectedUser', value: 'null', type: 'null', isEditing: true });
    list.commitEdit(property, '{"name":"Ann"}');
    expect((debugHost as any).setPropertyById.mock.calls).toEqual([['aui-4', 'selectedUser', { name: 'Ann' }]]);
  });

  it('does not write when a null row is left empty', () => {
    list.owner = { instanceId: 'aui-4' } as any;
    const property = prop({ name: 'selectedUser', value: 'null', type: 'null', isEditing: true });
    list.commitEdit(property, '');
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
    expect(property.isEditing).toBe(false);
  });

  it('commitEdit is a no-op after the edit was cancelled', () => {
    const property = prop({ value: 5, isEditing: true });
    list.cancelEdit(property);

    expect(list.commitEdit(property, '9')).toEqual({ applied: false });
    expect(property.value).toBe(5);
  });

  it('writes nothing when the editor closes with the text it opened with', () => {
    list.owner = { instanceId: 'aui-4' } as any;
    const property = prop({ name: 'selectedName', type: 'string', value: '', isEditing: false });
    applyPushedValue(property, null);
    expect(property.type).toBe('null');
    list.beginEdit(property);
    expect(list.commitEdit(property, list.editorText(property))).toEqual({ applied: false });
    expect(property.isEditing).toBe(false);
    const text = prop({ name: 'title', type: 'string', value: 'Ann', isEditing: true });
    list.commitEdit(text, 'Ann');
    expect(text.isEditing).toBe(false);
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
    text.isEditing = true;
    list.commitEdit(text, 'Bob');
    expect((debugHost as any).setPropertyById.mock.calls).toEqual([['aui-4', 'title', 'Bob']]);
  });

  it('rejects empty BigInt text with a message and writes nothing', () => {
    list.owner = { instanceId: 'aui-4' } as any;
    const property = prop({ name: 'big', type: 'bigint', value: '10n', isEditing: true });
    list.commitEdit(property, '');
    expect(property.editError).toBe('Could not set value: Enter a whole number');
    list.commitEdit(property, '1.5');
    expect(property.editError).toBe('Could not set value: Enter a whole number');
    expect((debugHost as any).setPropertyById).not.toHaveBeenCalled();
  });

  it('retypes null properties when text is entered', () => {
    const property = prop({ value: null, type: 'null', isEditing: true });
    list.commitEdit(property, 'text');
    expect(property.value).toBe('text');
    expect(property.type).toBe('string');
  });

  it('selects the existing text when the editor gains focus', () => {
    const select = mock();
    list.onEditorFocus({ target: { select } } as unknown as FocusEvent);
    expect(select).toHaveBeenCalled();
  });

  it('handles Enter and Escape in the editor', () => {
    const property = prop({ value: 1, isEditing: true });
    const target = { value: '3' } as HTMLInputElement;
    const enter = { key: 'Enter', target, preventDefault: mock() } as unknown as KeyboardEvent;
    list.onEditorKeydown(enter, property);
    expect(property.value).toBe(3);

    const other = prop({ value: 1, isEditing: true });
    const escape = { key: 'Escape', target, preventDefault: mock(), stopPropagation: mock() } as unknown as KeyboardEvent;
    list.onEditorKeydown(escape, other);
    expect(other.isEditing).toBe(false);
    expect(other.value).toBe(1);
  });

  it('toggleExpand collapses expanded rows and re-expands cached ones without a lookup', () => {
    const cached = prop({ canExpand: true, isExpanded: true, expandedValue: { properties: [] } });
    list.toggleExpand(cached);
    expect(cached.isExpanded).toBe(false);
    list.toggleExpand(cached);
    expect(cached.isExpanded).toBe(true);
    expect(debugHost.getExpandedValue).not.toHaveBeenCalled();
  });

  it('toggleExpand loads nested values from the page on first expansion', async () => {
    const expanded = { properties: [prop({ name: 'child' })] };
    (debugHost.getExpandedValue as Mock<any>).mockResolvedValue(expanded);
    const property = prop({ canExpand: true, debugId: 12 });

    list.toggleExpand(property);
    await Promise.resolve();

    expect(debugHost.getExpandedValue).toHaveBeenCalledWith(12);
    expect(property.expandedValue).toBe(expanded as any);
    expect(property.isExpanded).toBe(true);
  });

  it('toggleExpand opens the row through its new debug id when a refresh replaced the old one', async () => {
    const expanded = { properties: [prop({ name: 'name', value: 'Ann' })] };
    const old = prop({ name: 'user', type: 'object', canExpand: true, debugId: 5 });
    list.properties = [old];
    (debugHost.getExpandedValue as Mock<any>).mockImplementation(async (id: number) => {
      if (id === 5) list.properties = [prop({ name: 'user', type: 'object', canExpand: true, debugId: 9 })];
      return id === 9 ? expanded : null;
    });
    list.toggleExpand(old);
    for (let i = 0; i < 4; i++) await Promise.resolve();
    const now = list.properties[0];
    expect((debugHost.getExpandedValue as Mock<any>).mock.calls).toEqual([[5], [9]]);
    expect([now.isExpanded, now.expandedValue === (expanded as any)]).toEqual([true, true]);
    expect((list as any).announcer.message).toBe('');
  });

  it('toggleExpand opens the row that replaced the clicked one while its value loaded', async () => {
    const fresh = { properties: [prop({ name: 'name', value: 'Bo' })] };
    const old = prop({ name: 'user', type: 'object', canExpand: true, debugId: 5 });
    list.properties = [old];
    (debugHost.getExpandedValue as Mock<any>).mockImplementation(async (id: number) => {
      if (id === 5) list.properties = [prop({ name: 'user', type: 'object', canExpand: true, debugId: 9 })];
      return id === 9 ? fresh : { properties: [] };
    });
    list.toggleExpand(old);
    for (let i = 0; i < 4; i++) await Promise.resolve();
    const now = list.properties[0];
    expect((debugHost.getExpandedValue as Mock<any>).mock.calls).toEqual([[5], [9]]);
    expect([now.isExpanded, now.expandedValue === (fresh as any)]).toEqual([true, true]);
  });

  it('toggleExpand does not open a replacement row that can no longer expand', async () => {
    const old = prop({ name: 'user', type: 'object', canExpand: true, debugId: 5 });
    list.properties = [old];
    (debugHost.getExpandedValue as Mock<any>).mockImplementation(async () => {
      list.properties = [prop({ name: 'user', type: 'string', value: 'Ann' })];
      return { properties: [prop({ name: 'name', value: 'Bo' })] };
    });
    list.toggleExpand(old);
    for (let i = 0; i < 4; i++) await Promise.resolve();
    const now = list.properties[0];
    expect(debugHost.getExpandedValue).toHaveBeenCalledTimes(1);
    expect([now.isExpanded, now.expandedValue]).toEqual([undefined, undefined]);
    expect((list as any).announcer.message).toBe('Could not open user: it changed while loading. Click again.');
  });

  it('toggleExpand says the value changed when no row is at its path any more', async () => {
    const old = prop({ name: 'user', type: 'object', canExpand: true, debugId: 5 });
    list.properties = [old];
    (debugHost.getExpandedValue as Mock<any>).mockImplementation(async () => {
      list.properties = [];
      return null;
    });
    list.toggleExpand(old);
    for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(debugHost.getExpandedValue).toHaveBeenCalledTimes(1);
    expect(old.isExpanded).toBeFalsy();
    expect((list as any).announcer.message).toBe('Could not open user: it changed while loading. Click again.');
  });

  it('toggleExpand rereads a reopened value and keeps its child rows; without an answer it shows what was read before', async () => {
    const size = prop({ name: 'size', value: 1 });
    const expanded = { properties: [prop({ name: 'size', value: 2 })] };
    (debugHost.getExpandedValue as Mock<any>).mockResolvedValue(expanded);
    const order = prop({ type: 'object', canExpand: true, debugId: 30, isExpanded: false, expandedValue: { properties: [size] } });
    list.toggleExpand(order);
    await Promise.resolve();
    expect(debugHost.getExpandedValue).toHaveBeenCalledWith(30);
    expect([order.isExpanded, order.expandedValue!.properties[0] === size, size.value]).toEqual([true, true, 2]);

    list.toggleExpand(order);
    (debugHost.getExpandedValue as Mock<any>).mockResolvedValue(null);
    list.toggleExpand(order);
    await Promise.resolve();
    expect([order.isExpanded, (list as any).announcer.message]).toEqual([true, '']);
  });

  it('toggleExpand builds a closed row once when first opened, without asking the page', () => {
    const build = mock(() => [prop({ name: 'child' })]);
    const property = prop({ canExpand: true, expandedValue: { key: 'list', properties: [], build } });
    list.toggleExpand(property);
    list.toggleExpand(property);
    list.toggleExpand(property);
    expect(build).toHaveBeenCalledTimes(1);
    expect([property.isExpanded, property.expandedValue!.key, property.expandedValue!.properties.map((p) => p.name)]).toEqual([true, 'list', ['child']]);
    expect(debugHost.getExpandedValue).not.toHaveBeenCalled();
  });

  it('toggleExpand ignores rows that cannot expand', () => {
    const property = prop({ canExpand: false });
    list.toggleExpand(property);
    expect(property.isExpanded).toBeUndefined();
    expect(debugHost.getExpandedValue).not.toHaveBeenCalled();
  });

  it('copyValue writes to the clipboard and shows transient feedback', async () => {
    const writeText = mock().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const property = prop({ value: { a: 1 }, type: 'object' });
    const stop = mock();

    await list.copyValue(property, { stopPropagation: stop } as unknown as Event);

    expect(stop).toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith('{\n  "a": 1\n}');
    expect(list.copiedProperty === property).toBe(true);
    expect((list as any).announcer.message).toBe(`Copied ${property.name}`);
    jest.advanceTimersByTime(1500);
    expect(list.copiedProperty).toBeNull();
  });

  it('copyValue asks the hook for JSON of expandable rows', async () => {
    const writeText = mock().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    (debugHost as any).copyValue = mock().mockResolvedValue('{\n  "name": "Ann"\n}');
    const property = prop({ value: '{name: "Ann"}', type: 'object', canExpand: true, debugId: 7 });

    await list.copyValue(property);

    expect((debugHost as any).copyValue).toHaveBeenCalledWith(7);
    expect(writeText).toHaveBeenCalledWith('{\n  "name": "Ann"\n}');
    expect(list.copiedTitle).toBe('Copied');
  });

  it('copyValue falls back to the preview when the value cannot be serialised', async () => {
    const writeText = mock().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    (debugHost as any).copyValue = mock().mockResolvedValue(null);
    const property = prop({ value: '{name: "Ann"}', type: 'object', canExpand: true, debugId: 7 });

    await list.copyValue(property);

    expect(writeText).toHaveBeenCalledWith('{name: "Ann"}');
    expect(list.copiedTitle).toBe('Copied preview (value cannot be serialised)');
  });

  it('copyValue hides secret keys in page JSON, in object values and for a row named like a secret', async () => {
    const writeText = mock().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    (debugHost as any).copyValue = mock().mockResolvedValue('{\n  "user": "ann",\n  "password": "x"\n}');
    await list.copyValue(prop({ name: 'login', value: '{…}', type: 'object', canExpand: true, debugId: 7 }));
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({ user: 'ann', password: '[hidden]' });
    await list.copyValue(prop({ name: 'auth', value: { token: 't' }, type: 'object' }));
    expect(writeText.mock.calls[1][0]).toBe('{\n  "token": "[hidden]"\n}');
    await list.copyValue(prop({ name: 'apiKey', value: 'k', type: 'string' }));
    expect(writeText.mock.calls[2][0]).toBe('"[hidden]"');
    localStorage.setItem('au-devtools.hideKeys', '');
    await list.copyValue(prop({ name: 'apiKey', value: 'k', type: 'string' }));
    expect(writeText.mock.calls[3][0]).toBe('k');
    localStorage.removeItem('au-devtools.hideKeys');
  });

  it('copyValue says why the clipboard refused', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: mock().mockRejectedValue(new Error('denied')) }, configurable: true });
    const property = prop({ value: 'x', type: 'string' });
    await list.copyValue(property);
    expect([list.copiedProperty, property.editError]).toEqual([null, `Could not copy ${property.name}: denied`]);
  });
});

describe('PropertyList rendering', () => {
  it('expands prebuilt store state rows without calling the host', async () => {
    const host = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, stateProperties({ todos: [{ id: 1 }, { id: 2 }] }), false);
    await startPromise;
    (appHost.querySelector('.disclosure') as HTMLButtonElement).click();
    await tasksSettled();
    expect(appHost.querySelectorAll('.property-row')).toHaveLength(3);
    expect(host.getExpandedValue).not.toHaveBeenCalled();
    await stop(true);
  });


  function render(host: any, properties: Property[], editable = true, showUnbound = false) {
    class App {
      properties = properties;
      showUnbound = showUnbound;
      editable = editable;
      owner = { name: 'comp', key: 'comp', instanceId: 'aui-9', aliases: [], bindables: [], properties: [] };
    }
    return createFixture(
      '<property-list properties.bind="properties" owner.bind="owner" editable.bind="editable" show-unbound.bind="showUnbound"></property-list>',
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
  }

  it('renders a row per property with typed values', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [
      prop({ name: 'label', value: 'Hi', type: 'string' }),
      prop({ name: 'count', value: 3, type: 'number' }),
    ]);
    await startPromise;

    const rows = appHost.querySelectorAll('.property-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('.property-name')?.textContent).toBe('label');
    expect(rows[0].querySelector('.property-value')?.textContent?.trim()).toBe('"Hi"');
    expect(rows[0].querySelector('.property-value')?.classList.contains('type-string')).toBe(true);
    expect(rows[1].querySelector('.property-value')?.classList.contains('type-number')).toBe(true);

    await stop(true);
  });

  it('shows the binding mode of a bound bindable after its name', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [
      prop({ name: 'value', value: 1, type: 'number', bindingMode: 'twoWay' }),
      prop({ name: 'label', value: 'Hi', type: 'string' }),
    ]);
    await startPromise;

    const rows = appHost.querySelectorAll('.property-row');
    const mode = rows[0].querySelector('.binding-mode')!;
    expect(mode.textContent).toBe('twoWay');
    expect(mode.getAttribute('title')).toBe('twoWay: parent ⇄ component');
    expect(rows[1].querySelector('.binding-mode')).toBeNull();

    await stop(true);
  });

  it('says that no binding writes a bindable, but not in other lists', async () => {
    for (const [showUnbound, shown] of [[true, ['not bound', 'Default value or a plain attribute']], [false, [undefined, undefined]]] as const) {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'color', value: 'gold', type: 'string' })], true, showUnbound);
      await startPromise;
      const mode = appHost.querySelector('.binding-mode');
      expect([mode?.textContent, mode?.getAttribute('title')]).toEqual([...shown]);
      await stop(true);
    }
  });

  it('shows the default mode toView too', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'value', value: 1, type: 'number', bindingMode: 'toView' })]);
    await startPromise;

    const mode = appHost.querySelector('.binding-mode')!;
    expect([mode.textContent, mode.getAttribute('title')]).toEqual(['toView', 'toView: parent → component']);

    await stop(true);
  });

  it('the title of the name holds the mode, "not bound" and the accessor kind, below what it said before', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [
      prop({ name: 'value', value: 1, type: 'number', bindingMode: 'twoWay' }),
      prop({ name: 'color', value: 'gold', type: 'string' }),
      prop({ name: 'total', value: 3, type: 'number', bindingMode: 'fromView', observe: 'unread', tag: { text: 'get', title: 'Getter' } }),
    ], true, true);
    await startPromise;

    expect([...appHost.querySelectorAll('.property-name')].map((name) => name.getAttribute('title'))).toEqual([
      'value\ntwoWay: parent ⇄ component',
      'color\nnot bound (default value or a plain attribute)',
      "Not read by this component's view: changing total runs its change callback, if it has one, but updates nothing here.\nfromView: component → parent\nGetter",
    ]);

    await stop(true);
  });

  it('renders an object preview unquoted and keeps it out of the editor', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [
      prop({ name: 'owner', value: '{name: "User 6"}', type: 'object', canExpand: true }),
    ]);
    await startPromise;

    const value = appHost.querySelector('.property-value')!;
    expect(value.textContent?.trim()).toBe('{name: "User 6"}');
    value.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();
    expect(appHost.querySelector('.property-editor')).toBeNull();

    await stop(true);
  });

  it('re-renders nested rows when a property is expanded', async () => {
    const child = prop({ name: 'child', value: 'x', type: 'string' });
    const parent = prop({
      name: 'parent',
      value: {},
      type: 'object',
      canExpand: true,
      expandedValue: { properties: [child] },
    });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [parent]);
    await startPromise;

    expect(appHost.querySelectorAll('.property-row')).toHaveLength(1);

    (appHost.querySelector('.disclosure') as HTMLButtonElement).click();
    await tasksSettled();

    const rows = appHost.querySelectorAll('.property-row');
    expect(rows).toHaveLength(2);
    expect((rows[1] as HTMLElement).style.paddingLeft).toBe('12px');
    expect(rows[1].querySelector('.property-name')?.textContent).toBe('child');

    await stop(true);
  });

  it('reflects live value changes without re-creating rows', async () => {
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [property]);
    await startPromise;

    property.value = 99;
    await tasksSettled();

    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('99');
    await stop(true);
  });

  it('opens an editor on double click and commits on Enter', async () => {
    const host = stubDebugHost();
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, stop } = render(host, [property]);
    await startPromise;

    appHost.querySelector('.property-value')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();

    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    expect(editor).not.toBeNull();
    expect(editor.value).toBe('1');

    editor.value = '5';
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await tasksSettled();

    expect(property.value).toBe(5);
    expect((host as any).setPropertyById.mock.calls).toEqual([['aui-9', 'count', 5]]);
    expect(appHost.querySelector('.property-editor')).toBeNull();
    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('5');

    await stop(true);
  });

  it('opens an editor on a single click of an editable value, titled Click to edit', async () => {
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [property]);
    await startPromise;

    const value = appHost.querySelector<HTMLElement>('.property-value')!;
    expect(value.getAttribute('title')).toBe('Click to edit');
    value.click();
    await tasksSettled();
    expect((appHost.querySelector('.property-editor') as HTMLInputElement).value).toBe('1');
    await stop(true);
  });

  it('does not edit on a click of the key or the row gap', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count', value: 1, type: 'number' })]);
    await startPromise;

    appHost.querySelector<HTMLElement>('.property-name')!.click();
    appHost.querySelector<HTMLElement>('.property-row')!.click();
    await tasksSettled();
    expect(appHost.querySelector('.property-editor')).toBeNull();
    await stop(true);
  });

  it('titles a value that lists nothing with the reason', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'cache', value: 'WeakMap', type: 'object', title: 'Entries of a WeakMap cannot be listed.' })]);
    await startPromise;

    expect(appHost.querySelector('.property-value')!.getAttribute('title')).toBe('WeakMap\nEntries of a WeakMap cannot be listed.');
    await stop(true);
  });

  it('expands an object value on a single click without an editor', async () => {
    const owner = prop({ name: 'owner', value: '{…}', type: 'object', canExpand: true, expandedValue: { properties: [prop({ name: 'name', value: 'Ann', type: 'string' })] } });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [owner]);
    await startPromise;

    const value = appHost.querySelector<HTMLElement>('.property-value')!;
    expect(value.getAttribute('title')).toBe('{…}');
    value.click();
    await tasksSettled();
    expect(appHost.querySelectorAll('.property-row')).toHaveLength(2);
    expect(appHost.querySelector('.property-editor')).toBeNull();
    await stop(true);
  });

  it('does not open an editor when the list is read-only', async () => {
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [property], false);
    await startPromise;

    appHost.querySelector('.property-value')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();

    expect(appHost.querySelector('.property-editor')).toBeNull();
    await stop(true);
  });

  describe('name click', () => {
    const owner = () => prop({ name: 'owner', value: '{…}', type: 'object', canExpand: true, expandedValue: { properties: [prop({ name: 'name', value: 'Ann', type: 'string' })] } });
    const expanded = (appHost: HTMLElement) => appHost.querySelector('.disclosure')!.getAttribute('aria-expanded');
    const clickName = async (appHost: HTMLElement, index = 0) => {
      appHost.querySelectorAll<HTMLElement>('.property-name')[index].click();
      await tasksSettled();
    };

    afterEach(() => window.getSelection()?.removeAllRanges());

    it('toggles an object row like the arrow without an editor', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [owner()]);
      await startPromise;

      await clickName(appHost);
      expect(expanded(appHost)).toBe('true');
      expect(appHost.querySelectorAll('.property-row')).toHaveLength(2);
      expect(appHost.querySelector('.property-editor')).toBeNull();
      await clickName(appHost);
      expect(expanded(appHost)).toBe('false');
      expect(appHost.querySelectorAll('.property-row')).toHaveLength(1);
      await stop(true);
    });

    it('does nothing on the name of an editable primitive row and still edits on the value', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'label', value: 'Hi', type: 'string' })]);
      await startPromise;

      await clickName(appHost);
      expect(appHost.querySelector('.property-editor')).toBeNull();
      expect(appHost.querySelectorAll('.property-row')).toHaveLength(1);
      appHost.querySelector<HTMLElement>('.property-value')!.click();
      await tasksSettled();
      expect(appHost.querySelector('.property-editor')).not.toBeNull();
      await stop(true);
    });

    it('toggles a group row', async () => {
      const items = [prop({ name: '0', value: 0 })];
      const list = prop({
        name: 'items', type: 'array', value: 'Array(250)', canExpand: true, debugId: 1, isExpanded: true,
        expandedValue: { properties: [prop({ name: '[0 … 99]', type: 'group', groupOf: 'array', value: '', canExpand: true, canEdit: false, debugId: 2, expandedValue: { properties: items } })] },
      });
      const { appHost, startPromise, stop } = render(stubDebugHost(), [list]);
      await startPromise;

      await clickName(appHost, 1);
      expect(appHost.querySelectorAll('.disclosure')[1].getAttribute('aria-expanded')).toBe('true');
      expect(appHost.querySelectorAll('.property-row')).toHaveLength(3);
      await stop(true);
    });

    it('does not toggle when the click ends a text selection in the name', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [owner()]);
      await startPromise;

      const name = appHost.querySelector<HTMLElement>('.property-name')!;
      const range = document.createRange();
      range.selectNodeContents(name);
      window.getSelection()!.addRange(range);
      await clickName(appHost);
      expect(expanded(appHost)).toBe('false');
      await stop(true);
    });

    it('marks only expandable names', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [owner(), prop({ name: 'label', value: 'Hi', type: 'string' })]);
      await startPromise;

      const names = appHost.querySelectorAll('.property-name');
      expect(names[0].classList.contains('expandable')).toBe(true);
      expect(names[1].classList.contains('expandable')).toBe(false);
      await stop(true);
    });
  });
});

describe('PropertyList live state', () => {
  const owner = { name: 'counter', key: 'counter', instanceId: 'aui-4', aliases: [], bindables: [], properties: [] };

  function render(host: any, properties: Property[]) {
    class App {
      properties = properties;
      owner = owner;
    }
    return createFixture(
      '<property-list properties.bind="properties" owner.bind="owner" editable.bind="true"></property-list>',
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
  }

  const rowsOf = (root: Element) => [...root.querySelectorAll('.property-row')] as HTMLElement[];
  async function key(target: Element, k: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    await tasksSettled();
  }

  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps every row element when one property changes, and the focus on it', async () => {
    const properties = Array.from({ length: 50 }, (_, i) => prop({ name: `p${i}`, value: i }));
    const { appHost, startPromise, stop } = render(stubDebugHost(), properties);
    await startPromise;
    rowsOf(appHost).forEach((row, i) => row.setAttribute('data-mark', String(i)));
    document.body.append(appHost);
    rowsOf(appHost)[7].focus();
    applyPushedValue(properties[7], 700);
    await tasksSettled();
    const rows = rowsOf(appHost);
    expect(rows).toHaveLength(50);
    expect(rows[7].querySelector('.property-value')!.textContent).toBe('700');
    expect(rows.map((row) => row.getAttribute('data-mark'))).toEqual(Array.from({ length: 50 }, (_, i) => String(i)));
    expect(document.activeElement?.getAttribute('data-mark')).toBe('7');
    rows[3].querySelector('.property-value')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();
    expect(rowsOf(appHost)[3].querySelector<HTMLInputElement>('.property-editor')?.getAttribute('aria-label')).toBe('Edit p3');
    expect(rowsOf(appHost)[3].getAttribute('data-mark')).toBe('3');
    await stop(true);
  });

  it('marks a pushed value as changed for 600 ms', () => {
    jest.useFakeTimers();
    const property = prop({ value: 3 });
    applyPushedValue(property, 4);
    expect(property.value).toBe(4);
    expect(property.isChanged).toBe(true);
    jest.advanceTimersByTime(CHANGED_MARK_MS - 1);
    expect(property.isChanged).toBe(true);
    jest.advanceTimersByTime(1);
    expect(property.isChanged).toBe(false);
  });

  it('sets the type of a pushed primitive and keeps it for objects and sanitized text', () => {
    const text = prop({ type: 'string', value: 'a' });
    applyPushedValue(text, 42);
    expect(text.type).toBe('number');
    applyPushedValue(text, undefined);
    expect(text.type).toBe('undefined');
    applyPushedValue(text, 'b');
    expect(text.type).toBe('string');
    const big = prop({ type: 'bigint', value: '1n' });
    applyPushedValue(big, '2n');
    expect(big.type).toBe('bigint');
    const object = prop({ type: 'object', value: '{…}' });
    applyPushedValue(object, { a: 1 });
    expect(object.type).toBe('object');
    applyPushedValue(object, null);
    expect(object.type).toBe('null');
  });

  it('holds a push during an edit and applies it on cancel', () => {
    const property = prop({ value: 3, isEditing: true });
    applyPushedValue(property, 9);
    expect(property.value).toBe(3);
    const list: PropertyList = Object.create(PropertyList.prototype);
    list.cancelEdit(property);
    expect(property.value).toBe(9);
  });

  it('moves focus with Up/Down, edits with Enter and F2, and refocuses the row on Escape', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
    await startPromise;
    document.body.appendChild(appHost);
    const [a, b] = rowsOf(appHost);
    expect([a.tabIndex, b.tabIndex]).toEqual([0, -1]);

    a.focus();
    await key(a, 'ArrowDown');
    expect(document.activeElement).toBe(b);
    await key(b, 'ArrowUp');
    expect(document.activeElement).toBe(a);

    await key(a, 'F2');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    expect(editor).not.toBeNull();
    await key(editor, 'Escape');
    expect(appHost.querySelector('.property-editor')).toBeNull();
    expect(document.activeElement).toBe(rowsOf(appHost)[0]);

    await key(rowsOf(appHost)[0], 'Enter');
    expect(appHost.querySelector('.property-editor')).not.toBeNull();
    await stop(true);
  });

  it('opens the editor with the value of the page, not with text left by the last edit', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count', value: 0 })]);
    await startPromise;
    document.body.appendChild(appHost);
    const open = async () => {
      await key(rowsOf(appHost)[0], 'Enter');
      return appHost.querySelector('.property-editor') as HTMLInputElement;
    };
    const editor = await open();
    editor.value = '77';
    await key(editor, 'Escape');
    expect((await open()).value).toBe('0');
    await stop(true);
  });

  it('sends a keyboard edit through setPropertyById and shows it pending until confirmed', async () => {
    let resolveSet!: (r: unknown) => void;
    const host = stubDebugHost({ setPropertyById: mock(() => new Promise((r) => (resolveSet = r))) });
    const property = prop({ name: 'value', value: 3 });
    const { appHost, startPromise, stop } = render(host, [property]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '42';
    await key(editor, 'Enter');

    expect((host as any).setPropertyById.mock.calls).toEqual([['aui-4', 'value', 42]]);
    expect((host as any).setPropertyPath).not.toHaveBeenCalled();
    expect(rowsOf(appHost)[0].classList.contains('pending')).toBe(true);
    resolveSet({ ok: true });
    await tasksSettled();
    await tasksSettled();
    expect(rowsOf(appHost)[0].classList.contains('pending')).toBe(false);
    expect(appHost.querySelector('.property-value')!.textContent!.trim()).toBe('42');
    await stop(true);
  });

  it('keeps the editor open and shows an alert for text that is not a number', async () => {
    const host = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, [prop({ name: 'value', value: 3 })]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = 'abc';
    await key(editor, 'Enter');

    expect(host.setPropertyById).not.toHaveBeenCalled();
    expect((appHost.querySelector('.property-editor') as HTMLInputElement).value).toBe('abc');
    expect(appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('Could not set value: Enter a number');
    await stop(true);
  });

  it('shows an alert for a boolean row edited to text other than true or false', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'flag', value: true, type: 'boolean' })]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = 'yes';
    await key(editor, 'Enter');

    expect(appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('Could not set value: Enter true or false');
    await stop(true);
  });

  describe('boolean checkbox', () => {
    const open = async (value = true) => {
      const host = stubDebugHost();
      const property = prop({ name: 'active', value, type: 'boolean' });
      const { appHost, startPromise, stop } = render(host, [property, prop({ name: 'count', value: 3 })]);
      await startPromise;
      document.body.appendChild(appHost);
      expect(appHost.querySelectorAll('input').length).toBe(0);
      await key(rowsOf(appHost)[0], 'Enter');
      const field = appHost.querySelector('.property-editor') as HTMLInputElement;
      const box = appHost.querySelector('input[type="checkbox"]') as HTMLInputElement;
      return { host, property, appHost, field, box, stop, writes: () => (host as any).setPropertyById.mock.calls };
    };
    const blur = (from: Element, to: Element | null) => from.dispatchEvent(new FocusEvent('blur', { relatedTarget: to }));

    it('writes once and closes on the row when it is clicked, without the blur of the field committing first', async () => {
      const { property, appHost, field, box, stop, writes } = await open();
      expect([box.checked, box.getAttribute('aria-label')]).toEqual([true, 'active']);
      field.value = 'fal';
      blur(field, box);
      await tasksSettled();
      expect([writes(), property.isEditing, property.editError ?? null]).toEqual([[], true, null]);
      box.click();
      await tasksSettled();
      expect(writes()).toEqual([['aui-4', 'active', false]]);
      expect([property.value, property.isEditing]).toEqual([false, false]);
      expect(appHost.querySelectorAll('input').length).toBe(0);
      expect(document.activeElement?.getAttribute('class')).toContain('property-row');
      await stop(true);
    });

    it('shows false unchecked, and Escape on it closes without a write', async () => {
      const { property, field, box, stop, writes } = await open(false);
      expect(box.checked).toBe(false);
      blur(field, box);
      await key(box, 'Escape');
      expect([writes(), property.isEditing, property.value]).toEqual([[], false, false]);
      await stop(true);
    });

    it('commits the typed text when Enter is pressed on it or the focus leaves both', async () => {
      const first = await open();
      first.field.value = 'false';
      blur(first.field, first.box);
      await key(first.box, 'Enter');
      expect(first.writes()).toEqual([['aui-4', 'active', false]]);
      await first.stop(true);

      const second = await open();
      second.field.value = 'false';
      blur(second.field, second.box);
      blur(second.box, second.field);
      expect(second.writes()).toEqual([]);
      blur(second.box, second.appHost.querySelector('.row-action'));
      expect(second.writes()).toEqual([['aui-4', 'active', false]]);
      await second.stop(true);

      const host = stubDebugHost();
      const number = render(host, [prop({ name: 'count', value: 3 })]);
      await number.startPromise;
      await key(rowsOf(number.appHost)[0], 'Enter');
      const field = number.appHost.querySelector('.property-editor') as HTMLInputElement;
      field.value = '4';
      blur(field, number.appHost.querySelector('.row-action'));
      expect((host as any).setPropertyById.mock.calls).toEqual([['aui-4', 'count', 4]]);
      await number.stop(true);
    });

    it('stands only in the editor of a boolean', async () => {
      const { appHost, field, stop } = await open();
      await key(field, 'Escape');
      await key(rowsOf(appHost)[1], 'Enter');
      expect(appHost.querySelector('.property-editor')).not.toBeNull();
      expect(appHost.querySelector('input[type="checkbox"]')).toBeNull();
      await stop(true);
    });
  });

  it('shows what a null row accepts as its editor placeholder', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'user', value: 'null', type: 'null' }), prop({ name: 'count', value: 3 })]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector<HTMLInputElement>('.property-editor')!;
    expect([editor.value, editor.getAttribute('placeholder')]).toEqual(['', 'Number, true, false, null, text or JSON']);
    await key(editor, 'Escape');
    await key(rowsOf(appHost)[1], 'Enter');
    expect(appHost.querySelector('.property-editor')!.hasAttribute('placeholder')).toBe(false);
    await stop(true);
  });

  it('reverts and shows an alert when the edit fails', async () => {
    const host = stubDebugHost({ setPropertyById: mock().mockResolvedValue({ error: 'read-only' }) });
    const property = prop({ name: 'value', value: 3 });
    const { appHost, startPromise, stop } = render(host, [property]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '42';
    await key(editor, 'Enter');
    await tasksSettled();
    await tasksSettled();

    expect(appHost.querySelector('.property-value')!.textContent!.trim()).toBe('3');
    expect(appHost.querySelector('[role="alert"]')!.textContent).toContain('Could not set value: read-only');
    await stop(true);
  });

  describe('reopening a field', () => {
    const editor = (root: Element) => root.querySelector<HTMLInputElement>('.property-editor');
    const click = (row: Element) => row.querySelector('.property-value')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const press = (target: Element, k: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const focusedLabel = () => (document.activeElement as HTMLElement | null)?.getAttribute('aria-label');

    async function mount(host: any, properties: Property[]) {
      const fixture = render(host, properties);
      await fixture.startPromise;
      document.body.appendChild(fixture.appHost);
      return fixture;
    }

    it('keeps the field open when the same value is clicked right after Escape, and keeps Escape from the DevTools key forwarder', async () => {
      const { appHost, stop } = await mount(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
      const forwarded: string[] = [];
      const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
      document.addEventListener('keydown', forwarder);
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      press(editor(appHost)!, 'Escape');
      document.removeEventListener('keydown', forwarder);
      expect(forwarded).toEqual([]);
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      await tasksSettled();
      expect(editor(appHost)?.getAttribute('aria-label')).toBe('Edit a');
      expect(focusedLabel()).toBe('Edit a');
      await stop(true);
    });

    const focusedRowName = () => document.activeElement?.closest('.property-row')?.querySelector('.property-name')?.textContent?.trim() ?? document.activeElement?.tagName;

    it('focuses the edited row after Enter commits', async () => {
      const { appHost, stop } = await mount(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
      rowsOf(appHost)[1].focus();
      press(rowsOf(appHost)[1], 'Enter');
      await tasksSettled();
      editor(appHost)!.value = '5';
      press(editor(appHost)!, 'Enter');
      await tasksSettled();
      await tasksSettled();
      expect(focusedRowName()).toBe('b');
      await stop(true);
    });

    it('focuses the row with the edited name when the parent passes a new list after the commit', async () => {
      const fixture = await mount(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
      const { appHost, stop } = fixture;
      rowsOf(appHost)[1].focus();
      press(rowsOf(appHost)[1], 'Enter');
      await tasksSettled();
      editor(appHost)!.value = '5';
      press(editor(appHost)!, 'Enter');
      await tasksSettled();
      await tasksSettled();
      (fixture.component as any).properties = [prop({ name: 'a' }), prop({ name: 'b', value: 5 })];
      await tasksSettled();
      await tasksSettled();
      expect(focusedRowName()).toBe('b');
      await stop(true);
    });

    it('leaves focus alone when the user moved on before the new list arrives', async () => {
      const fixture = await mount(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
      const { appHost, stop } = fixture;
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      rowsOf(appHost)[1].focus();
      press(rowsOf(appHost)[1], 'Enter');
      await tasksSettled();
      editor(appHost)!.value = '5';
      press(editor(appHost)!, 'Enter');
      await tasksSettled();
      await tasksSettled();
      outside.focus();
      (fixture.component as any).properties = [prop({ name: 'a' }), prop({ name: 'b', value: 5 })];
      await tasksSettled();
      await tasksSettled();
      expect(document.activeElement === outside).toBe(true);
      outside.remove();
      await stop(true);
    });

    it('keeps another row\'s field open when it is clicked right after Escape', async () => {
      const { appHost, stop } = await mount(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      press(editor(appHost)!, 'Escape');
      click(rowsOf(appHost)[1]);
      await tasksSettled();
      await tasksSettled();
      expect(editor(appHost)?.getAttribute('aria-label')).toBe('Edit b');
      expect(focusedLabel()).toBe('Edit b');
      await stop(true);
    });

    it('keeps the typed text when the write resolves and its push arrives while the field is open again', async () => {
      let resolveSet!: (r: unknown) => void;
      const host = stubDebugHost({ setPropertyById: mock(() => new Promise((r) => (resolveSet = r))) });
      const property = prop({ name: 'value', value: 3 });
      const { appHost, stop } = await mount(host, [property]);
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      editor(appHost)!.value = '42';
      press(editor(appHost)!, 'Enter');
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      editor(appHost)!.value = '7';
      resolveSet({ ok: true });
      await tasksSettled();
      applyPushedValue(property, 42);
      await tasksSettled();
      expect(editor(appHost)?.value).toBe('7');
      expect(focusedLabel()).toBe('Edit value');
      press(editor(appHost)!, 'Enter');
      await tasksSettled();
      expect((host as any).setPropertyById.mock.calls).toEqual([['aui-4', 'value', 42], ['aui-4', 'value', 7]]);
      await stop(true);
    });

    it('keeps a date field open when the write resolves and its push arrives while it is open again', async () => {
      let resolveSet!: (r: unknown) => void;
      const host = stubDebugHost({ setDatePath: mock(() => new Promise((r) => (resolveSet = r))) });
      const property = prop({ name: 'createdAt', type: 'date', value: 'Date 2026-12-07T10:00:00.000Z', canEdit: true });
      const { appHost, stop } = await mount(host, [property]);
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      editor(appHost)!.value = '2026-12-08T11:00:00';
      editor(appHost)!.dispatchEvent(new Event('input', { bubbles: true }));
      press(editor(appHost)!, 'Enter');
      click(rowsOf(appHost)[0]);
      await tasksSettled();
      editor(appHost)!.value = '2026-12-09T11:00:00';
      editor(appHost)!.dispatchEvent(new Event('input', { bubbles: true }));
      resolveSet({ ok: true });
      await tasksSettled();
      applyPushedValue(property, 'Date 2026-12-08T10:00:00.000Z');
      await tasksSettled();
      expect(editor(appHost)?.value).toStartWith('2026-12-09T11:00');
      expect(focusedLabel()).toBe('Edit createdAt');
      press(editor(appHost)!, 'Enter');
      await tasksSettled();
      expect((host as any).setDatePath.mock.calls.map((call: unknown[]) => call[2])).toEqual([new Date('2026-12-08T11:00:00').getTime(), new Date('2026-12-09T11:00:00').getTime()]);
      await stop(true);
    });
  });
});

const menuButton = (root: Element, i = 0) => root.querySelectorAll<HTMLElement>('.property-row')[i]?.querySelector<HTMLButtonElement>('button[aria-label^="More actions for "]') ?? null;
const menuItems = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('[role="menu"] [role^="menuitem"]')];
const menuItem = (root: Element, name: string) => menuItems(root).find((item) => item.textContent!.trim() === name) ?? null;
const openMenu = async (root: Element, i = 0) => {
  menuButton(root, i)!.click();
  await tasksSettled();
};
const chooseFromMenu = async (root: Element, name: string, i = 0) => {
  await openMenu(root, i);
  menuItem(root, name)!.click();
  await tasksSettled();
};

describe('keepProperties', () => {
  const read = (rows: Record<string, unknown>) => Object.entries(rows).map(([name, value]) => prop({ name, value, type: typeof value as Property['type'] }));

  it('returns the same array and tells of no change when nothing changed', () => {
    const shown = read({ a: 1, b: 'x' });
    const changed = mock();
    expect(keepProperties(shown, read({ a: 1, b: 'x' }), new Set(), changed) === shown).toBe(true);
    expect(changed).not.toHaveBeenCalled();
  });

  it('keeps an open child list when the read brings none, and closes a row that is no object any more', () => {
    const child = prop({ name: 'n', value: 1 });
    const shown = [prop({ name: 'o', value: '{n: 1}', type: 'object', canExpand: true, isExpanded: true, expandedValue: { properties: [child] } })];
    keepProperties(shown, [prop({ name: 'o', value: '{n: 2}', type: 'object', canExpand: true })]);
    expect([shown[0].isExpanded, shown[0].expandedValue!.properties[0] === child]).toEqual([true, true]);
    keepProperties(shown, [prop({ name: 'o', value: 5 })]);
    expect([shown[0].isExpanded, shown[0].expandedValue, shown[0].value]).toEqual([false, undefined, 5]);
  });

  it('leaves held and pending rows, and an edited child of a row the page dropped', () => {
    const [held, pending, free] = read({ held: 1, pending: 1, free: 1 });
    pending.isPending = true;
    keepProperties([held, pending, free], read({ held: 2, pending: 2, free: 2 }), new Set([held]));
    expect([held.value, pending.value, free.value]).toEqual([1, 1, 2]);
    const edited = [prop({ name: 'o', type: 'object', canExpand: true, isExpanded: true, expandedValue: { properties: [prop({ name: 'n', isEditing: true })] } })];
    expect(keepProperties(edited, read({ other: 1 })) === edited).toBe(true);
  });
});

describe('PropertyList log to console', () => {
  const owner = { name: 'counter', key: 'counter', instanceId: 'aui-4', aliases: [], bindables: [], properties: [] };

  function render(host: any, properties: Property[], attrs = 'loggable.bind="true"', extra: Record<string, unknown> = {}) {
    const announcer = new Announcer();
    class App {
      properties = properties;
      owner = owner;
      onDetached = mock();
      constructor() {
        Object.assign(this, extra);
      }
    }
    const fixture = createFixture(
      `<div console-detached.trigger="onDetached($event)"><property-list properties.bind="properties" owner.bind="owner" ${attrs}></property-list></div>`,
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    return Object.assign(fixture, { announcer });
  }

  const rowsOf = (root: Element) => [...root.querySelectorAll('.property-row')] as HTMLElement[];
  const settle = async () => {
    for (let i = 0; i < 3; i++) await tasksSettled();
  };
  const logVia = async (root: Element, i = 0) => {
    await chooseFromMenu(root, 'Log to console', i);
    await settle();
  };
  const altL = (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', altKey: true, bubbles: true, cancelable: true, ...init });
    window.dispatchEvent(event);
    return event;
  };
  const logged = () => mock().mockResolvedValue({ ok: true, found: true });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('has no More actions button when no action applies', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count' })], '');
    await startPromise;
    expect(menuButton(appHost)).toBeNull();
    expect([...appHost.querySelectorAll('.property-row button.row-action')].map((b) => b.getAttribute('aria-label'))).toEqual(['Copy count']);
    await stop(true);
  });

  it('offers Log to console in the row menu with its shortcut', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count' })]);
    await startPromise;
    const button = menuButton(appHost)!;
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('tabindex')).toBe('0');
    await openMenu(appHost);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(['Log to console']);
    expect(menuItem(appHost, 'Log to console')!.getAttribute('aria-keyshortcuts')).toBe('Alt+L');
    await stop(true);
  });

  it('holds the row of the open menu and the rows of a text selection', async () => {
    const properties = ['a', 'b', 'c'].map((name) => prop({ name, value: name, type: 'string' }));
    const { appHost, startPromise, stop } = render(stubDebugHost(), properties);
    await startPromise;
    document.body.append(appHost);
    const names = () => [...heldRows()].map((row) => row.name);
    expect(names()).toEqual([]);
    await openMenu(appHost, 1);
    expect(names()).toEqual(['b']);
    menuButton(appHost, 1)!.click();
    await tasksSettled();
    expect(names()).toEqual([]);
    const values = appHost.querySelectorAll('.property-value');
    getSelection()!.setBaseAndExtent(values[0], 0, values[1], 1);
    expect(names()).toEqual(['a', 'b']);
    getSelection()!.removeAllRanges();
    await stop(true);
    appHost.remove();
  });

  it('logs the owner component by row path with a <name> label, closes the menu and announces', async () => {
    const host = stubDebugHost({ logToConsole: logged() });
    const user = prop({
      name: 'user', value: {}, type: 'object', canExpand: true, isExpanded: true,
      expandedValue: { properties: [prop({ name: 'theme', value: 'dark', type: 'string' })] },
    });
    const { appHost, startPromise, stop, announcer } = render(host, [prop({ name: 'count' }), user]);
    await startPromise;

    await logVia(appHost, 0);
    expect((host as any).logToConsole.mock.calls[0]).toEqual([{ kind: 'component', componentId: 'aui-4' }, ['count'], 'counter.count']);
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(announcer.message).toBe('Logged count to console');

    await logVia(appHost, 2);
    expect((host as any).logToConsole.mock.calls[1]).toEqual([{ kind: 'component', componentId: 'aui-4' }, ['user', 'theme'], 'counter.user.theme']);
    await stop(true);
  });

  it('logs the live value of a row that no target names, and the shown text once the page dropped it', async () => {
    const logValue = logged();
    const logCopy = logged();
    const list = prop({ name: 'items', value: 'Array(200)', type: 'array', canExpand: true, isExpanded: true, debugId: 7, expandedValue: { properties: [prop({ name: '[0 … 99]', type: 'group', groupOf: 'array', debugId: 8, canExpand: true } as any)] } as any });
    const { appHost, startPromise, stop } = render(Object.assign(stubDebugHost(), { logValue, logCopy }), [list, prop({ name: 'count', value: 3, debugId: 9 })], 'loggable.bind="true" log-label="app"', { owner: null });
    await startPromise;
    document.body.append(appHost);
    for (const at of [0, 1]) {
      rowsOf(appHost)[at].focus();
      altL();
      await settle();
    }
    expect(logValue.mock.calls).toEqual([[7, 'app.items'], [7, 'app.items']]);
    logValue.mockResolvedValue({ ok: true, found: false });
    rowsOf(appHost)[2].focus();
    altL();
    await settle();
    expect([logValue.mock.calls[2], logCopy.mock.calls]).toEqual([[9, 'app.count'], [[3, 'app.count']]]);
    appHost.remove();
    await stop(true);
  });

  it('uses the bound target and label prefix', async () => {
    const host = stubDebugHost({ logToConsole: logged() });
    const target = { kind: 'store', name: 'default' };
    const { appHost, startPromise, stop } = render(host, [prop({ name: 'user' })], 'loggable.bind="true" log-target.bind="target" log-label="Store default › "', { target });
    await startPromise;
    await logVia(appHost);
    expect((host as any).logToConsole.mock.calls[0]).toEqual([target, ['user'], 'Store default › user']);
    await stop(true);
  });

  it('announces a value that no longer exists', async () => {
    const host = stubDebugHost({ logToConsole: mock().mockResolvedValue({ ok: true, found: false }) });
    const { appHost, startPromise, stop, announcer } = render(host, [prop({ name: 'count' })]);
    await startPromise;
    await logVia(appHost);
    expect(announcer.message).toBe('count no longer exists');
    await stop(true);
  });

  it('emits console-detached to the host for a detached component', async () => {
    const host = stubDebugHost({ logToConsole: mock().mockResolvedValue({ error: 'detached' }) });
    const { appHost, startPromise, stop, component } = render(host, [prop({ name: 'count' })]);
    await startPromise;
    await logVia(appHost);
    expect((component as any).onDetached).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  describe('row menu', () => {
    it('closes on Escape, returns focus to More actions and keeps Escape from the DevTools key forwarder', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      const forwarded = mock();
      document.addEventListener('keydown', forwarded);
      await openMenu(appHost);
      const item = menuItem(appHost, 'Log to console')!;
      expect(document.activeElement).toBe(item);
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      item.dispatchEvent(escape);
      await tasksSettled();
      expect(escape.defaultPrevented).toBe(true);
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      expect(document.activeElement?.getAttribute('aria-label')).toBe('More actions for count');
      document.removeEventListener('keydown', forwarded);
      expect(forwarded).not.toHaveBeenCalled();
      await stop(true);
    });

    it('moves between items with the arrow keys', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count' })], 'loggable.bind="true" editable.bind="true"');
      await startPromise;
      document.body.appendChild(appHost);
      await openMenu(appHost);
      const [edit, log] = menuItems(appHost);
      expect(document.activeElement).toBe(edit);
      edit.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(log);
      log.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(edit);
      await stop(true);
    });

    it('closes when focus leaves it and when the button is clicked again', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      await openMenu(appHost);
      menuItem(appHost, 'Log to console')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
      await tasksSettled();
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      await openMenu(appHost);
      await openMenu(appHost);
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      await stop(true);
    });

    it('starts editing from Edit value', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'count', value: 3 })], 'loggable.bind="true" editable.bind="true"');
      await startPromise;
      await chooseFromMenu(appHost, 'Edit value');
      expect((appHost.querySelector('.property-editor') as HTMLInputElement).value).toBe('3');
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      await stop(true);
    });

    it('leaves out Edit value on rows that cannot be edited and offers Add property on an object', async () => {
      const obj = prop({ name: 'obj', type: 'object', value: {}, canExpand: true });
      const { appHost, startPromise, stop } = render(stubDebugHost(), [obj], 'loggable.bind="true" editable.bind="true"');
      await startPromise;
      await openMenu(appHost);
      expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(['Log to console', 'Add property']);
      await stop(true);
    });
  });

  describe('Alt+L on a focused row', () => {
    it('logs the focused row and prevents the default', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'a' }), prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[1].focus();

      const event = altL();
      await settle();
      expect(event.defaultPrevented).toBe(true);
      expect((host as any).logToConsole.mock.calls).toEqual([[{ kind: 'component', componentId: 'aui-4' }, ['count'], 'counter.count']]);
      await stop(true);
    });

    it('keeps the key away from the DevTools keyboard forwarder on document', async () => {
      const forwarded: string[] = [];
      const forwarder = (event: KeyboardEvent) => forwarded.push(event.code);
      document.addEventListener('keydown', forwarder);
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'count' })]);
      try {
        await startPromise;
        document.body.appendChild(appHost);
        const row = rowsOf(appHost)[0];
        row.focus();
        row.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', altKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect((host as any).logToConsole).toHaveBeenCalledTimes(1);
        expect(forwarded).toEqual([]);
      } finally {
        document.removeEventListener('keydown', forwarder);
        await stop(true);
      }
    });

    it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }])('ignores %o', async (mods) => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].focus();
      expect(altL(mods).defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await stop(true);
    });

    it('does nothing while the row editor has focus', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'count' })], 'loggable.bind="true" editable.bind="true"');
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await settle();
      const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
      editor.focus();
      expect(altL().defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await stop(true);
    });

    it('acts only for its own rows', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const first = render(host, [prop({ name: 'mine' })]);
      const second = render(host, [prop({ name: 'other' })]);
      await first.startPromise;
      await second.startPromise;
      document.body.append(first.appHost, second.appHost);
      rowsOf(first.appHost)[0].focus();
      altL();
      await settle();
      expect((host as any).logToConsole.mock.calls.map((c: any[]) => c[2])).toEqual(['counter.mine']);
      await first.stop(true);
      await second.stop(true);
    });

    it('does nothing when the list is not loggable', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'count' })], '');
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].focus();
      expect(altL().defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await stop(true);
    });
  });

  describe('element values', () => {
    const element = () => prop({ name: 'panelEl', value: 'HTMLDivElement', type: 'node', canExpand: true, debugId: 12 });
    const valueHost = (revealValue = mock().mockResolvedValue(true)) => stubDebugHost({ highlightValue: mock().mockResolvedValue(true), highlight: mock().mockResolvedValue(true), revealValue });
    const hover = (row: HTMLElement, type: 'mouseenter' | 'mouseleave') => row.dispatchEvent(new MouseEvent(type));
    let frames: FrameRequestCallback[];
    const runFrame = () => frames.splice(0).forEach((cb) => cb(0));
    const evals = (host: any) => [...host.highlightValue.mock.calls.map(([id]: [number]) => ['value', id]), ...host.highlight.mock.calls.map(([id]: [string | null]) => ['component', id])];

    beforeEach(() => {
      frames = [];
      spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => (frames.push(cb), frames.length));
      spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => void (frames[id - 1] = () => {}));
    });

    afterEach(() => {
      localStorage.removeItem('au-devtools.hoverHighlight');
      mock.restore();
    });

    it('highlights the element while the pointer is over its row', async () => {
      const host = valueHost();
      const { appHost, startPromise, stop } = render(host, [element(), prop({ name: 'count' })], '');
      await startPromise;
      const [row, other] = rowsOf(appHost);
      hover(row, 'mouseenter');
      runFrame();
      expect(evals(host)).toEqual([['value', 12]]);
      hover(row, 'mouseleave');
      runFrame();
      expect(evals(host)).toEqual([['value', 12], ['component', null]]);
      hover(other, 'mouseenter');
      hover(other, 'mouseleave');
      runFrame();
      expect(evals(host)).toHaveLength(2);
      await stop(true);
    });

    it('sends at most one highlight per frame while the pointer crosses element rows', async () => {
      const host = valueHost();
      const { appHost, startPromise, stop } = render(host, [element(), prop({ name: 'otherEl', value: 'HTMLSpanElement', type: 'node', debugId: 13 })], '');
      await startPromise;
      const [a, b] = rowsOf(appHost);
      hover(a, 'mouseenter');
      hover(a, 'mouseleave');
      hover(b, 'mouseenter');
      runFrame();
      expect(evals(host)).toEqual([['value', 13]]);
      await stop(true);
    });

    it('restores the focused component box when the pointer leaves an element row', async () => {
      const host = valueHost();
      const { appHost, startPromise, stop, container } = render(host, [element()], '');
      await startPromise;
      container.get(IHighlightService).focus('aui-7');
      runFrame();
      hover(rowsOf(appHost)[0], 'mouseenter');
      runFrame();
      hover(rowsOf(appHost)[0], 'mouseleave');
      runFrame();
      expect(evals(host)).toEqual([['value', 12], ['component', 'aui-7'], ['component', 'aui-7']]);
      await stop(true);
    });

    it('does not highlight with Hover highlight off', async () => {
      localStorage.setItem('au-devtools.hoverHighlight', 'false');
      const host = valueHost();
      const { appHost, startPromise, stop } = render(host, [element()], '');
      await startPromise;
      hover(rowsOf(appHost)[0], 'mouseenter');
      hover(rowsOf(appHost)[0], 'mouseleave');
      runFrame();
      expect(evals(host)).toEqual([]);
      await stop(true);
    });

    it('clears the hover box before revealing the element', async () => {
      const revealValue = mock().mockResolvedValue(true);
      const host = valueHost(revealValue);
      const { appHost, startPromise, stop } = render(host, [element()]);
      await startPromise;
      hover(rowsOf(appHost)[0], 'mouseenter');
      runFrame();
      await chooseFromMenu(appHost, 'Reveal in Elements', 0);
      runFrame();
      expect(evals(host)).toEqual([['value', 12], ['component', null]]);
      expect(revealValue).toHaveBeenCalledTimes(1);
      await stop(true);
    });

    it('offers Reveal in Elements only on node rows with a value id, and announces the result', async () => {
      const revealValue = mock().mockResolvedValue(true);
      const host = valueHost(revealValue);
      const stored = prop({ name: 'fromStore', value: 'HTMLDivElement', type: 'node' });
      const { appHost, startPromise, stop, announcer } = render(host, [element(), prop({ name: 'count', type: 'string', value: 'a' }), stored]);
      await startPromise;
      await openMenu(appHost, 1);
      expect(menuItem(appHost, 'Reveal in Elements')).toBeNull();
      await openMenu(appHost, 2);
      expect(menuItem(appHost, 'Reveal in Elements')).toBeNull();
      await chooseFromMenu(appHost, 'Reveal in Elements', 0);
      await settle();
      expect(revealValue.mock.calls).toEqual([[12]]);
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      expect(announcer.message).toBe('Revealed panelEl in Elements');

      revealValue.mockResolvedValue(false);
      await chooseFromMenu(appHost, 'Reveal in Elements', 0);
      await settle();
      expect(announcer.message).toBe('panelEl is no longer on the page');

      revealValue.mockResolvedValue({ error: 'boom' });
      await chooseFromMenu(appHost, 'Reveal in Elements', 0);
      await settle();
      expect(announcer.message).toBe('Could not reveal panelEl: boom');
      await stop(true);
    });

    it('has a menu for an element row even when nothing else applies', async () => {
      const { appHost, startPromise, stop } = render(valueHost(), [element()], '');
      await startPromise;
      await openMenu(appHost);
      expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(['Reveal in Elements']);
      await stop(true);
    });
  });
});

describe('PropertyList watch and break', () => {
  const owner = { name: 'counter', key: 'counter', instanceId: 'aui-3', aliases: [], bindables: [], properties: [] };
  const watchHost = (result: any = (_i: string, _p: string, s: any) => Promise.resolve(s)) =>
    stubDebugHost({ setPropertyWatch: mock(result) }) as any;

  function render(host: any, properties: Property[], attrs = 'watchable.bind="true"') {
    const announcer = new Announcer();
    class App {
      properties = properties;
      owner = owner;
      detached = false;
    }
    const fixture = createFixture(
      `<property-list properties.bind="properties" owner.bind="owner" editable.bind="true" loggable.bind="true" detached.bind="detached" ${attrs}></property-list>`,
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    document.body.appendChild(fixture.appHost);
    return Object.assign(fixture, { announcer, app: fixture.component as App });
  }

  const value = () => prop({ name: 'value', value: 0, watchable: true, watch: null });
  const note = () => prop({ name: 'note', value: '', type: 'string', watchable: false, watchReason: 'getter', watch: null });
  const row = (root: Element, i = 0) => root.querySelectorAll<HTMLElement>('.property-row')[i];
  const badge = (root: Element, i = 0) => row(root, i).querySelector('.watch-badge')?.textContent?.trim() ?? null;
  const LOG = 'Log changes to console';
  const PAUSE = 'Pause when it changes';
  const checked = async (root: Element, name: string) => {
    await openMenu(root);
    const state = menuItem(root, name)!.getAttribute('aria-checked');
    menuButton(root)!.click();
    await tasksSettled();
    return state;
  };
  const press = async (target: Element, key: string, init: KeyboardEventInit = {}) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
    await tasksSettled();
  };
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await Promise.resolve();
      await tasksSettled();
    }
  };

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('row menu', () => {
    it('says what the row shows after Log changes to console', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value()]);
      await startPromise;
      await openMenu(appHost);
      expect(menuItem(appHost, LOG)!.title).toBe('From the next change on, the row also names the line that set the value.');
      await stop(true);
    });

    it('shows only Copy and More actions, and lists every action for an eligible row', async () => {
      const nested = prop({ name: 'inner', value: 1 });
      const obj = prop({ name: 'obj', type: 'object', value: {}, canExpand: true, isExpanded: true, watchable: true, watch: null, expandedValue: { properties: [nested] } });
      const { appHost, startPromise, stop } = render(watchHost(), [value(), obj]);
      await startPromise;

      const labels = [...row(appHost).querySelectorAll('button.row-action')].map((b) => b.getAttribute('aria-label'));
      expect(labels).toEqual(['Copy value', 'More actions for value']);
      expect(row(appHost).querySelectorAll('svg path[d^="M1 6s1.8"], svg path[d^="M1.5 3h6.5"]')).toHaveLength(0);
      await openMenu(appHost);
      expect(menuItems(appHost).map((item) => [item.textContent!.trim(), item.getAttribute('role')])).toEqual([
        ['Log to console', 'menuitem'],
        ['Edit value', 'menuitem'],
        [LOG, 'menuitemcheckbox'],
        [PAUSE, 'menuitemcheckbox'],
      ]);
      expect(menuItem(appHost, LOG)!.getAttribute('aria-checked')).toBe('false');
      expect(menuItem(appHost, LOG)!.getAttribute('aria-keyshortcuts')).toBe('W');
      expect(menuItem(appHost, PAUSE)!.getAttribute('aria-keyshortcuts')).toBe('B');
      menuButton(appHost)!.click();
      await tasksSettled();

      await openMenu(appHost, 2);
      expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(['Log to console', 'Edit value', 'Delete']);
      await stop(true);
    });

    it('leaves the watch items out without the watchable bindable, the row field, or an observed property', async () => {
      for (const [attrs, property] of [['', value()], ['watchable.bind="true"', prop({ name: 'plain' })], ['watchable.bind="true"', note()]] as const) {
        const fixture = render(watchHost(), [property], attrs);
        await fixture.startPromise;
        await openMenu(fixture.appHost);
        expect(menuItem(fixture.appHost, LOG)).toBeNull();
        expect(menuItem(fixture.appHost, PAUSE)).toBeNull();
        await fixture.stop(true);
      }
    });

    it('shows the active state as a badge that also describes the row', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: false } })]);
      await startPromise;
      expect(badge(appHost)).toBe('logs changes');
      const id = row(appHost).getAttribute('aria-describedby')!;
      expect(appHost.querySelector(`[id="${id}"]`)!.textContent!.trim()).toBe('logs changes');
      expect(await checked(appHost, LOG)).toBe('true');
      expect(await checked(appHost, PAUSE)).toBe('false');
      await stop(true);
    });

    it('names both states, and none while off', async () => {
      const both = render(watchHost(), [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: true } })]);
      await both.startPromise;
      expect(badge(both.appHost)).toBe('logs changes, pauses on change');
      await both.stop(true);

      const off = render(watchHost(), [value()]);
      await off.startPromise;
      expect(badge(off.appHost)).toBeNull();
      expect(row(off.appHost).hasAttribute('aria-describedby')).toBe(false);
      await off.stop(true);
    });
  });

  describe('the last writer', () => {
    const site = { url: 'http://localhost/assets/app.js', line: 1, column: 900 };
    const last = { from: '3', to: '1', fn: 'Basket.settle', site };
    const watched = (watch: object, extra: Partial<Property> = {}) => prop({ name: 'count', value: 1, watchable: true, watch: { log: true, break: false, last, ...watch }, ...extra });
    const siteHost = () => {
      const host = watchHost();
      host.sites = new SourceSites(async () => ({ file: { relative: 'src/voucher.ts' }, line: 16, column: 3 }) as any);
      host.openSourceSite = mock().mockResolvedValue({ ok: true, message: 'Opened src/voucher.ts:16 in Sources' });
      return host;
    };
    const link = (root: Element) => row(root).querySelector<HTMLButtonElement>('.watch-badge button');
    const shown = async (property: Property, attrs?: string) => {
      const host = siteHost();
      const fixture = render(host, [property], attrs);
      await fixture.startPromise;
      return Object.assign(fixture, { host });
    };

    it('names the file, then its line, and opens it', async () => {
      const { appHost, host, announcer, stop } = await shown(watched({}));
      expect(badge(appHost)).toBe('set from app.js');
      await settle();
      expect(badge(appHost)).toBe('set from voucher.ts:16');
      expect(link(appHost)!.title).toBe('3 → 1, Basket.settle. Also in the Console.');
      const id = row(appHost).getAttribute('aria-describedby')!;
      expect(appHost.querySelector(`[id="${id}"]`)!.textContent!.trim()).toBe('set from voucher.ts:16');
      link(appHost)!.click();
      await settle();
      expect(host.openSourceSite.mock.calls).toEqual([[site]]);
      expect(announcer.message).toBe('Opened src/voucher.ts:16 in Sources');
      await stop(true);
    });

    it('stands beside "pauses on change"', async () => {
      for (const [log, text] of [[true, 'set from voucher.ts:16, pauses on change'], [false, 'pauses on change, set from voucher.ts:16']] as const) {
        const { appHost, stop } = await shown(watched({ log, break: true }));
        await settle();
        expect(badge(appHost)).toBe(text);
        await stop(true);
      }
    });

    it('keeps the words around the link in elements of their own, so that they are cut before it (geometry: property-watch-devtools.spec.ts)', async () => {
      const { appHost, stop } = await shown(watched({ log: false, break: true }));
      await settle();
      const parts = [...row(appHost).querySelector('.watch-badge')!.children].map((part) => [part.tagName, part.textContent]);
      expect(parts).toEqual([['SPAN', 'pauses on change, '], ['BUTTON', 'set from voucher.ts:16']]);
      await stop(true);
    });

    it('says when it came through a binding, and leaves out a function without a name', async () => {
      for (const [write, title] of [
        [{ bound: true }, '3 → 1, Basket.settle, through a binding. Also in the Console.'],
        [{ fn: null }, '3 → 1. Also in the Console.'],
        [{ fn: 'HTMLButtonElement.<anonymous>' }, '3 → 1. Also in the Console.'],
      ] as const) {
        const { appHost, stop } = await shown(watched({ last: { ...last, ...write } }));
        expect(link(appHost)!.title).toBe(title);
        await stop(true);
      }
    });

    it('masks the values that Hide values covers', async () => {
      const user = prop({ name: 'session', type: 'object', value: {}, canExpand: true, isExpanded: true, expandedValue: { properties: [watched({})] } });
      const inside = await shown(user);
      expect(row(inside.appHost, 1).querySelector<HTMLElement>('.watch-badge button')!.title).toBe('[hidden] → [hidden], Basket.settle. Also in the Console.');
      await inside.stop(true);
      for (const [property, title] of [
        [watched({}, { name: 'token' }), '[hidden] → [hidden], Basket.settle. Also in the Console.'],
        [watched({ last: { ...last, from: 'null', to: '{name: "Ana", token: "abc"}' } }), 'null → [hidden], Basket.settle. Also in the Console.'],
        [watched({ last: { ...last, from: '"token: x"', to: '1' } }), '"token: x" → 1, Basket.settle. Also in the Console.'],
      ] as const) {
        const { appHost, stop } = await shown(property);
        expect(link(appHost)!.title).toBe(title);
        await stop(true);
      }
    });

    it('keeps it when Pause joins, and sends the page only what is on', async () => {
      const { appHost, host, stop } = await shown(watched({}));
      row(appHost).focus();
      await press(row(appHost), 'b');
      await settle();
      expect(host.setPropertyWatch.mock.calls).toEqual([['aui-3', 'count', { log: true, break: true }]]);
      expect(badge(appHost)).toBe('set from voucher.ts:16, pauses on change');
      await press(row(appHost), 'w');
      await settle();
      await press(row(appHost), 'b');
      await settle();
      expect(badge(appHost)).toBeNull();
      await press(row(appHost), 'w');
      await settle();
      expect(badge(appHost)).toBe('logs changes');
      await stop(true);
    });

    it('follows the next read, also when the value is the same again, and keeps the link in place', async () => {
      const { appHost, app, stop } = await shown(watched({}));
      await settle();
      const button = link(appHost)!;
      button.dataset.kept = 'yes';
      const read = (watch: object) => app.properties = keepProperties(app.properties, [watched(watch)]);
      read({ last: { ...last, from: '2' } });
      await settle();
      expect([link(appHost)!.title, link(appHost)!.dataset.kept]).toEqual(['2 → 1, Basket.settle. Also in the Console.', 'yes']);
      const before = app.properties[0].watch;
      read({ last: { ...last, from: '2' } });
      expect(app.properties[0].watch === before).toBe(true);
      read({ last: undefined });
      await settle();
      expect(badge(appHost)).toBe('logs changes');
      await stop(true);
    });

    it('goes with the component', async () => {
      const { appHost, app, stop } = await shown(watched({}));
      app.detached = true;
      await settle();
      expect(badge(appHost)).toBeNull();
      await stop(true);
    });
  });

  describe('nested rows', () => {
    const user = (inner: Property) => prop({ name: 'selectedUser', type: 'object', value: {}, canExpand: true, isExpanded: true, watchable: true, watch: null, expandedValue: { properties: [inner] } });

    it('watches a watchable nested row by its path and names the path', async () => {
      const host = watchHost();
      const { appHost, startPromise, announcer, stop } = render(host, [user(prop({ name: 'name', type: 'string', value: 'Ada', watchable: true, watch: null }))]);
      await startPromise;
      await openMenu(appHost, 1);
      menuItem(appHost, LOG)!.click();
      await settle();
      expect(host.setPropertyWatch.mock.calls).toEqual([['aui-3', ['selectedUser', 'name'], { log: true, break: false }]]);
      expect(badge(appHost, 1)).toBe('logs changes');
      expect(announcer.message).toBe('Watching counter.selectedUser.name. Changes are logged in the page console.');
      await stop(true);
    });

    it('takes W on a focused nested row', async () => {
      const host = watchHost();
      const { appHost, startPromise, stop } = render(host, [user(prop({ name: 'name', type: 'string', value: 'Ada', watchable: true, watch: null }))]);
      await startPromise;
      row(appHost, 1).focus();
      await press(row(appHost, 1), 'w');
      await settle();
      expect(host.setPropertyWatch.mock.calls.map((c: any[]) => c[1])).toEqual([['selectedUser', 'name']]);
      await stop(true);
    });

    it('leaves the watch items out under an array index', async () => {
      const list = prop({ name: 'items', type: 'array', value: [], canExpand: true, isExpanded: true, watchable: true, watch: null, expandedValue: { properties: [prop({ name: '0', value: 1, watchable: true, watch: null })] } });
      const { appHost, startPromise, stop } = render(watchHost(), [list]);
      await startPromise;
      await openMenu(appHost, 1);
      expect(menuItem(appHost, LOG)).toBeNull();
      await stop(true);
    });
  });

  describe('interaction', () => {
    it('is optimistic, then confirmed and announced', async () => {
      let answer!: (v: unknown) => void;
      const host = watchHost(() => new Promise((r) => { answer = r; }));
      const { appHost, startPromise, announcer, stop } = render(host, [value()]);
      await startPromise;

      await chooseFromMenu(appHost, LOG);
      expect(host.setPropertyWatch.mock.calls).toEqual([['aui-3', 'value', { log: true, break: false }]]);
      expect(badge(appHost)).toBe('logs changes');
      expect(appHost.querySelector('[role="menu"]')).toBeNull();

      answer({ log: true, break: false });
      await settle();
      expect(badge(appHost)).toBe('logs changes');
      expect(announcer.message).toBe('Watching counter.value. Changes are logged in the page console.');
      await stop(true);
    });

    it('says what Pause when it changes does in its title and keeps its name', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value()]);
      await startPromise;
      await openMenu(appHost);
      const item = menuItem(appHost, PAUSE)!;
      expect([item.textContent!.trim(), item.getAttribute('title'), item.getAttribute('aria-label')]).toEqual([PAUSE, 'Pauses in Sources; the call stack shows the code that set it', null]);
      await stop(true);
    });

    it('sends Break from Pause when it changes and checks the item', async () => {
      const host = watchHost();
      const { appHost, startPromise, announcer, stop } = render(host, [value()]);
      await startPromise;

      await chooseFromMenu(appHost, PAUSE);
      await settle();
      expect(host.setPropertyWatch.mock.calls).toEqual([['aui-3', 'value', { log: false, break: true }]]);
      expect(await checked(appHost, PAUSE)).toBe('true');
      expect(badge(appHost)).toBe('pauses on change');
      expect(announcer.message).toBe('Pause when it changes set for counter.value.');
      await stop(true);
    });

    it('announces Break on, Watch off and Break off', async () => {
      const host = watchHost();
      const { appHost, startPromise, announcer, stop } = render(host, [value()]);
      await startPromise;

      await chooseFromMenu(appHost, LOG);
      await settle();
      await chooseFromMenu(appHost, PAUSE);
      await settle();
      expect(announcer.message).toBe('Pause when it changes set for counter.value.');
      await chooseFromMenu(appHost, LOG);
      await settle();
      expect(announcer.message).toBe('Stopped watching counter.value.');
      await chooseFromMenu(appHost, PAUSE);
      await settle();
      expect(announcer.message).toBe('Pause when it changes removed from counter.value.');
      expect(host.setPropertyWatch.mock.calls.map((c: any[]) => c[2])).toEqual([
        { log: true, break: false },
        { log: true, break: true },
        { log: false, break: true },
        { log: false, break: false },
      ]);
      await stop(true);
    });

    it('reverts on error and Retry repeats the same pair', async () => {
      const host = watchHost(() => Promise.resolve({ error: 'value is not observed yet' }));
      const { appHost, startPromise, stop } = render(host, [value()]);
      await startPromise;

      await chooseFromMenu(appHost, LOG);
      await settle();
      expect(badge(appHost)).toBeNull();
      const alert = appHost.querySelector('.property-error[role="alert"]')!;
      expect(alert.textContent).toContain('Could not watch value: value is not observed yet');

      host.setPropertyWatch.mockImplementation((_i: string, _p: string, s: any) => Promise.resolve(s));
      (alert.querySelector('button') as HTMLButtonElement).click();
      await settle();
      expect(host.setPropertyWatch.mock.calls[1]).toEqual(['aui-3', 'value', { log: true, break: false }]);
      expect(badge(appHost)).toBe('logs changes');
      expect(appHost.querySelector('.property-error')).toBeNull();
      await stop(true);
    });

    it('reverts after 2 s without an answer', async () => {
      jest.useFakeTimers();
      const host = watchHost(() => new Promise(() => {}));
      const { appHost, startPromise, stop } = render(host, [value()]);
      await startPromise;

      await chooseFromMenu(appHost, LOG);
      jest.advanceTimersByTime(1999);
      await settle();
      expect(badge(appHost)).toBe('logs changes');
      jest.advanceTimersByTime(1);
      await settle();
      expect(badge(appHost)).toBeNull();
      expect(appHost.querySelector('.property-error')!.textContent).toContain('Could not watch value:');
      await stop(true);
    });
  });

  it('watches the value of a target that is no component, and says why a row has no watch', async () => {
    const host = watchHost();
    const { appHost, startPromise, announcer, stop } = render(host, [value(), note()], 'watchable.bind="true" owner.bind="null" watch-target.bind="{ id: \'service#root:0#SessionStore\', name: \'SessionStore\' }"');
    await startPromise;
    await press(row(appHost), 'b');
    await settle();
    expect(host.setPropertyWatch.mock.calls).toEqual([['service#root:0#SessionStore', 'value', { log: false, break: true }]]);
    expect(badge(appHost)).toBe('pauses on change');
    expect(announcer.message).toBe('Pause when it changes set for SessionStore.value.');
    await press(row(appHost, 1), 'w');
    await settle();
    expect(host.setPropertyWatch).toHaveBeenCalledTimes(1);
    expect(row(appHost, 1).querySelector('.property-name')!.getAttribute('title')).toBe('note is a getter that nothing observes. Its changes can be logged once a binding reads it.');
    await stop(true);
  });

  it('says why a value of a frozen object has no watch', async () => {
    const { appHost, startPromise, stop } = render(watchHost(), [prop({ name: 'max', value: 9, watchable: false, watchReason: 'fixed', watch: null })]);
    await startPromise;
    expect(row(appHost).querySelector('.property-name')!.getAttribute('title')).toBe('Changes of max cannot be logged: it is read-only, not enumerable or in a frozen object.');
    await openMenu(appHost);
    expect(menuItem(appHost, LOG)).toBeNull();
    await stop(true);
  });

  describe('a value that cannot be written', () => {
    const limits = (watchReason: Property['watchReason']) =>
      prop({ name: 'limits', type: 'object', value: '{max: 9}', canExpand: true, canEdit: false, isExpanded: true, expandedValue: { properties: [prop({ name: 'max', value: 9, canEdit: true, watchable: false, watchReason, watch: null })] } });
    const labels = (root: Element) => menuItems(root).map((item) => item.textContent!.trim());
    const editor = (root: Element) => !!root.querySelector('.property-editor');

    it('offers no Edit value and no Delete in a frozen object, by menu, key or click, and still says why it has no watch', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [limits('frozen')]);
      await startPromise;
      await openMenu(appHost, 1);
      expect(labels(appHost)).toEqual(['Log to console']);
      menuButton(appHost, 1)!.click();
      const cell = row(appHost, 1).querySelector<HTMLElement>('.property-value')!;
      expect([cell.classList.contains('editable'), cell.title]).toEqual([false, '9']);
      for (const key of ['F2', 'Enter']) await press(row(appHost, 1), key);
      cell.click();
      cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await settle();
      expect(editor(appHost)).toBe(false);
      expect(row(appHost, 1).querySelector('button[aria-label="Copy max"]') === null).toBe(false);
      expect(row(appHost, 1).querySelector('.property-name')!.getAttribute('title')).toBe('Changes of max cannot be logged: it is read-only, not enumerable or in a frozen object.');
      await stop(true);
    });

    it('keeps Edit value in a sealed object', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [limits('fixed')]);
      await startPromise;
      await openMenu(appHost, 1);
      expect(labels(appHost)).toEqual(['Log to console', 'Edit value', 'Delete']);
      menuButton(appHost, 1)!.click();
      await press(row(appHost, 1), 'F2');
      expect(editor(appHost)).toBe(true);
      await stop(true);
    });
  });

  describe('unavailable and detached', () => {
    it('ignores the keys on rows that cannot be watched', async () => {
      const host = watchHost();
      const { appHost, startPromise, stop } = render(host, [note()]);
      await startPromise;
      await press(row(appHost), 'w');
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await stop(true);
    });

    it('drops the badge and the watch items once detached', async () => {
      const host = watchHost();
      const { appHost, startPromise, app, stop } = render(host, [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: true } })]);
      await startPromise;

      app.detached = true;
      await tasksSettled();
      expect(badge(appHost)).toBeNull();
      await openMenu(appHost);
      expect(menuItem(appHost, LOG)).toBeNull();
      await press(row(appHost), 'w');
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await stop(true);
    });
  });

  describe('keyboard and accessibility', () => {
    it('toggles with W and B on a focused eligible row', async () => {
      const host = watchHost();
      const { appHost, startPromise, stop } = render(host, [value()]);
      await startPromise;

      expect(row(appHost).getAttribute('aria-keyshortcuts')).toBe('W B');
      await press(row(appHost), 'w');
      await settle();
      expect(badge(appHost)).toBe('logs changes');
      await press(row(appHost), 'b');
      await settle();
      expect(host.setPropertyWatch.mock.calls.map((c: any[]) => c[2])).toEqual([{ log: true, break: false }, { log: true, break: true }]);
      await stop(true);
    });

    it('ignores the keys with a modifier', async () => {
      const host = watchHost();
      const { appHost, startPromise, stop } = render(host, [value()]);
      await startPromise;

      for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
        await press(row(appHost), 'b', init);
        await press(row(appHost), 'w', init);
      }
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await stop(true);
    });

    it('lets the open editor take the key', async () => {
      const host = watchHost();
      const { appHost, startPromise, stop } = render(host, [prop({ name: 'label', value: 'a', type: 'string', watchable: true, watch: null })]);
      await startPromise;

      await press(row(appHost), 'Enter');
      const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
      const event = new KeyboardEvent('keydown', { key: 'w', bubbles: true, cancelable: true });
      editor.dispatchEvent(event);
      await settle();
      expect(event.defaultPrevented).toBe(false);
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await stop(true);
    });

    it('puts Copy and More actions of the focused row in the tab order', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value(), prop({ name: 'other', value: 1, watchable: true, watch: null })]);
      await startPromise;
      const tabindexes = (i: number) => [...row(appHost, i).querySelectorAll('button.row-action')].map((b) => b.getAttribute('tabindex'));
      expect([tabindexes(0), tabindexes(1)]).toEqual([['0', '0'], ['-1', '-1']]);
      row(appHost, 1).focus();
      await tasksSettled();
      expect([tabindexes(0), tabindexes(1)]).toEqual([['-1', '-1'], ['0', '0']]);
      await stop(true);
    });

    const focusedLabel = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim();

    for (const init of [{ key: 'F10', shiftKey: true }, { key: 'ContextMenu' }]) {
      it(`opens the menu with ${init.shiftKey ? 'Shift+' : ''}${init.key} on the focused row, focus on the first item`, async () => {
        const { appHost, startPromise, stop } = render(watchHost(), [value()]);
        await startPromise;
        row(appHost).focus();
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
        row(appHost).dispatchEvent(event);
        await tasksSettled();
        await tasksSettled();
        expect(event.defaultPrevented).toBe(true);
        expect(menuButton(appHost)!.getAttribute('aria-expanded')).toBe('true');
        expect(focusedLabel()).toBe('Log to console');
        await stop(true);
      });
    }

    describe('right-click', () => {
      const rightClick = async (target: Element) => {
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2 }));
        target.dispatchEvent(event);
        await tasksSettled();
        await tasksSettled();
        return event.defaultPrevented;
      };
      const text = (root: Element) => row(root).querySelector('.property-value')!;

      afterEach(() => window.getSelection()?.removeAllRanges());

      it('opens the menu of More actions, focus on its first item', async () => {
        const { appHost, startPromise, stop } = render(watchHost(), [value()]);
        await startPromise;
        await openMenu(appHost);
        const items = menuItems(appHost).map((item) => item.textContent!.trim());
        await openMenu(appHost);
        expect(appHost.querySelector('[role="menu"]')).toBeNull();
        expect(await rightClick(text(appHost))).toBe(true);
        expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(items);
        expect(menuButton(appHost)!.getAttribute('aria-expanded')).toBe('true');
        expect(focusedLabel()).toBe('Log to console');
        await stop(true);
      });

      it('keeps one open menu when the context-menu key also sends its event', async () => {
        const { appHost, startPromise, stop } = render(watchHost(), [value()]);
        await startPromise;
        await press(row(appHost), 'ContextMenu');
        await tasksSettled();
        expect(await rightClick(document.activeElement!)).toBe(true);
        expect(appHost.querySelectorAll('[role="menu"]')).toHaveLength(1);
        expect(focusedLabel()).toBe('Log to console');
        await stop(true);
      });

      it('leaves the native menu to an open editor, a link and a row without a menu', async () => {
        const { appHost, startPromise, stop } = render(watchHost(), [value()]);
        await startPromise;
        row(appHost).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await tasksSettled();
        expect(await rightClick(appHost.querySelector('.property-editor')!)).toBe(false);
        const link = row(appHost).appendChild(document.createElement('a'));
        link.href = '#';
        expect(await rightClick(link)).toBe(false);
        expect(appHost.querySelector('[role="menu"]')).toBeNull();
        await stop(true);
        const plain = render(watchHost(), [prop({ name: '[0 … 99]', value: '', type: 'group', canExpand: true })]);
        await plain.startPromise;
        expect(await rightClick(row(plain.appHost))).toBe(false);
        await plain.stop(true);
      });

      it('leaves the native menu to selected text, but not to a word the right-click itself selects', async () => {
        const { appHost, startPromise, stop } = render(watchHost(), [value()]);
        await startPromise;
        window.getSelection()!.selectAllChildren(text(appHost));
        expect(await rightClick(text(appHost))).toBe(false);
        expect(appHost.querySelector('[role="menu"]')).toBeNull();
        window.getSelection()!.removeAllRanges();
        text(appHost).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
        window.getSelection()!.selectAllChildren(text(appHost));
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        text(appHost).dispatchEvent(event);
        await tasksSettled();
        expect([event.defaultPrevented, !!appHost.querySelector('[role="menu"]')]).toEqual([true, true]);
        await stop(true);
      });
    });

    it('opens the menu with ArrowDown on More actions and moves with Home and End', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value()]);
      await startPromise;
      await press(menuButton(appHost)!, 'ArrowDown');
      await tasksSettled();
      expect(focusedLabel()).toBe('Log to console');
      await press(document.activeElement!, 'End');
      expect(focusedLabel()).toBe(PAUSE);
      await press(document.activeElement!, 'Home');
      expect(focusedLabel()).toBe('Log to console');
      await press(document.activeElement!, 'ArrowUp');
      expect(focusedLabel()).toBe(PAUSE);
      await stop(true);
    });

    it('closes on Tab and lets the browser move focus on from More actions', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value()]);
      await startPromise;
      await openMenu(appHost);
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(tab);
      await tasksSettled();
      expect(tab.defaultPrevented).toBe(false);
      expect(appHost.querySelector('[role="menu"]')).toBeNull();
      expect(focusedLabel()).toBe('More actions for value');
      await stop(true);
    });
  });

  describe('observe marks', () => {
    const NOT_OBSERVED = 'Not observed: changing note does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not observed.';
    const name = (root: Element, i = 0) => row(root, i).querySelector<HTMLElement>('.property-name')!;

    it('marks a property no binding reads with a dotted name, a title and a row description, and leaves the controls alone', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [value(), { ...note(), observe: 'none' }]);
      await startPromise;
      expect(name(appHost, 1).classList.contains('not-observed')).toBe(true);
      expect(name(appHost, 1).getAttribute('title')).toBe(NOT_OBSERVED);
      expect(row(appHost, 1).getAttribute('aria-description')).toBe(NOT_OBSERVED);
      expect(row(appHost, 1).querySelector('.property-value')!.textContent).toBe('""');
      expect(name(appHost).classList.contains('not-observed')).toBe(false);
      expect(name(appHost).getAttribute('title')).toBe('value');
      expect(row(appHost).hasAttribute('aria-description')).toBe(false);
      await stop(true);
    });

    it('tells an unread bindable or @observable field apart from a plain one, without the @observable advice', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [{ ...note(), observe: 'unread' }]);
      await startPromise;
      expect(name(appHost).classList.contains('not-observed')).toBe(true);
      expect(name(appHost).getAttribute('title')).toBe("Not read by this component's view: changing note runs its change callback, if it has one, but updates nothing here.");
      await stop(true);
    });

    it('gives the Aurelia 1 advice without @watch', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [{ ...note(), observe: 'none' }], 'watchable.bind="true" aurelia-version.bind="1"');
      await startPromise;
      expect(name(appHost).getAttribute('title')).toBe('Not observed: changing note does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not observed.');
      await stop(true);
    });

    it('does not name the mode twice when the sentence already says it', async () => {
      const { appHost, startPromise, stop } = render(watchHost(), [{ ...note(), observe: 'none', bindingMode: 'fromView' }], `watchable.bind="true" from-view-fields.bind="['note']"`);
      await startPromise;
      expect(name(appHost).getAttribute('title')).toBe('Written by the view (fromView); changing it in code updates nothing.');
      await stop(true);
    });

    it('leaves functions, DOM nodes, class instances and injected fields unmarked, and keeps plain data marked', async () => {
      const rows = [
        prop({ name: 'ea', value: 'EventAggregator {}', type: 'object', observe: 'none' }),
        prop({ name: 'noteEl', value: 'HTMLDivElement', type: 'node', observe: 'none' }),
        prop({ name: 'format', value: 'function format', type: 'function', observe: 'none' }),
        prop({ name: 'cache', value: 'LruCache {size: 3}', type: 'object', observe: 'none' }),
        prop({ name: 'router', value: '{…}', type: 'object', observe: 'none' }),
        prop({ name: 'settings', value: '{a: 1}', type: 'object', observe: 'none' }),
        prop({ name: 'items', value: 'Array(2) [1, 2]', type: 'array', observe: 'none' }),
        prop({ name: 'config', value: 'Config {}', type: 'object', observe: 'unread' }),
      ];
      const { appHost, startPromise, stop } = render(watchHost(), rows, `watchable.bind="true" injected-fields.bind="['router']"`);
      await startPromise;
      const marked = [...appHost.querySelectorAll('.property-row')].map((r) => [r.querySelector('.property-name')!.textContent!.trim(), r.querySelector('.property-name')!.classList.contains('not-observed'), r.hasAttribute('aria-description')]);
      expect(marked).toEqual([
        ['ea', false, false], ['noteEl', false, false], ['format', false, false], ['cache', false, false], ['router', false, false],
        ['settings', true, true], ['items', true, true], ['config', true, true],
      ]);
      await stop(true);
    });

    it('says a field bound only by fromView is written by the view, without the underline', async () => {
      const rows = [prop({ name: 'parity', value: 'even', type: 'string', observe: 'none' }), prop({ name: 'note', value: 'x', type: 'string', observe: 'none' })];
      const { appHost, startPromise, stop } = render(watchHost(), rows, `watchable.bind="true" from-view-fields.bind="['parity']"`);
      await startPromise;
      const names = [...appHost.querySelectorAll('.property-row .property-name')];
      expect(names.map((n) => [n.textContent!.trim(), n.classList.contains('not-observed')])).toEqual([['parity', false], ['note', true]]);
      expect(names[0].getAttribute('title')).toBe('Written by the view (fromView); changing it in code updates nothing.');
      expect(names[0].closest('.property-row')!.getAttribute('aria-description')).toBe('Written by the view (fromView); changing it in code updates nothing.');
      expect(names[1].getAttribute('title')).toStartWith('Not observed: changing note');
      await stop(true);
    });

    it('makes a marked name a button that explains it, also on a row that can open; other names and lists stay text', async () => {
      const rows = [value(), { ...note(), observe: 'none' as const }, prop({ name: 'settings', value: '{a: 1}', type: 'object', observe: 'none', canExpand: true, debugId: 7 })];
      const host = watchHost();
      const plain = render(host, rows);
      await plain.startPromise;
      expect([...plain.appHost.querySelectorAll('.property-name')].map((n) => n.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN']);
      await plain.stop(true);

      const { appHost, component, startPromise, stop } = render(host, rows, 'editable.bind="true" watchable.bind="true" explain.bind="explain"');
      const asked: string[] = [];
      Object.assign(component, { explain: (property: Property) => asked.push(property.name) });
      await startPromise;
      await tasksSettled();
      expect([...appHost.querySelectorAll('.property-name')].map((n) => n.tagName)).toEqual(['SPAN', 'BUTTON', 'BUTTON']);
      expect(name(appHost, 1).getAttribute('title')).toBe(NOT_OBSERVED);
      name(appHost).click();
      name(appHost, 1).click();
      name(appHost, 2).click();
      expect(asked).toEqual(['note', 'settings']);
      expect(rows[2].isExpanded).toBeFalsy();
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      name(appHost, 1).dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(false);
      row(appHost, 1).focus();
      await tasksSettled();
      expect([...appHost.querySelectorAll('button.property-name')].map((n) => n.getAttribute('tabindex'))).toEqual(['0', '-1']);
      await press(row(appHost, 1), 'Enter');
      expect(appHost.querySelectorAll('.property-editor')).toHaveLength(1);
      expect(asked).toHaveLength(2);
      await stop(true);
    });

    it('names the fix for a dirty-checked getter by Aurelia version', async () => {
      const total = () => prop({ name: 'total', value: 3, observe: 'dirty' });
      const v1 = render(watchHost(), [total()], 'watchable.bind="true" aurelia-version.bind="1"');
      await v1.startPromise;
      expect(name(v1.appHost).classList.contains('not-observed')).toBe(true);
      expect(name(v1.appHost).getAttribute('title')).toBe("Dirty-checked: Aurelia re-reads total every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change.");
      await v1.stop(true);
      const v2 = render(watchHost(), [total()], 'watchable.bind="true" aurelia-version.bind="2"');
      await v2.startPromise;
      expect(name(v2.appHost).getAttribute('title')).toBe('Dirty-checked: Aurelia cannot observe total (its getter is not configurable) and re-reads it on a timer.');
      await v2.stop(true);
    });
  });
});

describe('parseNewValue', () => {
  it('reads numbers, true, false, null and JSON, else keeps the text', () => {
    expect(parseNewValue('42')).toBe(42);
    expect(parseNewValue('true')).toBe(true);
    expect(parseNewValue('false')).toBe(false);
    expect(parseNewValue('null')).toBeNull();
    expect(parseNewValue('{"a":[1]}')).toEqual({ a: [1] });
    expect(parseNewValue('"7"')).toBe('7');
    expect(parseNewValue('Ann')).toBe('Ann');
    expect(parseNewValue('')).toBe('');
  });
});

describe('PropertyList deep editing', () => {
  const owner = { name: 'app', key: 'app', instanceId: 'aui-1', aliases: [], bindables: [], properties: [] };

  function users(): Property {
    return prop({
      name: 'users', type: 'array', value: 'Array(2)', canExpand: true, debugId: 1, isExpanded: true,
      expandedValue: {
        properties: [
          prop({ name: '0', type: 'object', value: '{…}', canExpand: true, debugId: 2, isExpanded: true, expandedValue: { properties: [prop({ name: 'name', type: 'string', value: 'A' })] } }),
          prop({ name: '1', type: 'object', value: '{…}', canExpand: true, debugId: 3 }),
        ],
      } as any,
    });
  }

  function render(host: any, properties: Property[], attrs = '') {
    class App {
      properties = properties;
      owner = owner;
      setValue = async () => ({ ok: true });
    }
    return createFixture(
      `<property-list properties.bind="properties" owner.bind="owner" editable.bind="true" ${attrs}></property-list>`,
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
  }

  const rowsOf = (root: Element) => [...root.querySelectorAll('.property-row')] as HTMLElement[];
  const rowName = (el: Element | null) => (el as HTMLElement | null)?.querySelector('.property-name')?.textContent ?? null;
  async function key(target: Element, k: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    await tasksSettled();
  }
  async function type(input: HTMLInputElement, text: string) {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await tasksSettled();
  }
  const field = (root: Element, label: string) => root.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);

  it('opens and closes a value with → and ←, and goes to its first child and back', async () => {
    const order = () => prop({ name: 'order', type: 'object', value: '{…}', canExpand: true, canEdit: false, expandedValue: { properties: [prop({ name: 'total' })] } });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [order(), prop({ name: 'last' })]);
    await startPromise;
    document.body.appendChild(appHost);
    const names = () => rowsOf(appHost).map(rowName);
    const at = () => rowName(document.activeElement);
    rowsOf(appHost)[0].focus();
    await key(document.activeElement!, 'ArrowLeft');
    expect([names(), at()]).toEqual([['order', 'last'], 'order']);
    await key(document.activeElement!, 'ArrowRight');
    expect([names(), at()]).toEqual([['order', 'total', 'last'], 'order']);
    await key(document.activeElement!, 'ArrowRight');
    expect(at()).toBe('total');
    await key(document.activeElement!, 'ArrowRight');
    expect(at()).toBe('total');
    await key(document.activeElement!, 'ArrowLeft');
    expect(at()).toBe('order');
    await key(document.activeElement!, 'ArrowLeft');
    expect(names()).toEqual(['order', 'last']);
    await stop(true);
  });

  it('opens and closes a value that cannot be edited with Enter, edits another, and leaves → to an open editor', async () => {
    const order = prop({ name: 'order', type: 'object', value: '{…}', canExpand: true, canEdit: false, expandedValue: { properties: [prop({ name: 'total' })] } });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [order]);
    await startPromise;
    await key(rowsOf(appHost)[0], 'F2');
    expect(rowsOf(appHost)).toHaveLength(1);
    await key(rowsOf(appHost)[0], 'Enter');
    expect(rowsOf(appHost)).toHaveLength(2);
    await key(rowsOf(appHost)[1], 'Enter');
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    appHost.querySelector('.property-editor')!.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(false);
    await key(rowsOf(appHost)[0], 'Enter');
    expect(rowsOf(appHost)).toHaveLength(1);
    await stop(true);
  });

  it('sends a nested Enter edit through setPropertyPath with the row path', async () => {
    const host: any = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await key(rowsOf(appHost)[2], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = 'Ann';
    await key(editor, 'Enter');
    expect(host.setPropertyPath.mock.calls).toEqual([['aui-1', ['users', 0, 'name'], 'Ann']]);
    expect(host.setPropertyById).not.toHaveBeenCalled();
    await stop(true);
  });

  it('offers Add item on an array, Add property and Delete on a nested object, Delete on a leaf', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [users()]);
    await startPromise;
    const labels = async (i: number) => {
      await openMenu(appHost, i);
      const names = menuItems(appHost).map((item) => item.textContent!.trim());
      menuButton(appHost, i)!.click();
      await tasksSettled();
      return names;
    };
    expect(await labels(0)).toEqual(['Add item']);
    expect(await labels(1)).toEqual(['Add property', 'Delete']);
    expect(await labels(2)).toEqual(['Edit value', 'Delete']);
    await stop(true);
  });

  it('offers no Add item on a typed array and no Delete on its items', async () => {
    const bytes = prop({
      name: 'bytes', type: 'array', value: 'Uint8Array(1)', canExpand: true, debugId: 1, isExpanded: true, fixedSize: true,
      expandedValue: { properties: [prop({ name: '0', type: 'number', value: 0, canEdit: true, debugId: 2 })] },
    });
    const { appHost, startPromise, stop } = render(stubDebugHost(), [bytes]);
    await startPromise;
    expect(menuButton(appHost, 0) === null).toBe(true);
    await openMenu(appHost, 1);
    expect(menuItems(appHost).map((item) => item.textContent!.trim())).toEqual(['Edit value']);
    await stop(true);
  });

  describe('frozen and sealed lists and objects', () => {
    const labels = async (root: Element, i: number) => {
      if (!menuButton(root, i)) return [];
      await openMenu(root, i);
      const names = menuItems(root).map((item) => item.textContent!.trim());
      menuButton(root, i)!.click();
      await tasksSettled();
      return names;
    };
    const item = () => prop({ name: '0', type: 'string', value: 'a', canEdit: true, debugId: 3 });
    const list = (fixedSize: Property['fixedSize'], children = [item()]) =>
      prop({ name: 'tags', type: 'array', value: 'Array(1)', canExpand: true, canEdit: false, debugId: 1, isExpanded: true, fixedSize, expandedValue: { properties: children } });

    it('offers nothing that a frozen array refuses, by menu, key or click', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [list('frozen')]);
      await startPromise;
      expect([await labels(appHost, 0), await labels(appHost, 1)]).toEqual([[], []]);
      const element = rowsOf(appHost)[1] as HTMLElement;
      const cell = element.querySelector<HTMLElement>('.property-value')!;
      expect(cell.classList.contains('editable')).toBe(false);
      for (const name of ['F2', 'Enter']) await key(element, name);
      cell.click();
      await tasksSettled();
      expect(!!appHost.querySelector('.property-editor')).toBe(false);
      expect(!!element.querySelector('button[aria-label="Copy 0"]')).toBe(true);
      await stop(true);
    });

    it('offers nothing on an item in a group of a long frozen array', async () => {
      const group = prop({ name: '[0 … 99]', type: 'group', value: '', groupOf: 'array', canExpand: true, canEdit: false, debugId: 2, isExpanded: true, fixedSize: 'frozen', expandedValue: { properties: [item()] } });
      const { appHost, startPromise, stop } = render(stubDebugHost(), [list('frozen', [group])]);
      await startPromise;
      expect([rowsOf(appHost).length, await labels(appHost, 2)]).toEqual([3, []]);
      await stop(true);
    });

    it('keeps Edit value on an item of a sealed array, without Delete and Add item', async () => {
      const { appHost, startPromise, stop } = render(stubDebugHost(), [list(true)]);
      await startPromise;
      expect([await labels(appHost, 0), await labels(appHost, 1)]).toEqual([[], ['Edit value']]);
      await stop(true);
    });

    it('offers no Add property on a frozen or sealed object', async () => {
      for (const fixedSize of ['frozen', true] as const) {
        const { appHost, startPromise, stop } = render(stubDebugHost(), [prop({ name: 'limits', type: 'object', value: '{…}', canExpand: true, canEdit: false, debugId: 1, fixedSize })]);
        await startPromise;
        expect(await labels(appHost, 0)).toEqual([]);
        await stop(true);
      }
    });

    it('takes the offers away when a later read says the array is frozen', async () => {
      const shown = [list(undefined)];
      const { appHost, startPromise, stop } = render(stubDebugHost(), shown);
      await startPromise;
      expect([await labels(appHost, 0), await labels(appHost, 1)]).toEqual([['Add item'], ['Edit value', 'Delete']]);
      keepProperties(shown, [list('frozen')]);
      await tasksSettled();
      expect([await labels(appHost, 0), await labels(appHost, 1)]).toEqual([[], []]);
      await stop(true);
    });
  });

  it('keeps nested rows read-only and offers no Add or Delete when the list writes through setValue', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [users()], 'set-value.bind="setValue"');
    await startPromise;
    expect(menuButton(appHost, 0)).toBeNull();
    expect(appHost.querySelectorAll('.property-value.editable')).toHaveLength(0);
    await stop(true);
  });

  it('adds an item on Enter, refreshes the array and returns focus to its row', async () => {
    const host: any = stubDebugHost({ getExpandedValue: mock().mockResolvedValue({ properties: [prop({ name: '0' }), prop({ name: '1' }), prop({ name: '2', value: 42 })] }) });
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await chooseFromMenu(appHost, 'Add item', 0);
    const input = field(appHost, 'New item value')!;
    expect(input.getAttribute('placeholder')).toBe('Number, true, false, null, text or JSON');
    expect(rowName(input.parentElement!.previousElementSibling)).toBe('1');
    await type(input, '42');
    await key(input, 'Enter');
    await tasksSettled();
    expect(host.addPropertyEntry.mock.calls).toEqual([['aui-1', ['users'], null, 42]]);
    expect(host.getExpandedValue.mock.calls).toEqual([[1]]);
    expect(field(appHost, 'New item value')).toBeNull();
    expect(rowsOf(appHost)).toHaveLength(4);
    expect(rowName(document.activeElement)).toBe('users');
    await stop(true);
  });

  it('cancels Add property on Escape and focuses the parent row', async () => {
    const host: any = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await chooseFromMenu(appHost, 'Add property', 1);
    expect(field(appHost, 'New property name')).not.toBeNull();
    expect(field(appHost, 'New property value')).not.toBeNull();
    await key(field(appHost, 'New property name')!, 'Escape');
    expect(field(appHost, 'New property name')).toBeNull();
    expect(host.addPropertyEntry).not.toHaveBeenCalled();
    expect(rowName(document.activeElement)).toBe('0');
    await stop(true);
  });

  it('shows the hook error of Add property on the parent row', async () => {
    const host: any = stubDebugHost({ addPropertyEntry: mock().mockResolvedValue({ error: 'A property named role already exists' }) });
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await chooseFromMenu(appHost, 'Add property', 1);
    await type(field(appHost, 'New property name')!, 'role');
    await type(field(appHost, 'New property value')!, 'admin');
    await key(field(appHost, 'New property value')!, 'Enter');
    await tasksSettled();
    expect(host.addPropertyEntry.mock.calls).toEqual([['aui-1', ['users', 0], 'role', 'admin']]);
    const alert = appHost.querySelector('[role="alert"]')!;
    expect(alert.textContent!.trim()).toBe('Could not set value: A property named role already exists');
    expect(rowName(alert.previousElementSibling)).toBe('0');
    await stop(true);
  });

  function collections(): Property[] {
    return [
      prop({
        name: 'roles', type: 'map', value: 'Map(1)', canExpand: true, debugId: 10, isExpanded: true,
        expandedValue: {
          properties: [
            prop({ name: 'size', type: 'number', value: 1, canEdit: false, debugId: 11 }),
            prop({
              name: '[0]', type: 'object', value: '"admin" => 2', canExpand: true, canEdit: false, debugId: 12, isExpanded: true,
              expandedValue: { properties: [prop({ name: 'key', type: 'string', value: 'admin', canEdit: false, debugId: 13 }), prop({ name: 'value', type: 'number', value: 2, debugId: 14 })] } as any,
            }),
          ],
        } as any,
      }),
      prop({
        name: 'tags', type: 'set', value: 'Set(1)', canExpand: true, debugId: 20, isExpanded: true,
        expandedValue: { properties: [prop({ name: 'size', type: 'number', value: 1, canEdit: false, debugId: 21 }), prop({ name: '[0]', type: 'string', value: 'x', canEdit: false, debugId: 22 })] } as any,
      }),
    ];
  }

  it('offers Add entry on a Map, Add item on a Set, Delete on entries and items, and edits only an entry value', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), collections());
    await startPromise;
    const labels = async (i: number) => {
      if (!menuButton(appHost, i)) return [];
      await openMenu(appHost, i);
      const names = menuItems(appHost).map((item) => item.textContent!.trim());
      menuButton(appHost, i)!.click();
      await tasksSettled();
      return names;
    };
    expect(rowsOf(appHost).map(rowName)).toEqual(['roles', 'size', '[0]', 'key', 'value', 'tags', 'size', '[0]']);
    expect(await labels(0)).toEqual(['Add entry']);
    expect(await labels(1)).toEqual([]);
    expect(await labels(2)).toEqual(['Delete']);
    expect(await labels(3)).toEqual([]);
    expect(await labels(4)).toEqual(['Edit value']);
    expect(await labels(5)).toEqual(['Add item']);
    expect(await labels(7)).toEqual(['Delete']);
    await stop(true);
  });

  it('sends an entry value edit and an entry or item delete with the entry path', async () => {
    const host: any = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, collections());
    await startPromise;
    await key(rowsOf(appHost)[4], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '5';
    await key(editor, 'Enter');
    await chooseFromMenu(appHost, 'Delete', 7);
    await tasksSettled();
    expect(host.setPropertyPath.mock.calls).toEqual([['aui-1', ['roles', { entry: 0, id: 12 }, 'value'], 5]]);
    expect(host.deletePropertyEntry.mock.calls).toEqual([['aui-1', ['tags', { entry: 0, id: 22 }]]]);
    await stop(true);
  });

  it('adds a Map entry with a parsed key and value, and asks for a key when it is blank', async () => {
    const host: any = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, collections());
    await startPromise;
    await chooseFromMenu(appHost, 'Add entry', 0);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('New entry key');
    await key(field(appHost, 'New entry key')!, 'Enter');
    await tasksSettled();
    expect(host.addPropertyEntry).not.toHaveBeenCalled();
    expect(appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('Could not set value: Enter an entry key');
    await chooseFromMenu(appHost, 'Add entry', 0);
    await type(field(appHost, 'New entry key')!, 'owner');
    await type(field(appHost, 'New entry value')!, '3');
    await key(field(appHost, 'New entry value')!, 'Enter');
    await tasksSettled();
    expect(host.addPropertyEntry.mock.calls).toEqual([['aui-1', ['roles'], 'owner', 3]]);
    await chooseFromMenu(appHost, 'Add item', 5);
    expect(field(appHost, 'New entry key')).toBeNull();
    await type(field(appHost, 'New item value')!, 'y');
    await key(field(appHost, 'New item value')!, 'Enter');
    await tasksSettled();
    expect(host.addPropertyEntry.mock.calls[1]).toEqual(['aui-1', ['tags'], null, 'y']);
    await stop(true);
  });

  it('opens Add property inside a Map entry after the last child row', async () => {
    const roles = collections()[0];
    const entry = roles.expandedValue!.properties[1];
    entry.expandedValue!.properties[1] = prop({ name: 'value', type: 'object', value: '{…}', canExpand: true, debugId: 15 });
    const host: any = stubDebugHost({ getExpandedValue: mock().mockResolvedValue({ properties: [prop({ name: 'a', debugId: 16 }), prop({ name: 'b', debugId: 17 })] }) });
    const { appHost, startPromise, stop } = render(host, [roles]);
    await startPromise;
    await chooseFromMenu(appHost, 'Add property', 4);
    await tasksSettled();
    expect(rowName(field(appHost, 'New property name')!.parentElement!.previousElementSibling)).toBe('b');
    await stop(true);
  });

  it('deletes an item without confirmation and refreshes its array', async () => {
    const host: any = stubDebugHost({ getExpandedValue: mock().mockResolvedValue({ properties: [prop({ name: '0', type: 'object', value: '{…}' })] }) });
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await chooseFromMenu(appHost, 'Delete', 3);
    await tasksSettled();
    expect(host.deletePropertyEntry.mock.calls).toEqual([['aui-1', ['users', 1]]]);
    expect(rowsOf(appHost).map(rowName)).toEqual(['users', '0']);
    await stop(true);
  });

  const valueText = (root: Element, i: number) => rowsOf(root)[i].querySelector('.property-value')!.textContent!.trim();

  it('reads the parent preview again after a delete', async () => {
    const host: any = stubDebugHost({ getExpandedValue: mock().mockResolvedValue({ properties: [prop({ name: '0', type: 'object', value: '{…}' })], preview: 'Array(1) [{…}]' }) });
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    await chooseFromMenu(appHost, 'Delete', 3);
    await tasksSettled();
    expect(valueText(appHost, 0)).toBe('Array(1) [{…}]');
    await stop(true);
  });

  it('keeps the parent preview when a delete fails', async () => {
    const host: any = stubDebugHost({ deletePropertyEntry: mock().mockResolvedValue({ error: 'This value cannot be changed here' }) });
    const { appHost, startPromise, stop } = render(host, [users()]);
    await startPromise;
    const before = valueText(appHost, 0);
    await chooseFromMenu(appHost, 'Delete', 3);
    await tasksSettled();
    expect(valueText(appHost, 0)).toBe(before);
    expect(appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('Could not set value: This value cannot be changed here');
    expect(host.getExpandedValue).not.toHaveBeenCalled();
    await stop(true);
  });

  function bigList(): Property {
    const items = Array.from({ length: 100 }, (_, i) => prop({ name: String(100 + i), value: 100 + i }));
    return prop({
      name: 'items', type: 'array', value: 'Array(250)', canExpand: true, debugId: 1, isExpanded: true,
      expandedValue: {
        properties: [
          prop({ name: '[0 … 99]', type: 'group', groupOf: 'array', value: '', canExpand: true, canEdit: false, debugId: 2 }),
          prop({ name: '[100 … 199]', type: 'group', groupOf: 'array', value: '', canExpand: true, canEdit: false, debugId: 3, isExpanded: true, expandedValue: { properties: items } }),
        ],
      },
    });
  }

  it('shows a group row with its name and title only', async () => {
    const { appHost, startPromise, stop } = render(stubDebugHost(), [bigList()], 'loggable.bind="true"');
    await startPromise;
    const group = rowsOf(appHost)[1];
    expect(rowName(group)).toBe('[0 … 99]');
    expect(group.querySelector('.property-name')!.getAttribute('title')).toBe('Items 0 to 99');
    expect(group.querySelector('.property-value')).toBeNull();
    expect(group.querySelector('.property-colon')).toBeNull();
    expect(group.querySelector('.row-action')).toBeNull();
    expect(group.querySelector('.disclosure')!.getAttribute('aria-label')).toBe('Toggle [0 … 99]');
    await stop(true);
  });

  it('edits an item inside a group with the path of the array item', async () => {
    const host: any = stubDebugHost();
    const { appHost, startPromise, stop } = render(host, [bigList()]);
    await startPromise;
    const row = rowsOf(appHost).find((el) => rowName(el) === '150')!;
    await key(row, 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '7';
    await key(editor, 'Enter');
    expect(host.setPropertyPath.mock.calls).toEqual([['aui-1', ['items', 150], 7]]);
    await stop(true);
  });
});
