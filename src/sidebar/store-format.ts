import type { Property } from '../shared/types';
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

const typeOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Plain JSON as nested read-only rows; children are prebuilt and carry no debugId, so expanding never calls the host. */
export function toProperties(value: unknown, expanded: ReadonlySet<string> = new Set(), path = ''): Property[] {
  if (!value || typeof value !== 'object') return [];
  return Array.isArray(value) ? arrayRows(value, 0, value.length, expanded, path) : entryRows(Object.entries(value), expanded, path);
}

// shortcut: builds every group eagerly (about 70 ms for 50k items), build closed groups on expand when a big store feels slow
function arrayRows(array: unknown[], start: number, end: number, expanded: ReadonlySet<string>, path: string): Property[] {
  const groups = valueGroups(start, end);
  if (!groups) return entryRows(array.slice(start, end).map((v, i) => [String(start + i), v]), expanded, path);
  return groups.map(([first, last]) => {
    const key = `${path}.[${first}…${last}]`;
    const properties = arrayRows(array, first, last + 1, expanded, path);
    return { name: groupName(first, last), value: '', type: 'group', groupOf: 'array', canExpand: true, canEdit: false, isExpanded: expanded.has(key), expandedValue: { key, properties } };
  });
}

function entryRows(entries: [string, unknown][], expanded: ReadonlySet<string>, path: string): Property[] {
  return entries.map(([name, v]) => {
    const key = path ? `${path}.${name}` : name;
    const children = toProperties(v, expanded, key);
    return {
      name,
      value: v,
      type: typeOf(v),
      canExpand: children.length > 0,
      isExpanded: children.length > 0 && expanded.has(key),
      ...(v && typeof v === 'object' ? { expandedValue: { key, properties: children } } : {}),
    };
  });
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

/** Rows whose key or scalar value contains the text, with their ancestors expanded; copies rows and stops after FIND_LIMIT matches. */
export function findInState(properties: Property[], text: string): FindResult {
  const needle = text.toLowerCase();
  const result: FindResult = { rows: [], count: 0, capped: false };
  const pruneRow = (row: Property): Property | null => {
    if (result.capped) return null;
    const hit = row.type !== 'group' && (row.name.toLowerCase().includes(needle) || !!scalarText(row.value)?.toLowerCase().includes(needle));
    if (hit && result.count === FIND_LIMIT) {
      result.capped = true;
      return null;
    }
    if (hit) result.count++;
    const before = result.count;
    const own = row.expandedValue?.properties ?? [];
    const children = hit ? own.map((child) => pruneRow(child) ?? { ...child, isExpanded: false }) : prune(own);
    if (result.count > before) return { ...row, isExpanded: true, expandedValue: { ...row.expandedValue!, properties: children } };
    return hit ? { ...row, isExpanded: false } : null;
  };
  const prune = (rows: Property[]): Property[] => rows.map(pruneRow).filter((row): row is Property => row !== null);
  result.rows = prune(properties);
  return result;
}

export function formatSize(length: number): string {
  if (length < 1024) return `${length} B`;
  if (length < 1024 * 1024) return `${Math.floor(length / 1024)} KB`;
  return `${(length / (1024 * 1024)).toFixed(1)} MB`;
}

const jsonLength = (value: unknown): number => JSON.stringify(value)?.length ?? 0;

/** The state's JSON length (the measure of the 1 MB budget) and its three largest top-level keys. */
export function stateSizeText(state: unknown): string {
  const total = `State size: ${formatSize(jsonLength(state))}.`;
  if (!state || typeof state !== 'object' || Array.isArray(state)) return total;
  const largest = Object.entries(state)
    .map(([key, value]) => [key, jsonLength(value)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  return largest.length ? `${total} Largest: ${largest.map(([key, size]) => `${key} ${formatSize(size)}`).join(', ')}.` : total;
}
