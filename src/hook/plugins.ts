import { listen } from './listen';
import type { HookCallError, PluginAction, PluginActionResult, PluginContent, PluginInfo, PluginResult, PluginRow, PluginSection, PluginTable } from '../shared/types';
import { errorOf, errorText } from './error-text';
import { isArray, isFunction, isString } from './natives';

export const MAX_SECTIONS = 20;
export const MAX_ROWS = 200;
export const MAX_BYTES = 64 * 1024;
export const SLOW_MS = 50;

export interface PluginTimelineRow { title: string; detail?: object; duration?: number }
export interface PluginContext { componentId: string; name: string; viewModel: any; host: Element | null; version: 1 | 2 }

type ProvidedContent = Omit<PluginContent, 'truncated'>;

/** Plugin authors copy these types from docs/antora/modules/ROOT/attachments/aurelia-devtools-plugin.d.ts */
export interface PluginRegistration {
  id: string;
  label: string;
  api: 2;
  order?: number;
  /** The plugin's own version, at most 32 characters */
  version?: string;
  panel?: () => ProvidedContent | null;
  inspector?: (ctx: PluginContext) => ProvidedContent | null;
  onAction?: (actionId: string, value: string | undefined, ctx: PluginContext | null) => unknown;
  onEdit?: (editId: string, value: string | number | boolean | null, ctx: PluginContext | null) => unknown;
  timeline?: (record: ((row: PluginTimelineRow) => void) | null) => unknown;
}

export interface PluginDeps {
  target: EventTarget;
  emit: (ids: string[]) => void;
  now: () => number;
  sanitize: (value: unknown) => unknown;
  context: (componentId: string) => PluginContext | null;
  builtIns: () => PluginRegistration[];
  recordTimeline: (label: string, row: unknown) => void;
}

type Entry = PluginRegistration & { builtIn: boolean; legacy?: boolean };

const text = (value: unknown): string | undefined => (isString(value) && value.trim() ? value.trim() : undefined);
const isObject = (value: unknown): value is Record<string, any> => !!value && typeof value === 'object';
const versionOf = (value: unknown): string | undefined => ((value = text(value)) && (value as string).length < 33 ? (value as string) : undefined);

