import { bindable, INode, queueTask, resolve } from 'aurelia';
import { textMatcher, TextMatcher } from '../text-match';

export interface TreeBadge {
  text: string;
  word: string;
  /** A live counter: shown and read out, but never matched by search */
  count?: boolean;
  className?: string;
  title?: string;
}

const searchable = (badges: TreeBadge[], matcher: TextMatcher) => badges.some((b) => !b.count && (matcher.test(b.word) || matcher.test(b.text)));

export interface TreeItem {
  id: string;
  label: string;
  badges?: TreeBadge[];
  children: TreeItem[];
  current?: string;
  describedBy?: string;
  highlightId?: string | null;
  keyshortcuts?: string;
  title?: string;
  className?: string;
  /** Initial state the first time this id appears; the user's toggles win afterwards */
  collapsed?: boolean;
}

export interface TreeRow {
  id: string;
  label: string;
  badges: TreeBadge[];
  level: number;
  setsize: number;
  posinset: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean | undefined;
  hidden: boolean;
  matchBefore: string;
  match: string;
  matchAfter: string;
  ariaLabel: string;
  current: string | undefined;
  describedBy: string | undefined;
  highlightId: string | null;
  keyshortcuts: string | undefined;
  title: string | undefined;
  className: string;
}

interface Place {
  item: TreeItem;
  parentId: string | null;
  siblings: TreeItem[];
}

const TYPE_AHEAD_RESET_MS = 500;

function indexTree(items: TreeItem[], parentId: string | null = null, out = new Map<string, Place>()): Map<string, Place> {
  for (const item of items) {
    out.set(item.id, { item, parentId, siblings: items });
    indexTree(item.children, item.id, out);
  }
  return out;
}

/** Flat WAI-ARIA tree: one repeat over visible rows, roving tabindex, type-ahead and in-place filtering. No hook calls. */
export class TreeView {
  @bindable nodes: TreeItem[] = [];
  @bindable selectedId: string | null = null;
  @bindable filter = '';
  @bindable regex = false;
  @bindable label = 'Components';
  @bindable busy = false;
  /** row id -> `$auN`; kept out of badges so it is neither searchable nor stale between snapshots */
  @bindable hints: Record<string, string> = {};
  @bindable hintDescriptions: Record<string, string> = {};
  @bindable onSelect: ((id: string) => void) | null = null;
  @bindable onFocus: ((id: string) => void) | null = null;
  @bindable onOpen: ((id: string) => void) | null = null;
  /** the row under the page picker's pointer */
  @bindable hoverId: string | null = null;

  collapsed: Record<string, boolean> = {};
  focusedId: string | null = null;

  private index = new Map<string, Place>();
  private typed = '';
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly host = resolve(INode) as HTMLElement;

  binding(): void {
    this.index = indexTree(this.nodes ?? []);
    this.applyInitialCollapse(new Map());
  }

  private applyInitialCollapse(previous: Map<string, Place>): void {
    for (const [id, { item }] of this.index) {
      if (item.collapsed !== undefined && !previous.has(id) && !(id in this.collapsed)) this.collapsed[id] = item.collapsed;
    }
  }

  detaching(): void {
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = null;
  }

  hoverIdChanged(id: string | null): void {
    if (id) queueMicrotask(() => this.rowElement(id)?.scrollIntoView({ block: 'nearest' }));
  }

  nodesChanged(nodes: TreeItem[]): void {
    const previous = this.index;
    this.index = indexTree(nodes ?? []);
    this.applyInitialCollapse(previous);
    const focused = this.focusedId;
    if (!focused || this.index.has(focused)) return;
    const hadFocus = this.host.contains(document.activeElement);
    this.focusedId = this.survivorOf(focused, previous);
    if (hadFocus) this.focusLater(this.focusedId);
  }

  // Next sibling, else previous sibling, else the nearest surviving ancestor
  private survivorOf(id: string, previous: Map<string, Place>): string | null {
    let place = previous.get(id);
    while (place) {
      const at = place.siblings.findIndex((s) => s.id === place!.item.id);
      const next = place.siblings.slice(at + 1).find((s) => this.index.has(s.id));
      const prev = place.siblings.slice(0, at).reverse().find((s) => this.index.has(s.id));
      if (next || prev) return (next ?? prev)!.id;
      if (place.parentId && this.index.has(place.parentId)) return place.parentId;
      place = place.parentId ? previous.get(place.parentId) : undefined;
    }
    return null;
  }

  get matcher(): TextMatcher | null {
    const matcher = textMatcher(this.filter ?? '', this.regex);
    return (this.filter ?? '').trim() && !matcher.invalid ? matcher : null;
  }

