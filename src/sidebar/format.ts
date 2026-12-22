import { ConsolePathSegment, ElementBinding, Property, SourceSite } from '../shared/types';
import { HIDDEN, hideInJson, stringifyHidden } from '../shared/hide-secrets';
import { previewValue } from '../shared/value-preview';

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

// '' for an entry without values (an older hook, or a write without an argument)
export function valuesText({ value, previous }: { value?: string; previous?: string }, before = '', after = ''): string {
  if (value === undefined) return '';
  return `${before}${previous === undefined ? value : `${previous} → ${value}`}${after}`;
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

/** `<counter>` + ['items', 0, 'name'] -> `<counter>.items[0].name`; a prefix ending in a space takes the first key bare. */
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

export const siteLabel = (site: SourceSite): string => `${site.url.split(/[?#]/)[0].split('/').pop()}:${site.line}`;

export const BINDING_TYPE_LABELS: Record<string, string> = {
  interpolation: 'text',
  listener: 'event',
  ref: 'ref',
  let: 'let',
};

const COMMANDS: Record<string, string> = { oneTime: 'one-time', fromView: 'from-view' };

/** A binding as a template would write it: `value.bind="name"`, `click.trigger="save()"`, `${email}` */
export function writtenBinding({ type, expression, target, mode, attr }: ElementBinding): string {
  if (type === 'listener') return `${target}.trigger="${expression}"`;
  if (type === 'ref') return `ref="${expression}"`;
  if (type === 'interpolation') {
    const text = expression.includes('${') ? expression : '${' + expression + '}';
    return target === 'text' || target === 'textContent' ? text : `${target}="${text}"`;
  }
  const command = (mode && COMMANDS[mode]) || 'bind';
  if (!attr) return `${target}.${command}="${expression}"`;
  return target === 'value' ? `${attr}.${command}="${expression}"` : `${attr}="${target}.${command}: ${expression}"`;
}

const MODE_DIRECTIONS: Record<string, string> = {
  oneTime: 'set once from the parent',
  toView: 'parent → component',
  fromView: 'component → parent',
  twoWay: 'parent ⇄ component',
};

/** "twoWay: parent ⇄ component"; `element` names a DOM target instead of a component */
export function modeTitle(mode: string | null | undefined, target: 'component' | 'element' = 'component'): string {
  const direction = mode ? MODE_DIRECTIONS[mode] : undefined;
  if (!direction) return '';
  return `${mode}: ${target === 'element' ? direction.replace('component', 'element') : direction}`;
}

const FROM_VIEW_TITLE = 'Written by the view (fromView); changing it in code updates nothing.';

/** Why the view does not follow a property; null when Aurelia observes it; `fromView`: its only bindings write it from the view */
export function observeTitle(name: string, observe: Property['observe'], version: number | null, fromView = false): string | null {
  if (observe === 'none' && fromView) return FROM_VIEW_TITLE;
  if (observe === 'none') {
    const fix = version === 1 ? 'Bind it directly or make it @observable (or use BindingEngine.propertyObserver).' : 'Bind it directly, make it @observable, or @watch it.';
    return `Not observed: changing ${name} does not update the view. ${fix} Reads inside a method called from the template are not tracked.`;
  }
  if (observe === 'unread') return `Not read by this component's view: changing ${name} runs its change callback, if it has one, but updates nothing here.`;
  if (observe !== 'dirty') return null;
  return version === 1
    ? `Dirty-checked: Aurelia re-reads ${name} every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change.`
    : `Dirty-checked: Aurelia cannot observe ${name} (its getter is not configurable) and re-reads it on a timer.`;
}