export function createPlugins(deps: PluginDeps) {
  const registry = new Map<string, Entry>();
  const changed = () => deps.emit([...registry.keys()]);

  const all = (): Entry[] =>
    [...registry.values(), ...deps.builtIns().map((p) => ({ ...p, builtIn: true }))].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.label.localeCompare(b.label)
    );
  const find = (id: string) => all().find((p) => p.id === id);
  const head = (p: Entry) => ({ id: p.id, label: p.label, order: p.order ?? 0, builtIn: p.builtIn, version: p.version });

  function rows(raw: unknown, editable: boolean): PluginRow[] {
    if (!isArray(raw)) return [];
    return raw.filter(isObject).filter((row) => isString(row.label)).slice(0, MAX_ROWS + 1).map((row) => {
      const out: PluginRow = { label: row.label, value: deps.sanitize(row.value) };
      if (isString(row.hint)) out.hint = row.hint;
      if (editable && isString(row.edit)) out.edit = row.edit;
      return out;
    });
  }

  function table(raw: unknown): PluginTable | undefined {
    if (!isObject(raw) || !isArray(raw.columns)) return undefined;
    return { columns: raw.columns.map(String), rows: isArray(raw.rows) ? raw.rows.filter(isArray).slice(0, MAX_ROWS + 1).map((r: unknown[]) => r.map((c) => deps.sanitize(c))) : [] };
  }

  function normalize(raw: unknown, editable: boolean): PluginContent | null {
    if (!isObject(raw)) return null;
    let truncated = false;
    const cap = <T>(list: T[], max: number) => {
      if (list.length > max) truncated = true;
      return list.slice(0, max);
    };
    const sections = cap((isArray(raw.sections) ? raw.sections : []).filter(isObject), MAX_SECTIONS).map((s): PluginSection => {
      const section: PluginSection = { title: String(s.title ?? '') };
      const r = rows(s.rows, editable);
      if (r.length) section.rows = cap(r, MAX_ROWS);
      const t = table(s.table);
      if (t) section.table = { ...t, rows: cap(t.rows, MAX_ROWS) };
      return section;
    });
    const content: PluginContent = { sections };
    if (isString(raw.summary)) content.summary = raw.summary;
    const actions = (isArray(raw.actions) ? raw.actions : [])
      .filter((a: any) => isObject(a) && isString(a.id) && isString(a.label))
      .map((a: any): PluginAction => {
        const action: PluginAction = { id: a.id, label: a.label };
        if (isArray(a.choices)) action.choices = a.choices.map(String);
        if (isString(a.value)) action.value = a.value;
        return action;
      });
    if (actions.length) content.actions = actions;
    while (JSON.stringify(content).length > MAX_BYTES && content.sections.length) {
      truncated = true;
      const last = content.sections[content.sections.length - 1];
      const size = Math.max(last.rows?.length ?? 0, last.table?.rows.length ?? 0);
      if (size > 1) {
        if (last.rows) last.rows = last.rows.slice(0, Math.floor(last.rows.length / 2));
        if (last.table) last.table.rows = last.table.rows.slice(0, Math.floor(last.table.rows.length / 2));
      } else content.sections.pop();
    }
    if (truncated) content.truncated = true;
    return content;
  }

  /** the page answers synchronously, so a Promise is reported and its rejection swallowed */
  function sync(p: Entry, name: string, value: any) {
    if (isFunction(value?.then)) throw value.then(null, () => {}), `${p.label}: ${name}() returned a Promise; return synchronously`;
    return value;
  }

  function call(p: Entry, name: 'panel' | 'inspector', ctx?: PluginContext): PluginResult {
    const start = deps.now();
    try {
      const result: PluginResult = { ...head(p), content: normalize(sync(p, name, p[name]!(ctx!)), !!p.onEdit) };
      const ms = deps.now() - start;
      if (ms > SLOW_MS) result.slowMs = Math.round(ms);
      return result;
    } catch (error) {
      return { ...head(p), error: errorText(error) };
    }
  }

  function handle(pluginId: string, name: 'onAction' | 'onEdit', missing: string, componentId: string | undefined, run: (p: Entry, ctx: PluginContext | null) => unknown): PluginActionResult {
    const p = find(pluginId);
    if (!p) return { error: `Unknown plugin ${pluginId}` };
    if (!p[name]) return { error: `${p.label} has no ${missing}` };
    try {
      sync(p, name, run(p, componentId ? deps.context(componentId) : null));
      return { ok: true };
    } catch (error) {
      return errorOf(error);
    }
  }

  function legacyContent(detail: Record<string, any>, label: string): PluginContent {
    const legacyRows = (raw: unknown) =>
      (isArray(raw) ? raw : []).filter((r) => r != null).map((r) =>
        isObject(r) ? { label: text(r.label) ?? text(r.name) ?? '', value: r.value ?? r.text ?? r.details, hint: r.hint } : { label: '', value: r }
      );
    const groups = detail.sections ?? detail.blocks ?? detail.groups;
    const sections: unknown[] = isArray(groups)
      ? groups.filter(isObject).map((g) => ({ title: g.title ?? '', rows: legacyRows(g.rows ?? g.entries ?? g.items), table: g.table }))
      : [{ title: label, rows: legacyRows(detail.rows ?? detail.entries ?? detail.items) }];
    if (detail.table) sections.push({ title: label, table: detail.table });
    const summary = text(detail.summary) ?? text(detail.description);
    return { ...(summary ? { summary } : {}), sections } as PluginContent;
  }

  let session = 0;
  let timelineOn = false;
  const giveTimeline = (p: Entry, on: boolean) => {
    const mine = session;
    try {
      p.timeline?.(on ? (row: unknown) => void (mine === session && registry.get(p.id) === p && deps.recordTimeline(p.label, row)) : null);
    } catch {
      // a throwing plugin must not stop the Timeline
    }
  };

  const on = (name: string, handler: (detail: any) => void) =>
    listen(deps.target, name, (event) => handler((event as CustomEvent).detail), true);

  on('aurelia-devtools-plugin-register', (detail) => {
    if (!isObject(detail) || detail.api !== 2 || !text(detail.id) || !text(detail.label)) {
      console.warn('[Aurelia DevTools] plugin ignored, it needs api: 2, id and label:', detail);
      return;
    }
    const fn = (f: unknown) => (isFunction(f) ? f : undefined) as any;
    const old = registry.get(detail.id);
    const entry: Entry = {
      id: detail.id, label: detail.label, api: 2, builtIn: false, version: versionOf(detail.version),
      order: typeof detail.order === 'number' && Number.isFinite(detail.order) ? detail.order : 0,
      panel: fn(detail.panel), inspector: fn(detail.inspector), onAction: fn(detail.onAction), onEdit: fn(detail.onEdit), timeline: fn(detail.timeline),
    };
    registry.set(detail.id, entry);
    if (timelineOn && old) giveTimeline(old, false);
    if (timelineOn) giveTimeline(entry, true);
    changed();
  });
  on('aurelia-devtools-plugin-unregister', (detail) => {
    const old = isObject(detail) ? registry.get(String(detail.id)) : undefined;
    if (!old) return;
    registry.delete(old.id);
    if (timelineOn) giveTimeline(old, false);
    changed();
  });
  on('aurelia-devtools-panel-data', (detail) => {
    const id = isObject(detail) ? text(String(detail.id ?? detail.panelId ?? detail.name ?? '')) : undefined;
    if (!id) return;
    const label = text(detail.label) ?? text(detail.title) ?? text(detail.name) ?? id;
    const content = legacyContent(detail, label);
    const order = typeof detail.order === 'number' && Number.isFinite(detail.order) ? detail.order : 0;
    registry.set(id, { id, label, api: 2, order, builtIn: false, legacy: true, version: versionOf(detail.version), panel: () => content });
    changed();
  });
  on('aurelia-devtools-panel-remove', (detail) => {
    const id = isObject(detail) ? String(detail.id ?? detail.panelId ?? '') : '';
    if (registry.get(id)?.legacy && registry.delete(id)) changed();
  });
  on('aurelia-devtools-panel-clear', () => {
    const legacy = [...registry.values()].filter((p) => p.legacy);
    legacy.forEach((p) => registry.delete(p.id));
    if (legacy.length) changed();
  });
  try {
    deps.target.dispatchEvent(new CustomEvent('aurelia-devtools-ready', { detail: { api: 2 } }));
  } catch {
    // a page that throws in its ready listener must not break the hook
  }

  return {
    list: (): PluginInfo[] => all().map((p) => ({ ...head(p), hasPanel: !!p.panel, hasInspector: !!p.inspector, hasTimeline: !!p.timeline })),
    panels: (id?: string): PluginResult[] => all().filter((p) => p.panel && (!id || p.id === id)).map((p) => call(p, 'panel')),
    sections(componentId: string, ids?: string[]): PluginResult[] | HookCallError {
      const ctx = deps.context(componentId);
      if (!ctx) return { error: `Component ${componentId} is no longer on the page` };
      return all()
        .filter((p) => p.inspector && (!ids || ids.includes(p.id)))
        .map((p) => call(p, 'inspector', ctx));
    },
    runAction: (pluginId: string, actionId: string, value?: string, componentId?: string): PluginActionResult =>
      handle(pluginId, 'onAction', 'actions', componentId, (p, ctx) => p.onAction!(actionId, value ?? undefined, ctx)),
    editValue: (pluginId: string, editId: string, value: unknown, componentId?: string): PluginActionResult =>
      handle(pluginId, 'onEdit', 'editable values', componentId, (p, ctx) => {
        if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) throw 'Only text, numbers, true/false and null can be set';
        return p.onEdit!(String(editId), value as string | number | boolean | null, ctx);
      }),
    /** restart: Clear ends the session and hands out a fresh record */
    syncTimeline(on: boolean, restart = false): void {
      if (on === timelineOn && !(on && restart)) return;
      const users = [...registry.values()].filter((p) => p.timeline);
      if (timelineOn) users.forEach((p) => giveTimeline(p, false));
      session++;
      timelineOn = on;
      if (on) users.forEach((p) => giveTimeline(p, true));
    },
  };
}

export type Plugins = ReturnType<typeof createPlugins>;
