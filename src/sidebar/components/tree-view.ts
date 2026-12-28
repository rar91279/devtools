import { bindable, INode, queueTask, resolve } from 'aurelia';
import { nameMatcher, textMatcher, TextMatcher } from '../text-match';
import { movedTo } from '../list-keys';
import { VIRTUAL_MIN_ROWS, windowOf } from '../virtual-window';
import { opensWith } from '../../shared/sentences';

export interface TreeBadge {
  text: string;
  word: string;
  /** A live counter: shown and read out, but never matched by search */
  count?: boolean;
  /** An older word for the same badge, still matched by search */
  alias?: string;
  className?: string;
  title?: string;
  /** Set on the row's copy when Find matches only this badge's text */
  mark?: { before: string; match: string; after: string };
}

export const searchable = (badges: TreeBadge[], matcher: TextMatcher) => badges.some((b) => !b.count && (matcher.test(b.word) || matcher.test(b.text) || (!!b.alias && matcher.test(b.alias))));

function markBadge(badges: TreeBadge[], matcher: TextMatcher): TreeBadge[] {
  const i = badges.findIndex((badge) => !badge.count && matcher.find(badge.text));
  if (i < 0) return badges;
  const { text } = badges[i];
  const hit = matcher.find(text)!;
  const shown = [...badges];
  shown[i] = { ...badges[i], mark: { before: text.slice(0, hit.at), match: text.slice(hit.at, hit.at + hit.length), after: text.slice(hit.at + hit.length) } };
  return shown;
}

export interface TreeItem {
  id: string;
  label: string;
  /** The name inside the label, for search and type-ahead, when the label says more */
  name?: string;
  /** Template code behind the name, cut to the row; never matched by search */
  condition?: string;
  /** Text of the page behind the name, matched by search */
  itemText?: string;
  badges?: TreeBadge[];
  children: TreeItem[];
  current?: string;
  describedBy?: string;
  highlightId?: string | null;
  keyshortcuts?: string;
  title?: string;
  /** Where its double-click leads, for the tooltip of its name */
  opens?: string;
  className?: string;
  /** Initial state the first time this id appears; the user's toggles win afterwards */
  collapsed?: boolean;
  /** Set on rows whose children load on expand (frame rows): true shows the row expandable before they load, and its toggles reach onToggle */
  lazy?: boolean;
  /** Names a group and is never a match itself */
  heading?: boolean;
}

export interface TreeRow {
  id: string;
  label: string;
  name: string;
  nameTitle: string;
  condition: string | undefined;
  itemText: string | undefined;
  badges: TreeBadge[];
  level: number;
  setsize: number;
  posinset: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean | undefined;
  hidden: boolean;
  matched: boolean;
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
const FALLBACK_ROW_PX = 20;

function scrollerOf(body: HTMLElement): HTMLElement {
  for (let el: HTMLElement | null = body; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    const scrolls = style.overflowY === 'auto' || style.overflowY === 'scroll';
    // the panel unbounds the tree body, so an outer pane scrolls it
    if (scrolls && !(el === body && style.maxHeight === 'none')) return el;
  }
  return body;
}

function indexTree(items: TreeItem[], parentId: string | null = null, out = new Map<string, Place>()): Map<string, Place> {
  for (const item of items) {
    out.set(item.id, { item, parentId, siblings: items });
    indexTree(item.children, item.id, out);
  }
  return out;
}

/** Flat WAI-ARIA tree: one repeat over visible rows, roving tabindex, type-ahead and in-place filtering. No hook calls. */
/** Search text plus a further test a row must pass; set as one value so a change walks the tree once */
export interface TreeSearch {
  text: string;
  test: ((item: TreeItem) => boolean) | null;
}

export class TreeView {
  @bindable nodes: TreeItem[] = [];
  @bindable selectedId: string | null = null;
  @bindable filter = '';
  @bindable regex = false;
  /** Replaces `filter` when set */
  @bindable search: TreeSearch | null = null;
  @bindable label = 'Components';
  @bindable busy = false;
  /** row id -> `$auN`; kept out of badges so it is neither searchable nor stale between snapshots */
  @bindable hints: Record<string, string> = {};
  @bindable hintDescriptions: Record<string, string> = {};
  @bindable onSelect: ((id: string) => void) | null = null;
  @bindable onFocus: ((id: string) => void) | null = null;
  @bindable onOpen: ((id: string) => void) | null = null;
  /** Expanding or collapsing a lazy row (one with `lazy` set) */
  @bindable onToggle: ((id: string, expanded: boolean) => void) | null = null;
  /** the row under the page picker's pointer */
  @bindable hoverId: string | null = null;

