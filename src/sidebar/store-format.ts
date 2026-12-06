import type { Property } from '../shared/types';
import { formatValue } from './format';

const MAX_ITEMS = 100;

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
  const entries = Object.entries(value);
  const shown = Array.isArray(value) ? entries.slice(0, MAX_ITEMS) : entries;
  const rows: Property[] = shown.map(([name, v]) => {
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
  if (shown.length < entries.length) rows.push({ name: '…', value: `${entries.length - shown.length} more`, type: 'string', canExpand: false, canEdit: false });
  return rows;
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
