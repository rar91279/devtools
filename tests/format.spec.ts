import { describe, it, expect } from 'bun:test';
import {
  flattenProperties,
  formatExpandedValue,
  formatForClipboard,
  formatPath,
  formatTimestamp,
  formatValue,
  pushedType,
  serializeProperties,
  toProperties,
  typeClass,
  updateLine,
  updateText,
} from '@/sidebar/format';
import { writtenBinding } from '@/shared/written-binding';

describe('format helpers', () => {
  describe('formatValue', () => {
    it('renders primitives the way DevTools does', () => {
      expect(formatValue(null)).toBe('null');
      expect(formatValue(undefined)).toBe('undefined');
      expect(formatValue('hello')).toBe('"hello"');
      expect(formatValue(42)).toBe('42');
      expect(formatValue(true)).toBe('true');
    });

    it('summarises arrays and objects instead of dumping them', () => {
      expect(formatValue([1, 2, 3])).toBe('Array(3) [1, 2, 3]');
      expect(formatValue({ a: 1, b: { c: 2 } })).toBe('{a: 1, b: {…}}');
    });
  });

  describe('updateLine', () => {
    it('reads expression, target, the old and the new value, with the whole line in the title', () => {
      const count = { target: 'text', expression: 'count', value: '4', previous: '3' };
      expect(updateLine(count)).toEqual({ expression: 'count', target: 'text:', previous: '3', value: '4', text: 'count in text: 3 → 4', title: 'count in text: 3 → 4' });
      expect(updateText(count)).toBe('count in text: 3 → 4');
      expect(updateText({ target: 'text', expression: 'label', value: '"Hi"' })).toBe('label in text: "Hi"');
      expect(updateText({ target: 'input.value', expression: 'user.name' })).toBe('user.name in input.value');
    });

    it('keeps an equal or undefined old value and never shows one that is not known', () => {
      const write = (previous?: string) => updateText({ target: 'text', expression: 'items', value: 'Array(3)', previous });
      expect(write('Array(3)')).toBe('items in text: Array(3) → Array(3)');
      expect(write('undefined')).toBe('items in text: undefined → Array(3)');
      expect(write('(gone)')).toBe('items in text: Array(3)');
      expect(write()).toBe('items in text: Array(3)');
    });

    it('names the property of template text, which goes into the title', () => {
      const title = { target: 'span.title', expression: 'Doubled: ${doubled}', value: '"Doubled: 4"', previous: '"Doubled: 2"' };
      expect(updateText(title)).toBe('doubled in span.title: "Doubled: 2" → "Doubled: 4"');
      expect(updateLine(title).title).toBe('Doubled: ${doubled}\ndoubled in span.title: "Doubled: 2" → "Doubled: 4"');
      expect(updateLine({ target: 'span.title', expression: 'Doubled: ${doubled}' })).toMatchObject({ text: 'doubled in span.title', title: 'Doubled: ${doubled}\ndoubled in span.title' });
      expect(updateText({ target: 'span.title', expression: 'name(`a ${b}`)', value: '"x"' })).toBe('name(`a ${b}`) in span.title: "x"');
    });

    it.each([
      ['${first} ${last}', 'first, last in '],
      ['${first} ${last} ${age}', 'first, last, … in '],
      ['${first} (${first})', 'first in '],
      ['${user.name}, ${$parent.items[0]?.größe}', 'user.name, $parent.items[0]?.größe in '],
      ['${first} ${age|years:2}', 'first, … in '],
      ['${first} ${`a ${b}`}', 'first, … in '],
      ['btn ${(isActive?\'on\':\'off\')}', ''],
      ['${format(\'}\')} ${{\'a\':b}}', ''],
      [`${'x'.repeat(100)}${'${first} ${secondName'}…`, 'first, … in '],
      [`${'${first} '}${'x'.repeat(110)}`.slice(0, 119) + '…', 'first, … in '],
      ['Loading ${first}…', 'first in '],
    ])('reads %s as "%s"', (expression, start) => {
      expect(updateText({ target: 'a.title', expression, value: '"x"' })).toBe(`${start}a.title: "x"`);
    });

    it('keeps the whole template text without a readable name and without a value', () => {
      expect(updateText({ target: 'a.title', expression: '${age|years}' })).toBe('${age|years} in a.title');
    });
  });

  describe('formatExpandedValue', () => {
    it('serialises objects as JSON', () => {
      expect(formatExpandedValue({ a: 1 })).toBe('{"a":1}');
      expect(formatExpandedValue('x')).toBe('"x"');
      expect(formatExpandedValue(undefined)).toBe('undefined');
      expect(formatExpandedValue(null)).toBe('null');
      expect(formatExpandedValue(7)).toBe('7');
    });

    it('falls back to String for unserialisable values', () => {
      const circular: any = {};
      circular.self = circular;
      expect(formatExpandedValue(circular)).toBe('[object Object]');
    });
  });

  describe('formatForClipboard', () => {
    it('pretty prints objects and keeps primitives raw', () => {
      expect(formatForClipboard({ a: 1 })).toBe('{\n  "a": 1\n}');
      expect(formatForClipboard('text')).toBe('text');
      expect(formatForClipboard(null)).toBe('null');
      expect(formatForClipboard(undefined)).toBe('undefined');
    });
  });

  describe('typeClass', () => {
    it('maps runtime types to syntax classes', () => {
      expect(typeClass('string')).toBe('type-string');
      expect(typeClass('number')).toBe('type-number');
      expect(typeClass('bigint')).toBe('type-number');
      expect(typeClass('boolean')).toBe('type-boolean');
      expect(typeClass('null')).toBe('type-null');
      expect(typeClass('undefined')).toBe('type-null');
      expect(typeClass('object')).toBe('type-object');
      expect(typeClass('array')).toBe('type-object');
      expect(typeClass('function')).toBe('type-function');
    });

    it('strips the context prefix used by override-context entries', () => {
      expect(typeClass('context-string')).toBe('type-string');
    });

    it('falls back for unknown or missing types', () => {
      expect(typeClass('symbol')).toBe('type-default');
      expect(typeClass(undefined)).toBe('type-default');
    });
  });

  describe('formatTimestamp', () => {
    it('includes milliseconds', () => {
      const result = formatTimestamp(new Date('2024-01-15T10:30:45.123Z').getTime());
      expect(result).toMatch(/^\d{2}:\d{2}:\d{2}\.123$/);
    });
  });

  describe('serializeProperties', () => {
    it('keys properties by name and skips blanks', () => {
      const result = serializeProperties([
        { name: 'a', value: 1, type: 'number' },
        null as any,
        { name: '', value: 2, type: 'number' },
      ]);
      expect(result).toEqual({ a: { value: 1, type: 'number' } });
    });

    it('handles undefined input', () => {
      expect(serializeProperties(undefined)).toEqual({});
    });
  });

  describe('flattenProperties', () => {
    it('with a query keeps matching rows, prunes children only under a parent kept for a child', () => {
      const user = (name: string) => ({
        name, value: 'Object', type: 'object', isExpanded: true,
        expandedValue: { properties: [{ name: 'email', value: 'a@b.c', type: 'string' }, { name: 'age', value: 4, type: 'number' }] },
      });
      const names = (query: string) => flattenProperties([user('user'), { name: 'other', value: 1, type: 'number' }], 0, undefined, [], query).map((row) => row.property.name);
      expect(names('a@b')).toEqual(['user', 'email']);
      expect(names('user')).toEqual(['user', 'email', 'age']);
      expect(names('')).toEqual(['user', 'email', 'age', 'other']);
      expect(flattenProperties([{ ...user('u'), isExpanded: false }], 0, undefined, [], 'a@b')).toEqual([]);
    });

    it('returns an empty list for missing input', () => {
      expect(flattenProperties(undefined)).toEqual([]);
      expect(flattenProperties([])).toEqual([]);
    });

    it('adds no path segment for group rows and numbers items inside an array group', () => {
      const group = (name: string, properties: any[]) => ({ name, value: '', type: 'group', groupOf: 'array' as const, isExpanded: true, expandedValue: { properties } });
      const rows = flattenProperties([
        {
          name: 'items', value: 'Array(25000)', type: 'array', isExpanded: true,
          expandedValue: { properties: [group('[0 … 9999]', [group('[100 … 199]', [{ name: '150', value: 150, type: 'number' }])])] },
        },
      ]);
      expect(rows.map((r) => r.path)).toEqual([['items'], ['items'], ['items'], ['items', 150]]);
    });

    it('gives Map entries and Set items an entry segment with their row id, under groups too, and keeps size and the value child by name', () => {
      const entry = (n: number, debugId: number, children?: any[]) => ({ name: `[${n}]`, value: 'k => v', type: 'object', debugId, ...(children ? { isExpanded: true, expandedValue: { properties: children } } : {}) });
      const rows = flattenProperties([
        { name: 'roles', value: 'Map(2)', type: 'map', isExpanded: true, expandedValue: { properties: [{ name: 'size', value: 2, type: 'number', debugId: 1 }, entry(0, 2, [{ name: 'value', value: 1, type: 'number', debugId: 4 }])] } },
        { name: 'tags', value: 'Set(1)', type: 'set', isExpanded: true, expandedValue: { properties: [{ name: '[0 … 99]', value: '', type: 'group', groupOf: 'set', isExpanded: true, expandedValue: { properties: [entry(0, 3)] } }] } },
      ]);
      expect(rows.map((r) => r.path)).toEqual([
        ['roles'], ['roles', 'size'], ['roles', { entry: 0, id: 2 }], ['roles', { entry: 0, id: 2 }, 'value'],
        ['tags'], ['tags'], ['tags', { entry: 0, id: 3 }],
      ]);
    });

    it('keeps top-level rows at depth zero', () => {
      const rows = flattenProperties([
        { name: 'a', value: 1, type: 'number' },
        { name: 'b', value: 2, type: 'number' },
      ]);
      expect(rows.map((r) => r.depth)).toEqual([0, 0]);
    });

    it('includes expanded children with increasing depth', () => {
      const rows = flattenProperties([
        {
          name: 'obj',
          value: {},
          type: 'object',
          isExpanded: true,
          expandedValue: {
            properties: [
              {
                name: 'nested',
                value: {},
                type: 'object',
                isExpanded: true,
                expandedValue: { properties: [{ name: 'leaf', value: 'x', type: 'string' }] },
              },
            ],
          } as any,
        },
      ]);
      expect(rows.map((r) => [r.property.name, r.depth])).toEqual([
        ['obj', 0],
        ['nested', 1],
        ['leaf', 2],
      ]);
    });

    it('gives each row its path from the root, numeric under arrays', () => {
      const rows = flattenProperties([
        { name: 'count', value: 3, type: 'number' },
        {
          name: 'user', value: {}, type: 'object', isExpanded: true,
          expandedValue: { properties: [{
            name: 'profile', value: {}, type: 'object', isExpanded: true,
            expandedValue: { properties: [{ name: 'theme', value: 'dark', type: 'string' }] },
          }] } as any,
        },
        {
          name: 'items', value: [], type: 'array', isExpanded: true,
          expandedValue: { properties: [{ name: '0', value: {}, type: 'object' }] },
        },
      ]);
      expect(rows.map((r) => r.path)).toEqual([
        ['count'],
        ['user'],
        ['user', 'profile'],
        ['user', 'profile', 'theme'],
        ['items'],
        ['items', 0],
      ]);
    });

    it('ignores children of collapsed rows', () => {
      const rows = flattenProperties([
        {
          name: 'obj',
          value: {},
          type: 'object',
          isExpanded: false,
          expandedValue: { properties: [{ name: 'nested', value: 1, type: 'number' }] },
        },
      ]);
      expect(rows).toHaveLength(1);
    });
  });
});