  collapsed: Record<string, boolean> = {};
  /** Rows closed while a filter opens every other one; the next filter starts open again */
  private closed: Record<string, boolean> = {};
  private filterOn = false;
  focusedId: string | null = null;
  /** What had the focus when focusRow asked for a row that is not listed yet */
  private askedFrom: Element | null = null;
  rows: TreeRow[] = [];
  visibleRows: TreeRow[] = [];
  /** A field, not a getter: observing a getter would subscribe to every row of every search */
  matchIds: string[] = [];
  /** A visible row with children is collapsed; any collapsed row out of sight has a visible collapsed ancestor */
  anyCollapsed = false;
  anyExpandable = false;
  range = { start: 0, end: 0 };
  rowHeight = FALLBACK_ROW_PX;
  private padding = 0;
  body: HTMLElement | null = null;
  rowsWindow: HTMLElement | null = null;

  private positions = new Map<string, number>();
  private scroller: HTMLElement | null = null;
  private frame = 0;
  private resizeObserver: ResizeObserver | null = null;

  private index = new Map<string, Place>();
  private typed = '';
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly host = resolve(INode) as HTMLElement;

  /** The height that shows every row without scrolling; one row while there is none */
  get fullHeight(): number {
    return Math.max(this.visibleRows.length, 1) * this.rowHeight + this.padding;
  }

  binding(): void {
    this.index = indexTree(this.nodes ?? []);
    this.applyInitialCollapse(new Map());
    this.refresh();
  }

  attached(): void {
    if (!this.body) return;
    const style = getComputedStyle(this.body);
    this.rowHeight = parseFloat(style.getPropertyValue('--row')) || FALLBACK_ROW_PX;
    this.padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    this.scroller = scrollerOf(this.body);
    this.scroller.addEventListener('scroll', this.onScroll, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onScroll);
      this.resizeObserver.observe(this.scroller);
      // a font size or zoom change resizes the rendered rows
      if (this.rowsWindow) this.resizeObserver.observe(this.rowsWindow);
    }
    this.updateWindow();
  }

  private applyInitialCollapse(previous: Map<string, Place>): void {
    for (const [id, { item }] of this.index) {
      if (item.collapsed !== undefined && !previous.has(id) && !(id in this.collapsed)) this.collapsed[id] = item.collapsed;
    }
  }

  detaching(): void {
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = null;
    this.scroller?.removeEventListener('scroll', this.onScroll);
    this.resizeObserver?.disconnect();
    if (this.frame) cancelAnimationFrame(this.frame);
    this.scroller = null;
    this.resizeObserver = null;
    this.frame = 0;
  }

  hoverIdChanged(id: string | null): void {
    if (id) queueTask(() => this.scrollToRow(id));
  }

  filterChanged(): void {
    this.closed = {};
    this.refresh();
  }

  regexChanged(): void {
    this.filterChanged();
  }

  searchChanged(): void {
    this.filterChanged();
  }

  setCollapsed(id: string, collapsed: boolean): void {
    this.collapse(id, collapsed);
    this.refresh();
  }

