import { formatSize } from '../shared/notation';
import type { Property, StoreActionRecord } from '../shared/types';
import { stringifyHidden } from '../shared/hide-secrets';
import { formatValue } from './format';
import { groupName, valueGroups } from '../shared/value-groups';

// shortcut: label rule is a heuristic, upgrade when stores with custom action shapes show {…} labels
export function actionLabel(action: unknown): string {
  const a = action as { type?: unknown; name?: unknown; path?: unknown } | null;
  if (a?.type === '@edit' && typeof a.path === 'string') return `@edit ${a.path}`;
  if (typeof a?.type === 'string') return a.type;
  if (typeof a?.name === 'string') return a.name;
  if (typeof action === 'string') return action;
  return formatValue(action);
}

/** The action without what its label says already; undefined when nothing else is left */
export function actionPayload(action: unknown): unknown {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return Array.isArray(action) ? action : undefined;
  const label = actionLabel(action);
  const entries = Object.entries(action);
  const labelKey = ['type', 'name'].find((key) => entries.some(([name, value]) => name === key && value === label));
  const rest = entries.filter(([name, value]) => name !== labelKey && !(name === 'type' && value === undefined) && !(name === 'pipedActions' && Array.isArray(value) && value.length === 1));
  return rest.length ? Object.fromEntries(rest) : undefined;
}

const typeOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Plain JSON as nested read-only rows; a closed row builds its children when opened (`expandedValue.build`), and no row carries a debugId, so expanding never calls the host. */
export function toProperties(value: unknown, expanded: ReadonlySet<string> = new Set(), path = ''): Property[] {
  if (!value || typeof value !== 'object') return [];
  return Array.isArray(value) ? arrayRows(value, 0, value.length, expanded, path) : entryRows(Object.entries(value), expanded, path);
}

function arrayRows(array: unknown[], start: number, end: number, expanded: ReadonlySet<string>, path: string): Property[] {
  const groups = valueGroups(start, end);
  if (!groups) return entryRows(arrayEntries(array, start, end), expanded, path);
  return groups.map(([first, last]) => groupRow(array, first, last, expanded, path));
}

const arrayEntries = (array: unknown[], start: number, end: number): [string, unknown][] => array.slice(start, end).map((v, i) => [String(start + i), v]);

function groupRow(array: unknown[], first: number, last: number, expanded: ReadonlySet<string>, path: string, closed = false): Property {
  const build = () => arrayRows(array, first, last + 1, expanded, path);
  const key = `${path}.[${first}…${last}]`;
  const open = !closed && expanded.has(key);
  return { name: groupName(first, last), value: '', type: 'group', groupOf: 'array', canExpand: true, canEdit: false, isExpanded: open, expandedValue: open ? { key, properties: build() } : { key, properties: [], build } };
}

function entryRows(entries: [string, unknown][], expanded: ReadonlySet<string>, path: string): Property[] {
  return entries.map(([name, v]) => {
    const key = path ? `${path}.${name}` : name;
    return entryRow(name, v, expanded, key, expanded.has(key));
  });
}

function entryRow(name: string, v: unknown, expanded: ReadonlySet<string>, key: string, open: boolean): Property {
  const row: Property = { name, value: v, type: typeOf(v), canExpand: hasEntries(v), isExpanded: false };
  if (!v || typeof v !== 'object') return row;
  row.isExpanded = !!row.canExpand && open;
  row.expandedValue = row.isExpanded ? { key, properties: toProperties(v, expanded, key) } : { key, properties: [], build: () => toProperties(v, expanded, key) };
  return row;
}

function hasEntries(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.length > 0;
  for (const key in value) if (Object.hasOwn(value, key)) return true;
  return false;
}

/** Writes the open and closed branches of rendered rows into a path set, keeping paths these rows do not show. */
export function expandedPaths(properties: Property[], into = new Set<string>()): Set<string> {
  for (const property of properties) {
    if (!property.expandedValue?.key) continue;
    if (property.isExpanded) into.add(property.expandedValue.key);
    else into.delete(property.expandedValue.key);
    expandedPaths(property.expandedValue.properties, into);
  }
  return into;
}

export const FIND_LIMIT = 200;

export interface FindResult {
  rows: Property[];
  count: number;
  capped: boolean;
}

const scalarText = (value: unknown): string | null =>
  value === null ? 'null' : typeof value === 'object' || value === undefined ? null : String(value);

