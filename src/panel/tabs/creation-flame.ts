import { bindable } from 'aurelia';
import { formatNumber, percent } from '../../shared/notation';
import { FRAMEWORK_URL, fileOf, frameworkArea, parseStack, siteKey, siteText, type ShownSite } from '../../shared/stack';
import type { CreationKind, CreationStack, SourceSite } from '../../shared/types';

export type KindFilter = 'all' | CreationKind;

export interface FlameNode {
  name: string;
  /** Where the frame is, as shown; empty for a node that is no frame */
  file: string;
  site: SourceSite | null;
  framework: boolean;
  /** "created by …": the innermost app frame of the heaviest stack through this node, or the framework area */
  creator: string;
  count: number;
  byKind: Record<CreationKind, number>;
  children: FlameNode[];
}

export interface FlameCell {
  id: string;
  parentId: string | null;
  depth: number;
  left: number;
  width: number;
  name: string;
  file: string;
  count: number;
  share: string;
  kind: CreationKind;
  framework: boolean;
  merged: boolean;
  site: SourceSite | null;
  creator: string;
  title: string;
  style: string;
  className: string;
}

export const MAX_FLAME_CELLS = 2000;
const MIN_SHARE = 0.005;
const KINDS: CreationKind[] = ['component', 'view', 'binding', 'subscription'];
export const KIND_OPTIONS: Array<{ kind: KindFilter; label: string; one: string; plural: string }> = [
  { kind: 'all', label: 'All', one: 'creation', plural: 'creations' },
  { kind: 'component', label: 'Components', one: 'component', plural: 'components' },
  { kind: 'view', label: 'Views', one: 'view', plural: 'views' },
  { kind: 'binding', label: 'Bindings', one: 'binding', plural: 'bindings' },
  { kind: 'subscription', label: 'Subscriptions', one: 'subscription', plural: 'subscriptions' },
];

const emptyKinds = (): Record<CreationKind, number> => ({ component: 0, view: 0, binding: 0, subscription: 0 });
const newNode = (name: string, site: SourceSite | null, framework: boolean, file = ''): FlameNode => ({ name, file, site, framework, creator: '', count: 0, byKind: emptyKinds(), children: [] });
const sumOf = (byKind: Record<CreationKind, number>, kind: KindFilter): number => (kind === 'all' ? KINDS.reduce((sum, k) => sum + byKind[k], 0) : byKind[kind]);

export const MAX_MAPPED_SITES = 2000;

/** The distinct sites to map through the page's source maps, heaviest stacks first, at most `max`; extension frames left out. */
export function creationSites(stacks: CreationStack[], max = MAX_MAPPED_SITES): SourceSite[] {
  const sites = new Map<string, SourceSite>();
  for (const { stack } of [...stacks].sort((a, b) => b.count - a.count)) {
    for (const { site } of parseStack(stack)) {
      if (sites.size >= max) return [...sites.values()];
      if (site && !site.url.startsWith('chrome-extension:')) sites.set(siteKey(site), site);
    }
  }
  return [...sites.values()];
}

interface PathStep { key: string; name: string; file: string; site: SourceSite | null; framework: boolean }