describe('formatPath', () => {
  it('joins keys with dots and indices with brackets after a prefix', () => {
    expect(formatPath('counter', ['items', 0, 'name'])).toBe('counter.items[0].name');
    expect(formatPath('counter', [])).toBe('counter');
  });

  it('shows a Map entry or Set item segment by its position', () => {
    expect(formatPath('<board>', ['roleCounts', { entry: 2, id: 9 }, 'value'])).toBe('<board>.roleCounts[2].value');
  });

  it('starts without a dot after a prefix that ends in a separator', () => {
    expect(formatPath('Store default › ', ['user', 'profile'])).toBe('Store default › user.profile');
  });
});

describe('toProperties', () => {
  it('maps top-level keys to read-only, non-expandable properties', () => {
    expect(toProperties({ a: 1, b: { c: 2 }, d: null })).toEqual([
      { name: 'a', value: 1, type: 'number', canExpand: false },
      { name: 'b', value: { c: 2 }, type: 'object', canExpand: false },
      { name: 'd', value: null, type: 'null', canExpand: false },
    ]);
  });

  it('returns no properties for a primitive or missing value', () => {
    expect(toProperties(undefined)).toEqual([]);
    expect(toProperties(3)).toEqual([]);
  });
});

describe('pushedType', () => {
  it('takes the pushed row type when the push carries one', () => {
    expect(pushedType('2026-12-08T10:00:00.000Z', 'null', 'date')).toBe('date');
    expect(pushedType('tomorrow', 'date', 'string')).toBe('string');
    expect(pushedType({ a: 1 }, 'null', 'object')).toBe('object');
  });

  it('keeps a decorated row type for an object push', () => {
    expect(pushedType({}, 'binding', 'object')).toBe('binding');
    expect(pushedType('[DIV]', 'node', 'object')).toBe('node');
    expect(pushedType({}, 'context-object', 'object')).toBe('context-object');
    expect(pushedType(null, 'binding', 'null')).toBe('null');
  });

  it('guesses as before without a pushed type', () => {
    expect(pushedType('2026-12-08T10:00:00.000Z', 'date')).toBe('date');
    expect(pushedType({ a: 1 }, 'null')).toBe('null');
    expect(pushedType(3, 'string')).toBe('number');
  });
});

