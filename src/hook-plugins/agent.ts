import type { AgentToolDeps, lineOf, Own } from '../hook/agent-tools';
import { isArray } from '../hook/natives';
import { cancelText } from '../shared/cancel-text';
import { HIDDEN } from '../shared/hide-secrets';
import { TIMELINE_LAYERS, type ComponentNode, type ComponentTreeSnapshot, type HookCallError, type RecentUpdate, type TimelineRow, type TimelineSnapshot } from '../shared/types';
import type { PluginKit } from './kit';

interface AgentNode { id: string; name: string; kind: string; item?: string; dialog?: true; children: AgentNode[]; more?: number }
const MAX_NODES = 2000;

const unknown = (what: string, list: string[]) => ({ error: `Unknown ${what}. See ${what}s.`, [`${what}s`]: list });
const next = (tool: string, args: object, force?: object) => ({ ok: true, force, next: { tool: `aurelia_${tool}`, args } });
const shows = (result: any, area: string, id?: string) => (result.error ? result : next('read', { area, id }));

// a watched property has its name in the title, not as a key over its values
function agentRow({ id, t, layer, title, componentId, componentName, duration, payload, detail, cause, stack, site }: TimelineRow, secret: RegExp | null, rows: TimelineRow[], namesSecret: PluginKit['namesSecret']) {
  const change = detail?.change;
  if (change && secret && namesSecret(title.slice(componentName?.length), secret)) {
    detail = { ...detail, from: HIDDEN, to: HIDDEN };
    payload = HIDDEN;
  }
  if (layer === 'navigation') {
    // the router's instruction objects; detail has the path
    const event: { reason?: string; instructions: undefined } = { ...(payload as object), instructions: undefined };
    if (event.reason) event.reason = cancelText(event.reason, rows.some((row) => row.layer === layer && row.detail?.error && row.detail.id === detail?.id));
    payload = event;
  }
  return { id, t, layer, title, componentId, componentName, duration, payload, detail, cause, stack: (change && stack) || undefined, site: change && !stack ? site : undefined };
}

