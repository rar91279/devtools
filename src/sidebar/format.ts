import { ConsolePathSegment, Property, RecentUpdate } from '../shared/types';
import { HIDDEN, hideInJson, stringifyHidden } from '../shared/hide-secrets';
import { formatNumber, joined } from '../shared/notation';
import { previewValue } from '../shared/value-preview';
import type { SourcePath } from '../shared/editor-link';

export const TYPE_CLASSES: Record<string, string> = {
  string: 'type-string',
  number: 'type-number',
  bigint: 'type-number',
  boolean: 'type-boolean',
  null: 'type-null',
  undefined: 'type-null',
  object: 'type-object',
  array: 'type-object',
  date: 'type-object',
  function: 'type-function',
};

export function formatValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'object') return previewValue(value);
  return String(value);
}

export function formatExpandedValue(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function formatForClipboard(value: unknown, hide: RegExp | null = null): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'object') {
    try {
      return stringifyHidden(value, hide);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** Copy as JSON text: the page's JSON when it built one, else the preview; secret-named keys and rows hidden. */
export function copyText(property: Property, json: string | null | undefined, hide: RegExp | null): string {
  if (hide?.test(property.name)) return `"${HIDDEN}"`;
  return json ? hideInJson(json, hide) : formatForClipboard(property.value, hide);
}

const PLAIN_TYPES = new Set(['string', 'number', 'boolean', 'null', 'undefined']);

const DECORATED = /^(binding|node|context-)/;

/** The row type after a push: the pushed type when the hook sent one, else a guess where objects and text standing in for a bigint, symbol or collection keep theirs */
export function pushedType(value: unknown, current: string, newType?: string): string {
  if (newType) return newType === 'object' && DECORATED.test(current) ? current : newType;
  if (value === null) return 'null';
  if (typeof value === 'object' || (typeof value === 'string' && !PLAIN_TYPES.has(current))) return current;
  return typeof value;
}

/** A pushed Date arrives as its JSON text; a date row shows it the way the hook describes it */
export function pushedValue(value: unknown, type: string): unknown {
  return type === 'date' && typeof value === 'string' && value !== 'Invalid Date' && !value.startsWith('Date ') ? `Date ${value}` : value;
}

export function typeClass(type: string | undefined): string {
  const normalized = (type ?? '').replace(/^context-/, '');
  return TYPE_CLASSES[normalized] ?? 'type-default';
}

/** What the hook writes for an object the page has dropped since; a string of the app comes in quotes */
const GONE = '(gone)';

const CODE_TEMPLATE = /`[^`]*`/g;
const TEMPLATE_PART = /\$\{([^}]*)\}?/g;
const NAME_OR_PATH = /^[\p{L}_$][\p{L}\p{N}_$]*(?:\??\.[\p{L}_$][\p{L}\p{N}_$]*|\[\d+\])*$/u;
const MAX_NAMES = 2;
/** The hook cuts a longer expression to this length, "…" included */
const EXPRESSION_MAX = 120;

/** "first, last, …" for template text around values: which of them changed is not known. '' without a plain name */
function namesIn(expression: string): string {
  const parts = new Set([...expression.replace(CODE_TEMPLATE, '').matchAll(TEMPLATE_PART)].map(([, part]) => part));
  const names = [...parts].filter((part) => NAME_OR_PATH.test(part));
  const shown = names.slice(0, MAX_NAMES);
  if (!shown.length) return '';
  const isCut = expression.length >= EXPRESSION_MAX && expression.endsWith('…');
  return [...shown, ...(shown.length < parts.size || isCut ? ['…'] : [])].join(', ');
}

export interface UpdateLine { expression: string; target: string; previous: string; value: string; text: string; title: string }

/** "count in text: 3 → 4"; template text around values gives only its names, "doubled in span.title: …", and goes into the title. value is '' for an entry without one (an older hook, or a write without an argument), previous is '' when the old value is not known */
export function updateLine({ expression, target, value, previous }: Pick<RecentUpdate, 'expression' | 'target' | 'value' | 'previous'>): UpdateLine {
  const hasValue = value !== undefined;
  const names = namesIn(expression);
  const isTemplate = !!names || (hasValue && expression.replace(CODE_TEMPLATE, '').includes('${'));
  const line = {
    expression: isTemplate ? names : expression,
    target: hasValue ? `${target}:` : target,
    previous: hasValue && previous !== undefined && previous !== GONE ? previous : '',
    value: value ?? '',
  };
  const text = joined([line.expression && `${line.expression} in`, line.target, line.previous && `${line.previous} →`, line.value], ' ');
  return { ...line, text, title: isTemplate ? `${expression}\n${text}` : text };
}

const COUNT_MAX = 9999;

/** The number of updates, in the tree and in the inspector */
export const updateCount = (count: number): string => (count > COUNT_MAX ? `${formatNumber(COUNT_MAX)}+` : formatNumber(count));

export function updateText(update: Parameters<typeof updateLine>[0]): string {
  return updateLine(update).text;
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${time}.${ms}`;
}