  // An unloaded row has nothing a filter could open
  private isCollapsed(item: TreeItem): boolean {
    return !!(this.filterOn && !item.lazy ? this.closed : this.collapsed)[item.id];
  }

  private collapse(id: string, collapsed: boolean): void {
    if (this.filterOn && !this.index.get(id)?.item.lazy) {
      this.closed[id] = collapsed;
      return;
    }
    const was = !!this.collapsed[id];
    this.collapsed[id] = collapsed;
    if (was !== collapsed && this.index.get(id)?.item.lazy !== undefined) this.onToggle?.(id, !collapsed);
  }

  nodesChanged(nodes: TreeItem[]): void {
    const previous = this.index;
    this.index = indexTree(nodes ?? []);
    this.applyInitialCollapse(previous);
    this.refresh();
    const askedFrom = this.askedFrom;
    this.askedFrom = null;
    const focused = this.focusedId;
    if (!focused) return;
    if (this.index.has(focused)) {
      // The row came after focusRow asked for it; a user who is on another control by now keeps the focus
      const active = document.activeElement;
      if (askedFrom && (active === askedFrom || active === document.body)) this.focusRow(focused);
      return;
    }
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
    const text = (this.search ? this.search.text : this.filter) ?? '';
    const matcher = (this.search ? nameMatcher : textMatcher)(text, this.regex);
    return text.trim() && !matcher.invalid ? matcher : null;
  }

  get filtering(): boolean {
    return !!this.matcher || !!this.search?.test;
  }

  private refresh(): void {
    this.filterOn = this.filtering;
    this.rows = this.flatten();
    this.visibleRows = this.rows.filter((row) => !row.hidden);
    this.matchIds = this.rows.filter((row) => row.matched).map((row) => row.id);
    this.anyCollapsed = this.visibleRows.some((row) => row.expanded === false);
    this.anyExpandable = this.visibleRows.some((row) => row.expanded !== undefined);
    this.positions = new Map(this.visibleRows.map((row, i) => [row.id, i]));
    this.updateWindow();
  }

  private flatten(): TreeRow[] {
    const matcher = this.matcher;
    const rowFilter = this.search?.test;
    const filtering = !!matcher || !!rowFilter;
    const rows: TreeRow[] = [];
    // Answers whether anything below matches; a filter also walks closed rows, for the count and the way to their matches
    const visit = (items: TreeItem[], level: number, parentId: string | null, shown: boolean): boolean => {
      let anyMatch = false;
      items.forEach((item, i) => {
        const badges = item.badges ?? [];
        const hasChildren = item.children.length > 0 || !!item.lazy;
        const hit = item.heading ? null : matcher?.find(item.label) ?? null;
        const matches = filtering && !item.heading && (!matcher || !!hit || (!!item.name && matcher.test(item.name)) || (!!item.itemText && matcher.test(item.itemText)) || searchable(badges, matcher)) && (!rowFilter || rowFilter(item));
        const open = !this.isCollapsed(item);
        const behind = item.condition ?? item.itemText;
        const nameTitle = behind ? `${item.label}, ${behind}` : item.label;
        const row: TreeRow = {
          id: item.id,
          label: item.label,
          name: item.name ?? item.label,
          nameTitle: item.opens ? nameTitle + opensWith(item.opens) : nameTitle,
          condition: item.condition,
          itemText: item.itemText,
          badges: matches && matcher && !hit ? markBadge(badges, matcher) : badges,
          level,
          setsize: items.length,
          posinset: i + 1,
          parentId,
          hasChildren,
          expanded: hasChildren ? open : undefined,
          hidden: false,
          matched: matches,
          matchBefore: hit ? item.label.slice(0, hit.at) : item.label,
          match: hit ? item.label.slice(hit.at, hit.at + hit.length) : '',
          matchAfter: hit ? item.label.slice(hit.at + hit.length) : '',
          ariaLabel: badges.length ? [nameTitle, ...badges.map((b) => b.word)].filter(Boolean).join(', ') : nameTitle,
          current: item.current,
          describedBy: item.describedBy,
          highlightId: item.highlightId === undefined ? item.id : item.highlightId,
          keyshortcuts: item.keyshortcuts,
          title: item.title ?? (behind && nameTitle),
          className: item.className ?? '',
        };
        rows.push(row);
        const childMatch = hasChildren && (open || filtering) && visit(item.children, level + 1, item.id, shown && open);
        row.hidden = filtering && (!shown || (!matches && !childMatch));
        anyMatch ||= matches || childMatch;
      });
      return anyMatch;
    };
    visit(this.nodes ?? [], 1, null, true);
    return rows;
  }