/** The answers and actions only agents ask for. build/hook.js checks the setting first and applies Hide values to the values answered, so only what a key does not show is hidden here. hook: the hook on the page with this script's methods */
export const agentTools = (hook: any, { namesSecret, previewHolds }: Pick<PluginKit, 'namesSecret' | 'previewHolds'>) => ({
  /** null when nothing has the rootId */
  agentTree({ name, rootId, depth = Infinity }: { name?: unknown; rootId?: unknown; depth?: any }, line: typeof lineOf) {
    const tree: ComponentTreeSnapshot | HookCallError = hook.getComponentTreeV2();
    if ('error' in tree) return tree;
    const items: Record<string, string> = hook.getItemTexts();
    const root = rootId && line(tree.apps, rootId)?.at(-1);
    if (rootId && !root) return null;
    const find = name ? String(name).toLowerCase() : '';
    const matches: Omit<AgentNode, 'children'>[] = [];
    let count = 0;
    let truncated: true | undefined;
    const trim = (nodes: ComponentNode[], level = 0): AgentNode[] => {
      const out: AgentNode[] = [];
      for (const node of nodes) {
        if (count >= MAX_NODES) {
          truncated = true;
          break;
        }
        count++;
        const item = { id: node.componentId, name: node.name, kind: node.kind, item: items[node.componentId], dialog: node.dialog };
        if (find && [item.name, item.item].some((text) => text?.toLowerCase().includes(find))) matches.push(item);
        const more = level >= depth && node.children.length;
        out.push(more ? { ...item, children: [], more } : { ...item, children: trim(node.children, level + 1) });
      }
      return out;
    };
    const components = trim(root ? [root] : tree.apps);
    return { version: tree.version, ...(find ? { matches } : { components }), truncated };
  },
  /** Starts, stops or reads the recording; null when an agent did not start it. own: the claim, which build/hook.js keeps; valueAt reads the watched value with Hide values */
  agentRecord(action: string, watch: string | undefined, deps: AgentToolDeps, own: Own, valueAt: (id: string, path: string) => { error?: string; value?: unknown }) {
    // the hook's configureTimeline is the wrapper from installAgentTools, which begins and ends the claim
    const { configureTimeline, getTimeline } = deps.hooks;
    const config = getTimeline(Infinity).config;
    if (action === 'start') {
      if (config.recording && watch) return { ...config, note: 'Already recording, so watch did not start. Stop the recording first.' };
      if (watch) {
        const [, id, path] = /^(aui-\d+)\.(.+)/.exec(watch) ?? [];
        if (!path) return { error: 'watch takes a component id and a property, like aui-3.value or aui-3.order.status.' };
        const found = valueAt(id, path);
        if ('error' in found) return found;
        if (JSON.stringify(found.value)?.includes(`"${HIDDEN}"`)) return { error: `${path} is hidden by Hide values.` };
        const error = deps.watch(id, path, own.off());
        if (error) return error;
      }
      if (config.recording) return { ...config, note: deps.follow(true) ? 'Already recording' : 'Already recording; messages are recorded now too' };
      own.watch = watch;
      const started = configureTimeline({ recording: true, agent: true });
      if (started.error) own.end();
      return { ...started, watch };
    }
    if (action === 'status') return { ...config, watch: own.watch };
    if (action !== 'stop') return { error: 'action must be start, stop, status or rows' };
    if (own.tl) return configureTimeline({ recording: false });
    return deps.follow(false) ? { ...config, note: 'Only the messages stopped: an agent did not start the Timeline.' } : null;
  },
  /** gone: the watched property whose watch is over */
  agentRows(secret: RegExp | null, limit: unknown, layer?: string, gone?: string | false) {
    const snapshot: TimelineSnapshot | HookCallError = hook.getTimeline();
    if ('error' in snapshot) return snapshot;
    const count = Math.min(500, Math.max(1, Math.floor(Number(limit) || 100)));
    const picked = snapshot.rows.filter((row) => !layer || row.layer === layer).slice(-count);
    const { recording, layers } = snapshot.config;
    const missing = recording ? TIMELINE_LAYERS.filter((name) => (!layer || name === layer) && !layers.includes(name)) : [];
    const notes = [
      !recording && 'The Timeline is not recording. Start it with aurelia_timeline or in the Aurelia panel.',
      missing.length && `Not recorded, because these layers are off in the panel: ${missing.join(', ')}.`,
      // only the agent's own watch has an empty stack, when the writer is gone
      picked.some(({ stack }) => stack === '') && 'A change here is reported later, so the writer is not known; cause says what started it. For a getter, or a property bound to one, watch what the getter reads (comesFrom in reactivity).',
      gone && `${gone} is no longer watched: its component or an object on its path was replaced or removed.`,
    ].filter(Boolean);
    return { recording, rows: picked.map((row) => agentRow(row, secret, snapshot.rows, namesSecret)), note: notes.join(' ') || undefined };
  },
  agentUpdates(secret: RegExp | null, updates: RecentUpdate[]) {
    if (!secret) return updates;
    return updates.map((update) => {
      // a cut expression may have lost the hidden name
      const all = update.expression.endsWith('…') || namesSecret(`${update.expression} ${update.target}`, secret);
      const shown = (text?: string) => text && (all || previewHolds(text, secret) ? HIDDEN : text);
      return { ...update, value: shown(update.value), previous: shown(update.previous) };
    });
  },
  /** What aurelia_act runs; answers the call that shows the effect */
  agentChange({ action, id, choice, app = 0, channel, store, name, payload, locale }: Record<string, any>) {
    if (action === 'force' || action === 'restore') {
      const result = action === 'force' ? hook.forceBranch(id, choice, true) : hook.restoreBranch(id);
      return result.error ? result : next('component_tree', { rootId: id }, result.force);
    }
    const json = JSON.stringify(payload);
    if (action === 'publish') {
      const channels = hook.getMessagingSnapshot().apps?.[app]?.channels;
      if (isArray(channels) && !channels.some((known) => known.name === channel)) return unknown('channel', channels.filter((known) => !known.framework).map((known) => known.name));
      return shows(hook.publishMessage(app, channel, json, undefined, 'agent'), 'messages', channel);
    }
    if (action === 'dispatch') {
      // reading a store starts its log, so the action is in it
      const { actionNames } = hook.getStoreSnapshot(store);
      const result = hook.storeDispatch(store, json, name, 'agent');
      return result.error ? { ...result, actionNames } : shows(result, 'store', store);
    }
    if (action === 'validate') return shows(hook.validationRun(id, action), 'forms', String(id).split(':')[0]);
    const { locales = [], loaded = [] } = hook.i18nSnapshot() ?? {};
    return [...locales, ...loaded].includes(locale) ? shows(hook.i18nSetLocale(locale), 'i18n') : unknown('locale', locales);
  },
});