export function serializeProperties(properties: Property[] | undefined): Record<string, { value: unknown; type: string }> {
  const result: Record<string, { value: unknown; type: string }> = {};
  for (const prop of properties ?? []) {
    if (prop?.name) {
      result[prop.name] = { value: prop.value, type: prop.type };
    }
  }
  return result;
}

export interface PropertyRow {
  property: Property;
  depth: number;
  path: ConsolePathSegment[];
  parent?: Property;
}

/** The one-line value text a property row shows. */
export function shownValue(value: unknown, type: string | undefined): string {
  return typeof value === 'string' && type && !type.endsWith('string') ? value : formatValue(value);
}

type Filterable = { name: string; value?: unknown; type?: string; isExpanded?: boolean; expandedValue?: { properties: Property[] } };

const ownMatch = (row: Filterable, query: string): boolean =>
  row.name.toLowerCase().includes(query) || shownValue(row.value, row.type).toLowerCase().includes(query);

/** Name or shown value contains the lower-cased query, or a loaded child of the expanded row does; never fetches. */
export function propertyMatches(row: Filterable, query: string): boolean {
  return ownMatch(row, query) || (!!row.isExpanded && !!row.expandedValue?.properties?.some((child) => child && propertyMatches(child, query)));
}

function segmentOf(property: Property, parentKind: string | undefined): ConsolePathSegment {
  if (parentKind === 'array') return Number(property.name);
  const entry = (parentKind === 'map' || parentKind === 'set') && property.debugId !== undefined ? /^\[(\d+)\]$/.exec(property.name) : null;
  return entry ? { entry: Number(entry[1]), id: property.debugId! } : property.name;
}

/** With a lower-cased query, rows kept only for a matching child show just their matching children. */
export function flattenProperties(properties: Property[] | undefined, depth = 0, parent?: Property, parentPath: ConsolePathSegment[] = [], query = ''): PropertyRow[] {
  const rows: PropertyRow[] = [];
  for (const property of properties ?? []) {
    if (!property || (query && !propertyMatches(property, query))) continue;
    const path = property.type === 'group' ? parentPath : [...parentPath, segmentOf(property, parent?.groupOf ?? parent?.type)];
    rows.push({ property, depth, path, parent });
    if (property.isExpanded && property.expandedValue?.properties?.length) {
      const childQuery = query && !ownMatch(property, query) ? query : '';
      rows.push(...flattenProperties(property.expandedValue.properties, depth + 1, property, path, childQuery));
    }
  }
  return rows;
}

/** `counter` + ['items', 0, 'name'] -> `counter.items[0].name`; a prefix ending in a space takes the first key bare. */
export function formatPath(prefix: string, path: ConsolePathSegment[]): string {
  return path.reduce<string>((label, key, i) => {
    if (typeof key === 'object') return `${label}[${key.entry}]`;
    if (typeof key === 'number') return `${label}[${key}]`;
    return i === 0 && /\s$/.test(label) ? label + key : `${label}.${key}`;
  }, prefix);
}

const typeOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Top-level keys of an already sanitized value as read-only rows; nested values render through formatValue. */
export function toProperties(value: unknown): Property[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).map(([name, v]) => ({ name, value: v, type: typeOf(v), canExpand: false }));
}

export const pathLabel = (path: SourcePath): string => ('relative' in path ? path.relative : path.absolute);

export const BINDING_TYPE_LABELS: Record<string, string> = {
  interpolation: 'text',
  listener: 'event',
  ref: 'ref',
  let: 'let',
};