const opened = (row: Property, properties: Property[]): Property => ({ ...row, isExpanded: true, expandedValue: { key: row.expandedValue!.key, properties } });

/**
 * Rows whose key or scalar value contains the text, with their ancestors open, built only along the paths to matches; stops after FIND_LIMIT matches.
 * Every child of a key or value match is shown, the ones without a match closed; closed rows open with the paths in `expanded`.
 */
export function findInState(state: unknown, text: string, expanded: ReadonlySet<string> = new Set()): FindResult {
  const needle = text.toLowerCase();
  const result: FindResult = { rows: [], count: 0, capped: false };
  const valueRows = (value: unknown, path: string, all: boolean): Property[] => {
    if (!value || typeof value !== 'object') return [];
    return Array.isArray(value) ? arrayHits(value, 0, value.length, path, all) : entryHits(Object.entries(value), path, all);
  };
  const arrayHits = (array: unknown[], start: number, end: number, path: string, all: boolean): Property[] => {
    const groups = valueGroups(start, end);
    if (!groups) return entryHits(arrayEntries(array, start, end), path, all);
    const rows: Property[] = [];
    for (const [first, last] of groups) {
      const before = result.count;
      const children = result.capped ? [] : arrayHits(array, first, last + 1, path, false);
      if (result.count > before) rows.push(opened(groupRow(array, first, last, expanded, path, true), children));
      else if (all) rows.push(groupRow(array, first, last, expanded, path, true));
    }
    return rows;
  };
  const entryHits = (entries: [string, unknown][], path: string, all: boolean): Property[] => {
    const rows: Property[] = [];
    for (const [name, v] of entries) {
      const key = path ? `${path}.${name}` : name;
      const hit = !result.capped && (name.toLowerCase().includes(needle) || !!scalarText(v)?.toLowerCase().includes(needle));
      if (hit && result.count === FIND_LIMIT) result.capped = true;
      else if (hit) result.count++;
      const before = result.count;
      const children = result.capped ? [] : valueRows(v, key, hit);
      if (result.count > before) rows.push(opened(entryRow(name, v, expanded, key, false), children));
      else if ((hit && !result.capped) || all) rows.push(entryRow(name, v, expanded, key, false));
    }
    return rows;
  };
  result.rows = valueRows(state, '', false);
  return result;
}

const jsonLength = (value: unknown): number => JSON.stringify(value)?.length ?? 0;

export interface StateSize {
  bytes: number;
  /** "entities 146 KB, ui 3 KB"; empty for an array or primitive state */
  largest: string;
}

/** The state's JSON length (the measure of the 1 MB budget) and its three largest top-level keys; serialises each top-level key once and sums them. */
export function stateSize(state: unknown): StateSize {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { bytes: jsonLength(state), largest: '' };
  }
  const sizes: [string, number][] = [];
  let length = 2;
  for (const [key, value] of Object.entries(state)) {
    const size = JSON.stringify(value)?.length;
    sizes.push([key, size ?? 0]);
    if (size !== undefined) length += (length > 2 ? 1 : 0) + JSON.stringify(key).length + 1 + size;
  }
  const largest = sizes.sort((x, y) => y[1] - x[1]).slice(0, 3);
  return { bytes: length, largest: largest.map(([key, size]) => `${key} ${formatSize(size)}`).join(', ') };
}

const COPY_LIMIT = 1_000_000;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** A test body for one recorded action: the states before and after as JSON with secrets hidden, and one assertion; no imports. */
export function storeActionTest(record: StoreActionRecord, before: unknown, after: unknown, v1: boolean, hide: RegExp | null): string {
  const json = (value: unknown) => stringifyHidden(value, hide) ?? 'undefined';
  const lines = [`// ${record.store} action #${record.index}: ${actionLabel(record.action)}`, `const before = ${json(before)};`];
  const action = record.action as { name?: unknown; params?: unknown } | null;
  if (v1 && Array.isArray(action?.params)) {
    const name = typeof action.name === 'string' && IDENTIFIER.test(action.name) ? action.name : 'handler';
    lines.push(`const after = ${json(after)};`, `expect(await ${name}(${['before', ...action.params.map(json)].join(', ')})).toEqual(after);`);
  } else {
    lines.push(`const action = ${json(record.action)};`, `const after = ${json(after)};`, 'expect(handler(before, action)).toEqual(after);');
  }
  const text = lines.join('\n');
  return text.length > COPY_LIMIT ? `${text.slice(0, COPY_LIMIT)}\n// cut at 1 MB` : text;
}