  get virtual(): boolean {
    return this.visibleRows.length > VIRTUAL_MIN_ROWS;
  }

  get windowRows(): TreeRow[] {
    if (this.virtual) return this.visibleRows.slice(this.range.start, this.range.end);
    // a small tree keeps its filtered-out rows rendered and hidden; a large one would build thousands of views per search
    return this.rows.length > VIRTUAL_MIN_ROWS ? this.visibleRows : this.rows;
  }

  get topSpacer(): number {
    return this.range.start * this.rowHeight;
  }

  get totalHeight(): number {
    return this.visibleRows.length * this.rowHeight;
  }

  get bodyTabIndex(): number | null {
    const at = this.tabbableId === null ? undefined : this.positions.get(this.tabbableId);
    return this.virtual && at !== undefined && (at < this.range.start || at >= this.range.end) ? 0 : null;
  }

  onBodyFocus(): void {
    this.focusRow(this.tabbableId);
  }

  private readonly onScroll = (): void => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.updateWindow();
    });
  };

  // content above the tree body inside an outer scroller (breadcrumb, notices) shifts the window
  private bodyOffset(): number {
    const { body, scroller } = this;
    if (!body || !scroller || scroller === body) return 0;
    return body.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  }

  private measureRow(): number {
    const measured = this.body?.querySelector<HTMLElement>('.tree-node')?.offsetHeight;
    if (measured) this.rowHeight = measured;
    return this.rowHeight;
  }

  private updateWindow(): void {
    const count = this.visibleRows.length;
    if (count <= VIRTUAL_MIN_ROWS) {
      if (this.range.start !== 0 || this.range.end !== count) this.range = { start: 0, end: count };
      return;
    }
    const height = this.measureRow();
    const top = (this.scroller?.scrollTop ?? 0) - this.bodyOffset();
    const { start, end } = windowOf(count, top, this.scroller?.clientHeight ?? 0, height);
    if (start !== this.range.start || end !== this.range.end) this.range = { start, end };
  }

  /** Scrolls the row into view, rendering it first when the tree is virtual. */
  scrollToRow(id: string, block: 'nearest' | 'center' = 'nearest'): void {
    const at = this.positions.get(id);
    const scroller = this.scroller;
    if (at === undefined) return;
    if (!this.virtual || !scroller) {
      this.rowElement(id)?.scrollIntoView?.({ block });
      return;
    }
    const height = this.measureRow();
    const rowTop = this.bodyOffset() + at * height;
    const view = scroller.clientHeight;
    if (block === 'center') scroller.scrollTop = rowTop - (view - height) / 2;
    else if (rowTop < scroller.scrollTop) scroller.scrollTop = rowTop;
    else if (rowTop + height > scroller.scrollTop + view) scroller.scrollTop = rowTop + height - view;
    this.updateWindow();
  }

  get matchCount(): number {
    return this.matchIds.length;
  }

  get tabbableId(): string | null {
    const has = (id: string | null) => !!id && this.positions.has(id);
    if (has(this.focusedId)) return this.focusedId;
    if (has(this.selectedId)) return this.selectedId;
    return this.visibleRows[0]?.id ?? null;
  }

  rowElement(id: string): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(`[id="tree-${CSS.escape(id)}"]`);
  }

  focusRow(id: string | null): void {
    if (!id) return;
    if (!this.positions.has(id) && this.index.has(id)) this.reveal(id);
    this.focusedId = id;
    this.askedFrom = this.index.has(id) ? null : document.activeElement;
    this.scrollToRow(id);
    // scrollToRow placed a virtual row already, and its window offset may not be applied yet
    const options = { preventScroll: this.virtual };
    const row = this.rowElement(id);
    // a row outside the window renders on the next task
    if (row) row.focus(options);
    else queueTask(() => this.rowElement(id)?.focus(options));
    this.onFocus?.(id);
  }

  /** The first row, or the row Tab goes to */
  focusList(first: boolean): void {
    this.focusRow(first ? (this.visibleRows[0]?.id ?? null) : this.tabbableId);
  }

  /** Back from the details: the selected row, or the one with the tab stop when the tree does not list it */
  focusSelected(): void {
    const id = this.selectedId;
    if (id && this.index.has(id) && !this.positions.has(id)) this.reveal(id);
    this.focusRow(id && this.positions.has(id) ? id : this.tabbableId);
  }

  focusLater(id: string | null): void {
    queueTask(() => this.focusRow(id));
  }

  /** Expands every ancestor of id so its row is rendered. */
  reveal(id: string): void {
    for (let parent = this.index.get(id)?.parentId; parent; parent = this.index.get(parent)?.parentId) {
      this.collapsed[parent] = this.closed[parent] = false;
    }
    this.refresh();
  }

  expandAll(): void {
    for (const id of this.index.keys()) this.collapse(id, false);
    this.refresh();
  }

  /** Collapses every row below the roots; the roots stay expanded unless nothing below them can collapse */
  collapseAll(): void {
    const parents = new Set([...this.index.values()].map(({ parentId }) => parentId));
    const nested = [...this.index].some(([id, { parentId }]) => parentId !== null && parents.has(id));
    for (const [id, { parentId }] of this.index) this.collapse(id, parentId !== null || !nested);
    this.refresh();
  }

  /** None of its ancestors is collapsed */
  isShown(id: string): boolean {
    let place = this.index.get(id);
    if (!place) return false;
    while (place?.parentId) {
      place = this.index.get(place.parentId);
      if (place && this.isCollapsed(place.item)) return false;
    }
    return true;
  }

  rootOf(id: string): string | null {
    let place = this.index.get(id);
    while (place?.parentId) place = this.index.get(place.parentId);
    return place?.item.id ?? null;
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
    const item = this.index.get(id)?.item;
    if (item) this.setCollapsed(id, !this.isCollapsed(item));
  }

  onKeydown(event: KeyboardEvent): void {
    const visible = this.visibleRows;
    const current = this.tabbableId;
    const at = visible.findIndex((row) => row.id === current);
    const row = visible[at];
    if (!row) return;

    let target: string | null | undefined;
    switch (event.key) {
      case 'ArrowRight':
        if (row.hasChildren && !row.expanded) this.setCollapsed(row.id, false);
        else if (row.hasChildren) target = visible[at + 1]?.id;
        break;
      case 'ArrowLeft':
        if (row.hasChildren && row.expanded) this.setCollapsed(row.id, true);
        else target = row.parentId;
        break;
      case '*':
        for (const sibling of this.index.get(row.id)?.siblings ?? []) {
          if (sibling.children.length || sibling.lazy) this.collapse(sibling.id, false);
        }
        this.refresh();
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
      default: {
        const next = movedTo(event, at, visible.length, this.body);
        if (next !== null) target = visible[next].id;
        else if (!this.typeAhead(event, visible, at)) return;
      }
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
    const hit = ordered.find((row) => row.label.toLowerCase().startsWith(prefix) || row.name.toLowerCase().startsWith(prefix));
    if (hit) this.focusRow(hit.id);
    return true;
  }
}