  get rows(): TreeRow[] {
    const matcher = this.matcher;
    const rows: TreeRow[] = [];
    const visit = (items: TreeItem[], level: number, parentId: string | null): boolean => {
      let anyVisible = false;
      items.forEach((item, i) => {
        const badges = item.badges ?? [];
        const hasChildren = item.children.length > 0;
        const hit = matcher?.find(item.label) ?? null;
        const matches = !!matcher && (!!hit || searchable(badges, matcher));
        const open = matcher ? true : !this.collapsed[item.id];
        const row: TreeRow = {
          id: item.id,
          label: item.label,
          badges,
          level,
          setsize: items.length,
          posinset: i + 1,
          parentId,
          hasChildren,
          expanded: hasChildren ? open : undefined,
          hidden: false,
          matchBefore: hit ? item.label.slice(0, hit.at) : item.label,
          match: hit ? item.label.slice(hit.at, hit.at + hit.length) : '',
          matchAfter: hit ? item.label.slice(hit.at + hit.length) : '',
          ariaLabel: [item.label, ...badges.map((b) => b.word)].filter(Boolean).join(', '),
          current: item.current,
          describedBy: item.describedBy,
          highlightId: item.highlightId === undefined ? item.id : item.highlightId,
          keyshortcuts: item.keyshortcuts,
          title: item.title,
          className: item.className ?? '',
        };
        rows.push(row);
        const childVisible = hasChildren && open ? visit(item.children, level + 1, item.id) : false;
        row.hidden = !!matcher && !matches && !childVisible;
        anyVisible ||= !row.hidden;
      });
      return anyVisible;
    };
    visit(this.nodes ?? [], 1, null);
    return rows;
  }

  get visibleRows(): TreeRow[] {
    return this.rows.filter((row) => !row.hidden);
  }

  get matchIds(): string[] {
    const matcher = this.matcher;
    return matcher ? this.rows.filter((row) => !row.hidden && (row.match || searchable(row.badges, matcher))).map((row) => row.id) : [];
  }

  get matchCount(): number {
    return this.matchIds.length;
  }

  get totalCount(): number {
    return this.index.size;
  }

  get tabbableId(): string | null {
    const visible = this.visibleRows;
    const has = (id: string | null) => !!id && visible.some((row) => row.id === id);
    if (has(this.focusedId)) return this.focusedId;
    if (has(this.selectedId)) return this.selectedId;
    return visible[0]?.id ?? null;
  }

  rowElement(id: string): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(`[id="tree-${CSS.escape(id)}"]`);
  }

  focusRow(id: string | null): void {
    if (!id) return;
    this.focusedId = id;
    this.rowElement(id)?.focus();
    this.onFocus?.(id);
  }

  focusLater(id: string | null): void {
    queueTask(() => this.focusRow(id));
  }

  /** Expands every ancestor of id so its row is rendered. */
  reveal(id: string): void {
    for (let parent = this.index.get(id)?.parentId; parent; parent = this.index.get(parent)?.parentId) {
      this.collapsed[parent] = false;
    }
  }

  activate(id: string): void {
    this.focusedId = id;
    this.onSelect?.(id);
  }

  open(id: string): void {
    this.onOpen?.(id);
  }

  onRowFocus(id: string): void {
    this.focusedId = id;
  }

  toggle(id: string, event?: Event): void {
    event?.stopPropagation();
    this.collapsed[id] = !this.collapsed[id];
  }

  onKeydown(event: KeyboardEvent): void {
    const visible = this.visibleRows;
    const current = this.tabbableId;
    const at = visible.findIndex((row) => row.id === current);
    const row = visible[at];
    if (!row) return;

    let target: string | null | undefined;
    switch (event.key) {
      case 'ArrowDown':
        target = visible[at + 1]?.id;
        break;
      case 'ArrowUp':
        target = visible[at - 1]?.id;
        break;
      case 'ArrowRight':
        if (row.hasChildren && !row.expanded) this.collapsed[row.id] = false;
        else if (row.hasChildren) target = visible[at + 1]?.id;
        break;
      case 'ArrowLeft':
        if (row.hasChildren && row.expanded && !this.matcher) this.collapsed[row.id] = true;
        else target = row.parentId;
        break;
      case 'Home':
        target = visible[0]?.id;
        break;
      case 'End':
        target = visible[visible.length - 1]?.id;
        break;
      case '*':
        for (const sibling of this.index.get(row.id)?.siblings ?? []) {
          if (sibling.children.length) this.collapsed[sibling.id] = false;
        }
        break;
      case 'Enter':
        if (event.altKey) {
          this.open(row.id);
          event.stopPropagation();
        } else this.activate(row.id);
        break;
      case ' ':
        this.activate(row.id);
        break;
      default:
        if (!this.typeAhead(event, visible, at)) return;
    }
    event.preventDefault();
    if (target) this.focusRow(target);
  }

  private typeAhead(event: KeyboardEvent, visible: TreeRow[], at: number): boolean {
    if (event.key.length !== 1 || event.ctrlKey || event.altKey || event.metaKey) return false;
    this.typed += event.key.toLowerCase();
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => {
      this.typed = '';
      this.typedTimer = null;
    }, TYPE_AHEAD_RESET_MS);
    // a repeated single character cycles through rows starting with it
    const prefix = [...this.typed].every((c) => c === this.typed[0]) ? this.typed[0] : this.typed;
    const ordered = [...visible.slice(at + 1), ...visible.slice(0, at + 1)];
    const hit = ordered.find((row) => row.label.toLowerCase().startsWith(prefix));
    if (hit) this.focusRow(hit.id);
    return true;
  }
}