/** The recorded stacks as one tree, outermost frame first, children widest first. `origins` holds what to show of a site and its original file, which tells the frames of a bundle apart. */
export function mergeCreations(stacks: CreationStack[], options: { kind: KindFilter; hideFramework: boolean; origins?: Map<string, ShownSite> | null }): FlameNode {
  const root = newNode('All creations', null, false);
  const index = new Map<FlameNode, Map<string, FlameNode>>();
  const weight = new Map<FlameNode, number>();
  for (const { kind, stack, count } of stacks) {
    if (options.kind !== 'all' && kind !== options.kind) continue;
    root.count += count;
    root.byKind[kind] += count;
    const frames = parseStack(stack).map(({ fn, site }) => {
      const place = site && options.origins?.get(siteKey(site));
      const where = site ? place?.url ?? site.url : '';
      const file = place ? siteText(place) : where && fileOf(where);
      return { key: `${fn}@${site && siteKey(site)}`, name: fn ?? '(anonymous)', file, site, where, framework: !!where && FRAMEWORK_URL.test(where) };
    });
    const app = frames.find((frame) => frame.site && !frame.framework);
    const area = frames.map((frame) => frame.framework && frameworkArea(frame.where)).find(Boolean) || null;
    const creator = app ? `created by ${app.name}() (${app.file})` : `created by the framework${area ? ` (${area})` : ''}`;
    const path: PathStep[] = !options.hideFramework ? frames.reverse()
      : app ? frames.filter((frame) => !frame.framework).reverse()
        : [{ key: `framework:${area}`, name: area ? `Framework (${area})` : 'Framework', file: '', site: null, framework: true }];
    let node = root;
    for (const { key, name, file, site, framework } of path) {
      let children = index.get(node);
      if (!children) index.set(node, (children = new Map()));
      let child = children.get(key);
      if (!child) {
        children.set(key, (child = newNode(name, site, framework, file)));
        node.children.push(child);
      }
      child.count += count;
      child.byKind[kind] += count;
      if (count > (weight.get(child) ?? 0)) {
        weight.set(child, count);
        child.creator = creator;
      }
      node = child;
    }
  }
  const sort = (node: FlameNode): void => {
    node.children.sort((a, b) => b.count - a.count);
    node.children.forEach(sort);
  };
  sort(root);
  return root;
}

const dominant = (byKind: Record<CreationKind, number>): CreationKind => KINDS.reduce((best, kind) => (byKind[kind] > byKind[best] ? kind : best), KINDS[0]);

/** Cells of the top-down graph, breadth first so the cap cuts the deepest rows; the root itself is not drawn. */
export function layoutFlame(root: FlameNode): FlameCell[] {
  const cells: FlameCell[] = [];
  if (!root.count) return cells;
  const total = root.count;
  const queue: Array<{ node: FlameNode; id: string | null; depth: number; left: number }> = [{ node: root, id: null, depth: -1, left: 0 }];
  let n = 0;
  const push = (parentId: string | null, depth: number, left: number, node: FlameNode, merged: boolean): FlameCell => {
    const width = (node.count / total) * 100;
    const share = percent(node.count, total);
    const { file } = node;
    const kind = dominant(node.byKind);
    const creator = node.creator === `created by ${node.name}() (${file})` ? '' : node.creator;
    const cell: FlameCell = {
      id: `f${n++}`,
      parentId,
      depth,
      left,
      width,
      name: node.name,
      file,
      count: node.count,
      share,
      kind,
      framework: node.framework,
      merged,
      site: node.site,
      creator,
      title: `${node.name}${file ? ` · ${file}` : ''} · ${formatNumber(node.count)} created (${share})${creator ? ` · ${creator}` : ''}`,
      style: `left: ${left}%; width: ${width}%; top: calc(${depth} * var(--row))`,
      className: `flame-cell flame-${kind}${node.framework ? ' flame-framework' : ''}${merged ? ' flame-more' : ''}`,
    };
    cells.push(cell);
    return cell;
  };
  while (queue.length && cells.length < MAX_FLAME_CELLS) {
    const { node, id, depth, left } = queue.shift()!;
    let x = left;
    const tiny = newNode('…', null, false);
    for (const child of node.children) {
      if (child.count / total < MIN_SHARE) {
        tiny.count += child.count;
        KINDS.forEach((kind) => (tiny.byKind[kind] += child.byKind[kind]));
        continue;
      }
      if (cells.length >= MAX_FLAME_CELLS) break;
      const cell = push(id, depth + 1, x, child, false);
      queue.push({ node: child, id: cell.id, depth: depth + 1, left: x });
      x += cell.width;
    }
    if (tiny.count && cells.length < MAX_FLAME_CELLS) push(id, depth + 1, x, tiny, true);
  }
  return cells;
}

export class CreationFlame {
  @bindable stacks: CreationStack[] = [];
  @bindable unavailable: CreationKind[] = [];
  @bindable totals: Record<CreationKind, number> | null = null;
  @bindable origins: Map<string, ShownSite> | null = null;
  @bindable open: ((site: SourceSite) => void) | null = null;
  @bindable openInEditor: ((site: SourceSite) => void) | null = null;