describe('writtenBinding', () => {
  it('writes each binding kind the way a template would', () => {
    expect(writtenBinding({ type: 'listener', expression: 'save()', target: 'click' })).toBe('click.trigger="save()"');
    expect(writtenBinding({ type: 'property', expression: 'name', target: 'value', mode: 'twoWay' })).toBe('value.bind="name"');
    expect(writtenBinding({ type: 'property', expression: 'id', target: 'title', mode: 'oneTime' })).toBe('title.one-time="id"');
    expect(writtenBinding({ type: 'ref', expression: 'input', target: 'ref' })).toBe('ref="input"');
    expect(writtenBinding({ type: 'interpolation', expression: 'email', target: 'text' })).toBe('${email}');
    expect(writtenBinding({ type: 'interpolation', expression: 'Hi ${name}', target: 'textContent' })).toBe('Hi ${name}');
    expect(writtenBinding({ type: 'interpolation', expression: 'a ${b}', target: 'class' })).toBe('class="a ${b}"');
  });

  it('writes a custom attribute binding with its attribute name', () => {
    expect(writtenBinding({ type: 'property', expression: 'tone', target: 'value', mode: 'toView', attr: 'highlight' })).toBe('highlight.bind="tone"');
    expect(writtenBinding({ type: 'property', expression: 'tone', target: 'color', mode: 'toView', attr: 'highlight' })).toBe('highlight="color.bind: tone"');
  });
});
