import { describe, it, expect, beforeEach, afterEach, mock, jest, type Mock } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { PropertyList, convertEditedValue, applyPushedValue, CHANGED_MARK_MS } from '@/sidebar/components/property-list';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { toProperties as stateProperties } from '@/sidebar/store-format';
import type { Property } from '@/shared/types';

const template = readFileSync(resolvePath(__dirname, '../src/sidebar/components/property-list.html'), 'utf8');
const PropertyListElement = CustomElement.define({ name: 'property-list', template }, PropertyList);

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    updateValues: mock(),
    getExpandedValue: mock().mockResolvedValue(null),
    ...overrides,
  } as unknown as SidebarDebugHost;
}

function prop(overrides: Partial<Property>): Property {
  return { name: 'value', value: 1, type: 'number', ...overrides };
}

describe('convertEditedValue', () => {
  it('parses numbers and rejects garbage', () => {
    expect(convertEditedValue('number', '42')).toEqual({ applied: true, value: 42, type: 'number' });
    expect(convertEditedValue('number', '  ')).toEqual({ applied: false, type: 'number' });
    expect(convertEditedValue('number', 'abc')).toEqual({ applied: false, type: 'number' });
  });

  it('parses booleans case-insensitively', () => {
    expect(convertEditedValue('boolean', 'TRUE')).toEqual({ applied: true, value: true, type: 'boolean' });
    expect(convertEditedValue('boolean', 'false')).toEqual({ applied: true, value: false, type: 'boolean' });
    expect(convertEditedValue('boolean', 'yes')).toEqual({ applied: false, type: 'boolean' });
  });

  it('parses bigints', () => {
    expect(convertEditedValue('bigint', '9007199254740993')).toEqual({
      applied: true,
      value: BigInt('9007199254740993'),
      type: 'bigint',
    });
    expect(convertEditedValue('bigint', '1.5')).toEqual({ applied: false, type: 'bigint' });
  });

  it('keeps null and undefined unless text is entered', () => {
    expect(convertEditedValue('null', '')).toEqual({ applied: true, value: null, type: 'null' });
    expect(convertEditedValue('null', 'text')).toEqual({ applied: true, value: 'text', type: 'string' });
    expect(convertEditedValue('undefined', 'undefined')).toEqual({ applied: true, value: undefined, type: 'undefined' });
    expect(convertEditedValue('undefined', 'x')).toEqual({ applied: true, value: 'x', type: 'string' });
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
    expect(property.editError).toBe("Couldn't set value: read-only");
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
    list.properties = [
      prop({ name: 'a' }),
      prop({ name: 'b', isExpanded: true, expandedValue: { properties: [prop({ name: 'child' })] } as any }),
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

  it('editorText shows raw text without quotes', () => {
    expect(list.editorText(prop({ value: 'hi', type: 'string' }))).toBe('hi');
    expect(list.editorText(prop({ value: null, type: 'null' }))).toBe('null');
    expect(list.editorText(prop({ value: undefined, type: 'undefined' }))).toBe('undefined');
  });

  it('commitEdit applies the converted value and notifies the page', () => {
    const owner = { name: 'comp', key: 'comp', aliases: [], bindables: [], properties: [] };
    list.owner = owner;
    const property = prop({ isEditing: true });

    const result = list.commitEdit(property, '7');

    expect(result).toEqual({ applied: true, value: 7 });
    expect(property.value).toBe(7);
    expect(property.isEditing).toBe(false);
    expect(debugHost.updateValues).toHaveBeenCalledWith(owner, property);
  });

  it('commitEdit keeps the old value when conversion fails', () => {
    const property = prop({ value: 5, isEditing: true });

    const result = list.commitEdit(property, 'nope');

    expect(result.applied).toBe(false);
    expect(property.value).toBe(5);
    expect(property.isEditing).toBe(false);
    expect(debugHost.updateValues).not.toHaveBeenCalled();
  });

  it('commitEdit is a no-op after the edit was cancelled', () => {
    const property = prop({ value: 5, isEditing: true });
    list.cancelEdit(property);

    expect(list.commitEdit(property, '9')).toEqual({ applied: false });
    expect(property.value).toBe(5);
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
    const escape = { key: 'Escape', target, preventDefault: mock() } as unknown as KeyboardEvent;
    list.onEditorKeydown(escape, other);
    expect(other.isEditing).toBe(false);
    expect(other.value).toBe(1);
  });

  it('toggleExpand collapses expanded rows and re-expands cached ones without a lookup', () => {
    const cached = prop({ canExpand: true, isExpanded: true, expandedValue: { properties: [] } as any });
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
    expect(list.isCopied(property)).toBe(true);
    jest.advanceTimersByTime(1500);
    expect(list.isCopied(property)).toBe(false);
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

  it('copyValue swallows clipboard failures', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: mock().mockRejectedValue(new Error('denied')) }, configurable: true });
    const property = prop({ value: 'x', type: 'string' });
    await list.copyValue(property);
    expect(list.isCopied(property)).toBe(false);
  });
});

describe('PropertyList rendering', () => {
  it('expands prebuilt store state rows without calling the host', async () => {
    const host = stubDebugHost();
    const { appHost, startPromise, tearDown } = render(host, stateProperties({ todos: [{ id: 1 }, { id: 2 }] }), false);
    await startPromise;
    (appHost.querySelector('.disclosure') as HTMLButtonElement).click();
    await tasksSettled();
    expect(appHost.querySelectorAll('.property-row')).toHaveLength(3);
    expect(host.getExpandedValue).not.toHaveBeenCalled();
    expect(host.updateValues).not.toHaveBeenCalled();
    await tearDown();
  });


  function render(host: any, properties: Property[], editable = true) {
    class App {
      properties = properties;
      editable = editable;
      owner = { name: 'comp', key: 'comp', aliases: [], bindables: [], properties: [] };
    }
    return createFixture(
      '<property-list properties.bind="properties" owner.bind="owner" editable.bind="editable"></property-list>',
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
  }

  it('renders a row per property with typed values', async () => {
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [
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

    await tearDown();
  });

  it('renders an object preview unquoted and keeps it out of the editor', async () => {
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [
      prop({ name: 'owner', value: '{name: "User 6"}', type: 'object', canExpand: true }),
    ]);
    await startPromise;

    const value = appHost.querySelector('.property-value')!;
    expect(value.textContent?.trim()).toBe('{name: "User 6"}');
    value.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();
    expect(appHost.querySelector('.property-editor')).toBeNull();

    await tearDown();
  });

  it('re-renders nested rows when a property is expanded', async () => {
    const child = prop({ name: 'child', value: 'x', type: 'string' });
    const parent = prop({
      name: 'parent',
      value: {},
      type: 'object',
      canExpand: true,
      expandedValue: { properties: [child] } as any,
    });
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [parent]);
    await startPromise;

    expect(appHost.querySelectorAll('.property-row')).toHaveLength(1);

    (appHost.querySelector('.disclosure') as HTMLButtonElement).click();
    await tasksSettled();

    const rows = appHost.querySelectorAll('.property-row');
    expect(rows).toHaveLength(2);
    expect((rows[1] as HTMLElement).style.paddingLeft).toBe('12px');
    expect(rows[1].querySelector('.property-name')?.textContent).toBe('child');

    await tearDown();
  });

  it('reflects live value changes without re-creating rows', async () => {
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [property]);
    await startPromise;

    property.value = 99;
    await tasksSettled();

    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('99');
    await tearDown();
  });

  it('opens an editor on double click and commits on Enter', async () => {
    const host = stubDebugHost();
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, tearDown } = render(host, [property]);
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
    expect(host.updateValues).toHaveBeenCalled();
    expect(appHost.querySelector('.property-editor')).toBeNull();
    expect(appHost.querySelector('.property-value')?.textContent?.trim()).toBe('5');

    await tearDown();
  });

  it('does not open an editor when the list is read-only', async () => {
    const property = prop({ name: 'count', value: 1, type: 'number' });
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [property], false);
    await startPromise;

    appHost.querySelector('.property-value')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();

    expect(appHost.querySelector('.property-editor')).toBeNull();
    await tearDown();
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

  it('holds a push during an edit and applies it on cancel', () => {
    const property = prop({ value: 3, isEditing: true });
    applyPushedValue(property, 9);
    expect(property.value).toBe(3);
    const list: PropertyList = Object.create(PropertyList.prototype);
    list.cancelEdit(property);
    expect(property.value).toBe(9);
  });

  it('moves focus with Up/Down, edits with Enter and F2, and refocuses the row on Escape', async () => {
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [prop({ name: 'a' }), prop({ name: 'b' })]);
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
    await tearDown();
  });

  it('sends a keyboard edit through setPropertyById and shows it pending until confirmed', async () => {
    let resolveSet!: (r: unknown) => void;
    const host = stubDebugHost({ setPropertyById: mock(() => new Promise((r) => (resolveSet = r))) });
    const property = prop({ name: 'value', value: 3 });
    const { appHost, startPromise, tearDown } = render(host, [property]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '42';
    await key(editor, 'Enter');

    expect((host as any).setPropertyById.mock.calls).toEqual([['aui-4', 'value', 42]]);
    expect(host.updateValues).not.toHaveBeenCalled();
    expect(rowsOf(appHost)[0].classList.contains('pending')).toBe(true);
    resolveSet({ ok: true });
    await tasksSettled();
    await tasksSettled();
    expect(rowsOf(appHost)[0].classList.contains('pending')).toBe(false);
    expect(appHost.querySelector('.property-value')!.textContent!.trim()).toBe('42');
    await tearDown();
  });

  it('reverts and shows an alert when the edit fails', async () => {
    const host = stubDebugHost({ setPropertyById: mock().mockResolvedValue({ error: 'read-only' }) });
    const property = prop({ name: 'value', value: 3 });
    const { appHost, startPromise, tearDown } = render(host, [property]);
    await startPromise;

    await key(rowsOf(appHost)[0], 'Enter');
    const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
    editor.value = '42';
    await key(editor, 'Enter');
    await tasksSettled();
    await tasksSettled();

    expect(appHost.querySelector('.property-value')!.textContent!.trim()).toBe('3');
    expect(appHost.querySelector('[role="alert"]')!.textContent).toContain("Couldn't set value: read-only");
    await tearDown();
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

  const logButtons = (root: Element) => [...root.querySelectorAll('.log-action')] as HTMLButtonElement[];
  const rowsOf = (root: Element) => [...root.querySelectorAll('.property-row')] as HTMLElement[];
  const settle = async () => {
    for (let i = 0; i < 3; i++) await tasksSettled();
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

  it('has no log button unless loggable', async () => {
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [prop({ name: 'count' })], '');
    await startPromise;
    expect(logButtons(appHost)).toHaveLength(0);
    await tearDown();
  });

  it('gives each row a labelled log button without a tab stop', async () => {
    const { appHost, startPromise, tearDown } = render(stubDebugHost(), [prop({ name: 'count' })]);
    await startPromise;
    const [button] = logButtons(appHost);
    expect(button.getAttribute('aria-label')).toBe('Log count to console');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Alt+L');
    expect(button.getAttribute('tabindex')).toBe('-1');
    await tearDown();
  });

  it('logs the owner component by row path with a <name> label, confirms for 1.5 s and announces', async () => {
    jest.useFakeTimers();
    const host = stubDebugHost({ logToConsole: logged() });
    const user = prop({
      name: 'user', value: {}, type: 'object', canExpand: true, isExpanded: true,
      expandedValue: { properties: [prop({ name: 'theme', value: 'dark', type: 'string' })] } as any,
    });
    const { appHost, startPromise, tearDown, announcer } = render(host, [prop({ name: 'count' }), user]);
    await startPromise;

    logButtons(appHost)[0].click();
    await settle();
    expect((host as any).logToConsole.mock.calls[0]).toEqual([{ kind: 'component', componentId: 'aui-4' }, ['count'], '<counter>.count']);
    expect(logButtons(appHost)[0].classList.contains('confirmed')).toBe(true);
    expect(announcer.message).toBe('Logged count to console');

    jest.advanceTimersByTime(1500);
    await settle();
    expect(logButtons(appHost)[0].classList.contains('confirmed')).toBe(false);

    logButtons(appHost)[2].click();
    await settle();
    expect((host as any).logToConsole.mock.calls[1]).toEqual([{ kind: 'component', componentId: 'aui-4' }, ['user', 'theme'], '<counter>.user.theme']);
    await tearDown();
  });

  it('uses the bound target and label prefix', async () => {
    const host = stubDebugHost({ logToConsole: logged() });
    const target = { kind: 'store', name: 'default' };
    const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'user' })], 'loggable.bind="true" log-target.bind="target" log-label="Store default › "', { target });
    await startPromise;
    logButtons(appHost)[0].click();
    await settle();
    expect((host as any).logToConsole.mock.calls[0]).toEqual([target, ['user'], 'Store default › user']);
    await tearDown();
  });

  it('announces a value that no longer exists', async () => {
    const host = stubDebugHost({ logToConsole: mock().mockResolvedValue({ ok: true, found: false }) });
    const { appHost, startPromise, tearDown, announcer } = render(host, [prop({ name: 'count' })]);
    await startPromise;
    logButtons(appHost)[0].click();
    await settle();
    expect(announcer.message).toBe('count no longer exists');
    expect(logButtons(appHost)[0].classList.contains('confirmed')).toBe(false);
    await tearDown();
  });

  it('emits console-detached to the host for a detached component', async () => {
    const host = stubDebugHost({ logToConsole: mock().mockResolvedValue({ error: 'detached' }) });
    const { appHost, startPromise, tearDown, component } = render(host, [prop({ name: 'count' })]);
    await startPromise;
    logButtons(appHost)[0].click();
    await settle();
    expect((component as any).onDetached).toHaveBeenCalledTimes(1);
    await tearDown();
  });

  describe('Alt+L on a focused row', () => {
    it('logs the focused row and prevents the default', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'a' }), prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[1].focus();

      const event = altL();
      await settle();
      expect(event.defaultPrevented).toBe(true);
      expect((host as any).logToConsole.mock.calls).toEqual([[{ kind: 'component', componentId: 'aui-4' }, ['count'], '<counter>.count']]);
      await tearDown();
    });

    it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }])('ignores %o', async (mods) => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'count' })]);
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].focus();
      expect(altL(mods).defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await tearDown();
    });

    it('does nothing while the row editor has focus', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'count' })], 'loggable.bind="true" editable.bind="true"');
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await settle();
      const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
      editor.focus();
      expect(altL().defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await tearDown();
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
      expect((host as any).logToConsole.mock.calls.map((c: any[]) => c[2])).toEqual(['<counter>.mine']);
      await first.tearDown();
      await second.tearDown();
    });

    it('does nothing when the list is not loggable', async () => {
      const host = stubDebugHost({ logToConsole: logged() });
      const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'count' })], '');
      await startPromise;
      document.body.appendChild(appHost);
      rowsOf(appHost)[0].focus();
      expect(altL().defaultPrevented).toBe(false);
      expect((host as any).logToConsole).not.toHaveBeenCalled();
      await tearDown();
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
      `<property-list properties.bind="properties" owner.bind="owner" editable.bind="true" detached.bind="detached" ${attrs}></property-list>`,
      App,
      [PropertyListElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    document.body.appendChild(fixture.appHost);
    return Object.assign(fixture, { announcer, app: fixture.component as App });
  }

  const value = () => prop({ name: 'value', value: 0, watchable: true, watch: null });
  const note = () => prop({ name: 'note', value: '', type: 'string', watchable: false, watchReason: 'note is not observed yet. Watch works once a binding reads it or it is @observable.', watch: null });
  const row = (root: Element, i = 0) => root.querySelectorAll<HTMLElement>('.property-row')[i];
  const watchBtn = (root: Element, i = 0) => row(root, i).querySelector<HTMLButtonElement>('button[aria-label^="Watch "]');
  const breakBtn = (root: Element, i = 0) => row(root, i).querySelector<HTMLButtonElement>('button[aria-label^="Break when "]');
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

  describe('toggles', () => {
    it('shows Watch then Break before Copy on depth-0 rows only', async () => {
      const nested = prop({ name: 'inner', value: 1 });
      const obj = prop({ name: 'obj', type: 'object', value: {}, canExpand: true, isExpanded: true, watchable: true, watch: null, expandedValue: { name: '', key: '', aliases: [], bindables: [], properties: [nested] } });
      const { appHost, startPromise, tearDown } = render(watchHost(), [value(), obj]);
      await startPromise;

      const rows = [...appHost.querySelectorAll('.property-row')];
      expect(rows).toHaveLength(3);
      const labels = [...rows[0].querySelectorAll('button.row-action')].map((b) => b.getAttribute('aria-label'));
      expect(labels).toEqual(['Watch value', 'Break when value changes', 'Copy value']);
      expect(watchBtn(appHost)!.getAttribute('type')).toBe('button');
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('false');
      expect(rows[2].querySelector('button[aria-label^="Watch "]')).toBeNull();
      await tearDown();
    });

    it('names the key in the titles', async () => {
      const { appHost, startPromise, tearDown } = render(watchHost(), [value()]);
      await startPromise;
      expect(watchBtn(appHost)!.title).toBe('Log changes of value to the page console (W)');
      expect(breakBtn(appHost)!.title).toBe('Pause the debugger when value changes (B)');
      await tearDown();
    });

    it('renders no toggles without the watchable bindable or without the row field', async () => {
      const first = render(watchHost(), [value()], '');
      await first.startPromise;
      expect(first.appHost.querySelector('button[aria-label^="Watch "]')).toBeNull();
      await first.tearDown();

      const second = render(watchHost(), [prop({ name: 'plain' })]);
      await second.startPromise;
      expect(second.appHost.querySelector('button[aria-label^="Watch "]')).toBeNull();
      await second.tearDown();
    });

    it('pins an active toggle with the watch-on class', async () => {
      const { appHost, startPromise, tearDown } = render(watchHost(), [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: false } })]);
      await startPromise;
      expect(watchBtn(appHost)!.classList.contains('watch-on')).toBe(true);
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      expect(watchBtn(appHost)!.title).toBe('Stop logging changes of value (W)');
      expect(breakBtn(appHost)!.classList.contains('watch-on')).toBe(false);
      expect(watchBtn(appHost)!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
      await tearDown();
    });
  });

  describe('interaction', () => {
    it('is optimistic and busy, then confirmed and announced', async () => {
      let answer!: (v: unknown) => void;
      const host = watchHost(() => new Promise((r) => { answer = r; }));
      const { appHost, startPromise, announcer, tearDown } = render(host, [value()]);
      await startPromise;

      watchBtn(appHost)!.click();
      await tasksSettled();
      expect(host.setPropertyWatch.mock.calls).toEqual([['aui-3', 'value', { log: true, break: false }]]);
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      expect(watchBtn(appHost)!.getAttribute('aria-busy')).toBe('true');

      answer({ log: true, break: false });
      await settle();
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      expect(watchBtn(appHost)!.getAttribute('aria-busy')).toBe('false');
      expect(announcer.message).toBe('Watching counter.value. Changes are logged in the page console.');
      await tearDown();
    });

    it('announces Break on, Watch off and Break off', async () => {
      const host = watchHost();
      const { appHost, startPromise, announcer, tearDown } = render(host, [value()]);
      await startPromise;

      watchBtn(appHost)!.click();
      await settle();
      breakBtn(appHost)!.click();
      await settle();
      expect(announcer.message).toBe('Break on change set for counter.value.');
      watchBtn(appHost)!.click();
      await settle();
      expect(announcer.message).toBe('Stopped watching counter.value.');
      breakBtn(appHost)!.click();
      await settle();
      expect(announcer.message).toBe('Break on change removed from counter.value.');
      expect(host.setPropertyWatch.mock.calls.map((c: any[]) => c[2])).toEqual([
        { log: true, break: false },
        { log: true, break: true },
        { log: false, break: true },
        { log: false, break: false },
      ]);
      await tearDown();
    });

    it('reverts on error and Retry repeats the same pair', async () => {
      const host = watchHost(() => Promise.resolve({ error: 'value is not observed yet' }));
      const { appHost, startPromise, tearDown } = render(host, [value()]);
      await startPromise;

      watchBtn(appHost)!.click();
      await settle();
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('false');
      const alert = appHost.querySelector('.property-error[role="alert"]')!;
      expect(alert.textContent).toContain('Could not watch value: value is not observed yet');

      host.setPropertyWatch.mockImplementation((_i: string, _p: string, s: any) => Promise.resolve(s));
      (alert.querySelector('button') as HTMLButtonElement).click();
      await settle();
      expect(host.setPropertyWatch.mock.calls[1]).toEqual(['aui-3', 'value', { log: true, break: false }]);
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      expect(appHost.querySelector('.property-error')).toBeNull();
      await tearDown();
    });

    it('reverts after 2 s without an answer', async () => {
      jest.useFakeTimers();
      const host = watchHost(() => new Promise(() => {}));
      const { appHost, startPromise, tearDown } = render(host, [value()]);
      await startPromise;

      watchBtn(appHost)!.click();
      await tasksSettled();
      jest.advanceTimersByTime(1999);
      await settle();
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      jest.advanceTimersByTime(1);
      await settle();
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('false');
      expect(appHost.querySelector('.property-error')!.textContent).toContain('Could not watch value:');
      await tearDown();
    });
  });

  describe('unavailable and detached', () => {
    it('marks unobserved rows aria-disabled with the reason and ignores clicks and keys', async () => {
      const host = watchHost();
      const { appHost, startPromise, tearDown } = render(host, [note()]);
      await startPromise;

      const btn = watchBtn(appHost)!;
      expect(btn.getAttribute('aria-disabled')).toBe('true');
      expect(btn.hasAttribute('disabled')).toBe(false);
      expect(btn.title.startsWith('note is not observed yet')).toBe(true);
      btn.click();
      await press(row(appHost), 'w');
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await tearDown();
    });

    it('shows toggles off and unavailable once detached', async () => {
      const host = watchHost();
      const { appHost, startPromise, app, tearDown } = render(host, [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: true } })]);
      await startPromise;

      app.detached = true;
      await tasksSettled();
      for (const btn of [watchBtn(appHost)!, breakBtn(appHost)!]) {
        expect(btn.getAttribute('aria-pressed')).toBe('false');
        expect(btn.getAttribute('aria-disabled')).toBe('true');
        expect(btn.title).toBe('Component was detached');
        expect(btn.classList.contains('watch-on')).toBe(false);
      }
      watchBtn(appHost)!.click();
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await tearDown();
    });
  });

  describe('keyboard and accessibility', () => {
    it('toggles with W and B on a focused eligible row', async () => {
      const host = watchHost();
      const { appHost, startPromise, tearDown } = render(host, [value()]);
      await startPromise;

      expect(row(appHost).getAttribute('aria-keyshortcuts')).toBe('W B');
      await press(row(appHost), 'w');
      await settle();
      expect(watchBtn(appHost)!.getAttribute('aria-pressed')).toBe('true');
      await press(row(appHost), 'b');
      await settle();
      expect(host.setPropertyWatch.mock.calls.map((c: any[]) => c[2])).toEqual([{ log: true, break: false }, { log: true, break: true }]);
      await tearDown();
    });

    it('ignores the keys with a modifier', async () => {
      const host = watchHost();
      const { appHost, startPromise, tearDown } = render(host, [value()]);
      await startPromise;

      for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
        await press(row(appHost), 'b', init);
        await press(row(appHost), 'w', init);
      }
      await settle();
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await tearDown();
    });

    it('lets the open editor take the key', async () => {
      const host = watchHost();
      const { appHost, startPromise, tearDown } = render(host, [prop({ name: 'label', value: 'a', type: 'string', watchable: true, watch: null })]);
      await startPromise;

      await press(row(appHost), 'Enter');
      const editor = appHost.querySelector('.property-editor') as HTMLInputElement;
      const event = new KeyboardEvent('keydown', { key: 'w', bubbles: true, cancelable: true });
      editor.dispatchEvent(event);
      await settle();
      expect(event.defaultPrevented).toBe(false);
      expect(host.setPropertyWatch).not.toHaveBeenCalled();
      await tearDown();
    });

    it('keeps toggles out of the tab order and focuses the row on mousedown', async () => {
      const { appHost, startPromise, tearDown } = render(watchHost(), [value()]);
      await startPromise;

      expect(watchBtn(appHost)!.getAttribute('tabindex')).toBe('-1');
      expect(breakBtn(appHost)!.getAttribute('tabindex')).toBe('-1');
      watchBtn(appHost)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(row(appHost));
      await tearDown();
    });

    it('describes the active state on the row', async () => {
      const { appHost, startPromise, tearDown } = render(watchHost(), [prop({ name: 'value', value: 0, watchable: true, watch: { log: true, break: true } })]);
      await startPromise;

      const id = row(appHost).getAttribute('aria-describedby')!;
      expect(id).toBeTruthy();
      expect(appHost.querySelector(`[id="${id}"]`)!.textContent!.trim()).toBe('watched, breaks on change');
      await tearDown();
    });
  });
});