  kind: KindFilter = 'all';
  framework = false;
  cells: FlameCell[] = [];
  depth = 0;
  selectedId: string | null = null;
  root?: HTMLElement;

  readonly formatNumber = formatNumber;
  readonly kinds = KIND_OPTIONS;

  binding(): void {
    this.rebuild();
  }

  stacksChanged(): void {
    this.rebuild();
  }

  originsChanged(): void {
    this.rebuild();
  }

  setKind(kind: KindFilter): void {
    if (this.isMissing(kind)) return;
    this.kind = kind;
    this.rebuild();
  }

  toggleFramework(): void {
    this.framework = !this.framework;
    this.rebuild();
  }

  /** Its creation point was not found in this app */
  private isMissing(kind: KindFilter): boolean {
    return kind !== 'all' && !!this.unavailable?.includes(kind);
  }

  get kindButtons(): Array<{ kind: KindFilter; label: string; count: string; pressed: boolean; empty: boolean; disabled: boolean; title: string | null }> {
    const totals = this.totals;
    const sampled = this.sampledByKind;
    return this.kinds.map(({ kind, label }) => {
      const disabled = this.isMissing(kind);
      const created = totals ? sumOf(totals, kind) : 0;
      const kept = sumOf(sampled, kind);
      const count = !created ? '' : kept < created ? `${formatNumber(kept)} of ${formatNumber(created)}` : formatNumber(created);
      return { kind, label, count, pressed: kind === this.kind, empty: !!totals && !created, disabled, title: disabled ? 'Not found in this app' : null };
    });
  }

  private get sampledByKind(): Record<CreationKind, number> {
    const byKind = emptyKinds();
    for (const { kind, count } of this.stacks ?? []) byKind[kind] += count;
    return byKind;
  }

  get selected(): FlameCell | null {
    return this.cells.find((cell) => cell.id === this.selectedId) ?? null;
  }

  get tabStop(): string | null {
    return this.selectedId ?? this.cells[0]?.id ?? null;
  }

  get graphStyle(): string {
    return `height: calc(${this.depth} * var(--row))`;
  }

  get emptyText(): string {
    const { one, plural } = KIND_OPTIONS.find((option) => option.kind === this.kind) ?? KIND_OPTIONS[0];
    const created = this.totals ? sumOf(this.totals, this.kind) : 0;
    if (!created) return `No ${plural} created while recording.`;
    return `${formatNumber(created)} ${created === 1 ? one : plural} created, no stacks kept: recording hit its limit.`;
  }

  select(id: string): void {
    this.selectedId = id;
  }

  openSelected(): void {
    const site = this.selected?.site;
    if (site) this.open?.(site);
  }

  openSelectedInEditor(): void {
    const site = this.selected?.site;
    if (site) this.openInEditor?.(site);
  }

  onKeydown(event: KeyboardEvent): boolean {
    const current = this.selected ?? this.cells[0];
    if (!current || event.ctrlKey || event.metaKey || event.altKey) return true;
    let next: FlameCell | undefined;
    const row = this.cells.filter((cell) => cell.depth === current.depth);
    const at = row.indexOf(current);
    switch (event.key) {
      case 'ArrowDown':
        next = this.cells.find((cell) => cell.parentId === current.id);
        break;
      case 'ArrowUp':
        next = this.cells.find((cell) => cell.id === current.parentId);
        break;
      case 'ArrowRight':
        next = row[at + 1];
        break;
      case 'ArrowLeft':
        next = row[at - 1];
        break;
      case 'Enter':
      case ' ':
        next = current;
        break;
      default:
        return true;
    }
    if (next) {
      this.selectedId = next.id;
      queueMicrotask(() => this.root?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus());
    }
    event.preventDefault();
    return false;
  }

  rebuild(): void {
    this.cells = layoutFlame(mergeCreations(this.stacks ?? [], { kind: this.kind, hideFramework: !this.framework, origins: this.origins }));
    this.depth = this.cells.reduce((max, cell) => Math.max(max, cell.depth + 1), 0);
    this.selectedId = null;
  }
}
