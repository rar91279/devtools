import { bindable, observable, watch } from 'aurelia';
import { formatNumber, percent, plural } from '../../shared/notation';
import { HIDDEN, previewHolds } from '../../shared/hide-secrets';
import type { ComputedPropertyInfo, IControllerInfo } from '../../shared/types';
import { shortReason, type FlowRow } from '../../shared/flow-chains';
import type { SearchRow } from '../../sidebar/components/search-row';
import { nextMatch } from '../../sidebar/components/tree-search';
import { shownValue } from '../../sidebar/format';
import { modeTitle } from '../../shared/observe-text';
import { readHidePattern } from '../../sidebar/preferences';
import { matchesText } from '../../sidebar/text-match';
import { GraphCanvas, ZOOM_IN, ZOOM_OUT } from './graph-canvas';
import { valueClass } from './graph-drawing';
import { FIND_FROM, findBoxes } from './graph-find';
import { KIND_WORDS, buildGraph, chainOf, cutChain, isOwn, neighbours, ownId, structureOf, trackedGetters, type GraphModel, type GraphNode, type GraphNodeKind, type Neighbours } from './graph-model';

interface GraphNeighbour {
  id: string;
  name: string;
  kind: GraphNodeKind;
  /** The kind in words */
  word: string;
  isLink: boolean;
  mode: string;
  modeTitle: string;
}

interface GraphDetails {
  node: GraphNode;
  kind: string;
  valueClass: string;
  inside: string;
  hasRow: boolean;
  canNarrow: boolean;
  from: GraphNeighbour[];
  to: GraphNeighbour[];
  leadsTo: string;
}

const LEADS_TO: Array<{ kinds: GraphNodeKind[]; one: string; many: string }> = [
  { kinds: ['getter'], one: 'getter', many: 'getters' },
  { kinds: ['callback', 'watcher'], one: 'callback', many: 'callbacks' },
  { kinds: ['page', 'controller'], one: 'page part', many: 'page parts' },
  { kinds: ['child'], one: 'child property', many: 'child properties' },
  { kinds: ['source'], one: 'parent property', many: 'parent properties' },
];

/** A whole component with more is slow to read before it is slow to draw */
export const MAX_BOXES = 300;
const NOTHING: GraphModel = { nodes: [], edges: [] };
const MAX_VALUE = 300;

/** The text a property row shows, cut when very long. Objects and Maps arrive as preview text, so one secret key in it hides the whole value */
function valueText(name: string, full: string, type: string | undefined, hide: RegExp | null): string {
  if (hide?.test(name)) return HIDDEN;
  const text = full.length > MAX_VALUE ? `${full.slice(0, MAX_VALUE)}…` : full;
  return hide && type !== 'string' && previewHolds(text, hide) ? HIDDEN : text;
}

function choiceOf(row: FlowRow): PropertyChoice {
  const reason = shortReason(row);
  return { property: row.property, text: reason ? `${row.property} (${reason})` : row.property };
}

/** The rows of the Reactivity section with the component they belong to */
export interface GraphSource {
  component: IControllerInfo;
  rows: readonly FlowRow[];
  /** Getter values read since the last change of the component; the graph itself never runs a getter */
  computed: readonly ComputedPropertyInfo[];
}

export type OpenPlace = 'sources' | 'editor';

interface PropertyChoice {
  property: string;
  text: string;
}

/** The Reactivity section of the selected component as a graph over the whole panel */
export class ReactivityGraph {
  /** Null while there is nothing new to show: the last graph stays */
  @bindable source: GraphSource | null = null;
  /** Opens the chain of this property; empty for the whole component */
  @bindable property = '';
  /** What is up with the component: detached, hidden, being found again after a reload */
  @bindable notice: string | null = null;
  @bindable loading = false;
  /** False once no component is selected: the graph is only the last one */
  @bindable live = true;
  @bindable close: () => void = () => {};
  @bindable showRow: (property: string) => void = () => {};
  @bindable selectComponent: (componentId: string) => void = () => {};
  /** Opens a method or getter of the component and answers what went wrong, or null */
  @bindable openMember: (member: string, place: OpenPlace) => Promise<string | null> = async () => null;
  /** Why the editor cannot open anything yet: opening then leads to Settings */
  @bindable editorReason: string | null = null;

  dialog: HTMLDialogElement | null = null;
  svg: SVGSVGElement | null = null;
  select: HTMLSelectElement | null = null;
  name = '';
  choices: PropertyChoice[] = [];
  /** Stands in for the graph when there is none to draw */
  message = '';
  scope = '';
  zoomText = '';
  readonly zoomTitle = 'Show at 100 %\nDrag to move the graph, Ctrl+wheel to zoom. Arrow keys go from box to box, Shift+arrow keys move the graph.';
  /** Null until the user opens a box */
  details: GraphDetails | null = null;
  openError: string | null = null;
  searchRow: SearchRow | null = null;
  @observable findText = '';
  matches: string[] = [];
  /** The match of the last step */
  match: string | null = null;
  /** The last step for screen readers, which hear nothing from outside a modal dialog */
  stepText = '';
  /** Opened by its key, or in use: stays when the boxes get fewer */
  searchOpened = false;
  private searchable = 0;
  /** The match a step opened this chain for, in a component too large to draw. The search goes on through the whole component until the user picks a chain */
  private held: string | null = null;
  private readonly hide = readHidePattern();
  private structure: string | null = null;
  private model: GraphModel = NOTHING;
  private joined: Neighbours = neighbours(this.model);
  private canvas: GraphCanvas | null = null;
  private closed = false;

  attached(): void {
    this.dialog!.showModal();
    this.canvas = new GraphCanvas(
      this.svg!,
      (id, byKey) => this.choose(id, byKey),
      (zoom) => (this.zoomText = percent(zoom, 1)),
    );
    this.canvas.focus();
    this.refresh();
  }

  sourceChanged(): void {
    this.refresh();
  }

  /** The texts of all values, so that a pushed value shows at once and without a new snapshot */
  get values(): Array<[name: string, text: string]> {
    const { properties = [], bindables = [] } = this.source?.component ?? {};
    return [...properties, ...bindables].map(({ name, value, type }) => [name, valueText(name, shownValue(value, type), type, this.hide)]);
  }

  /** The hook sends these as text, with the quotes of a string */
  get getterValues(): Array<[name: string, text: string]> {
    return (this.source?.computed ?? []).filter(({ type }) => type).map(({ name, value, type }) => [name, valueText(name, String(value), type, this.hide)]);
  }

  @watch((graph: ReactivityGraph) => JSON.stringify([graph.values, graph.getterValues]))
  refresh(): void {
    const { canvas, source } = this;
    if (!canvas || !source) return;
    const { properties = [], bindables = [] } = source.component;
    const types = new Map([...properties, ...bindables].map(({ name, type }) => [name, type]));
    const tracked = trackedGetters(source.rows, (name) => types.get(name));
    const values = new Map([...this.getterValues.filter(([name]) => tracked.has(name)), ...this.values]);
    const model = buildGraph(source.rows, (name) => values.get(name) ?? '');
    const structure = structureOf(model);
    const isFirst = this.structure === null;
    const sameComponent = this.name === source.component.name;
    const sameStructure = sameComponent && structure === this.structure;
    this.model = model;
    if (!sameStructure || !canvas.update(model)) {
      this.structure = structure;
      this.name = source.component.name;
      this.joined = neighbours(model);
      if (!sameStructure) this.choices = source.rows.map(choiceOf);
      if (!sameComponent || !this.canShow(this.scope)) {
        this.show(isFirst ? this.property : '');
        if (isFirst) this.focusFirst();
        return;
      }
      this.draw(true);
    }
    if (this.details) this.describe(canvas.selection);
  }

  /** Enter opens the details of a box and closes them again: the keyboard cannot reach the empty canvas */
  private choose(id: string | null, byKey: boolean): void {
    const isOpen = byKey && id === this.details?.node.id;
    if (isOpen) this.canvas!.select(null);
    // Details that are open already take no more room, so no new size moves the chain
    else if (id && this.details) this.canvas!.revealChain(id);
    this.describe(isOpen ? null : id);
  }

  /** Only when the user has not moved on while the data was loading */
  private focusFirst(): void {
    if (document.activeElement !== this.svg) return;
    if (this.scope) this.canvas!.focus(ownId(this.scope));
    else if (this.message && this.choices.length) this.select!.focus();
  }

  detaching(): void {
    this.canvas?.dispose();
    this.canvas = null;
    this.closed = true;
    if (this.dialog?.open) this.dialog.close();
  }

  get title(): string {
    return this.name ? `Reactivity of ${this.name}` : 'Reactivity';
  }

  get canvasLabel(): string {
    return this.scope ? `Chain of ${this.scope}` : `Reactivity graph of ${this.name}`;
  }

  get isLoading(): boolean {
    return this.loading || (!this.name && !this.notice);
  }

  get isDimmed(): boolean {
    return this.loading || !this.live;
  }

  get isSearchShown(): boolean {
    return this.searchable > FIND_FROM || this.searchOpened || !!this.findText;
  }

  get matchText(): string {
    if (!this.findText.trim()) return '';
    const total = this.matches.length;
    return this.match ? `${formatNumber(this.matches.indexOf(this.match) + 1)} of ${formatNumber(total)}` : matchesText(total);
  }

  findTextChanged(): void {
    this.match = null;
    this.find();
  }

  /** What is drawn, or every box of a component too large to draw */
  private find(): void {
    const { canvas, isTooLarge, message, held, model } = this;
    if (!canvas) return;
    const boxes = isTooLarge && (message || held) ? model.nodes : canvas.drawn;
    this.searchable = boxes.length;
    this.matches = findBoxes(boxes, this.findText);
    if (this.match && !this.matches.includes(this.match)) this.match = null;
    canvas.mark(this.matches);
  }

  step(direction: 1 | -1): void {
    const { canvas, matches, details } = this;
    const id = nextMatch(matches, this.match, direction);
    if (!canvas || !id) return;
    if (!canvas.has(id)) this.show(this.chainWith(id), id);
    this.match = id;
    canvas.stepTo(id);
    if (details) this.describe(id);
    this.stepText = `Match ${formatNumber(matches.indexOf(id) + 1)} of ${formatNumber(matches.length)}: ${this.model.nodes.find((node) => node.id === id)!.name}`;
  }

  /** From the search back to the graph: to the match, or to where the user was */
  leaveSearch(): void {
    if (!this.findText) this.searchOpened = false;
    const id = this.match ?? this.matches[0];
    if (id && this.canvas?.has(id)) this.canvas.moveTo(id);
    else this.canvas?.focus(this.canvas.selection);
  }

  /** Draws one property's chain, or the whole component for an empty name. `held` is a box a long chain must not cut away */
  show(property: string, held: string | null = null): void {
    this.scope = this.canShow(property) ? property : '';
    this.held = held;
    this.match = null;
    this.draw();
    this.describe(null);
  }

  private get isTooLarge(): boolean {
    return this.model.nodes.length > MAX_BOXES;
  }

  private draw(keep = false): void {
    const { model, joined, scope } = this;
    const centre = scope ? ownId(scope) : null;
    this.message = '';
    if (!model.nodes.length) this.message = 'This component has no bound or observed properties.';
    else if (!centre && this.isTooLarge) this.message = `This component has ${formatNumber(model.nodes.length)} boxes. Pick a property to see its chain.`;
    const shown = this.message ? NOTHING : centre ? cutChain(chainOf(model, centre, joined), centre, MAX_BOXES, this.held) : model;
    this.canvas?.draw({ model, joined, centre, shown }, keep);
    this.find();
  }

  /** The nearest property whose chain holds the box, for a component too large to show whole */
  private chainWith(id: string): string {
    const { nodes, up, down } = chainOf(this.model, id, this.joined);
    const properties = new Map(nodes.filter((node) => isOwn(node) && this.hasRow(node.property)).map((node) => [node.id, node.property]));
    return properties.get([id, ...up, ...down].find((box) => properties.has(box)) ?? '') ?? '';
  }

  narrow(property: string): void {
    this.show(property);
    this.canvas?.focus(ownId(property));
    this.describe(ownId(property));
  }

  /** Selects a box that may be outside the shown chain */
  go(id: string): void {
    if (!this.canvas) return;
    if (!this.canvas.has(id)) this.show(this.isTooLarge ? this.chainWith(id) : '');
    if (this.canvas.has(id)) {
      this.canvas.moveTo(id);
      this.canvas.select(id);
      this.canvas.revealChain(id);
    }
    this.describe(id);
  }

  zoomIn(): void {
    this.canvas?.zoom(ZOOM_IN);
  }

  zoomOut(): void {
    this.canvas?.zoom(ZOOM_OUT);
  }

  fullSize(): void {
    this.canvas?.fullSize();
  }

  fit(): void {
    this.canvas?.fit();
  }

  // Prevented, so that DevTools does not open its drawer as well
  onKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    event.preventDefault();
    event.stopPropagation();
    // The field keeps its Escape; this one comes from a button beside it
    if ((event.target as Element).closest('search-row')) this.searchRow!.onEscape();
    else this.finish();
    return false;
  }

  /** The dialog gives the focus back when it closes, so it closes before the caller hears of it. Its own close event comes here too */
  finish(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.dialog?.open) this.dialog.close();
    this.close();
  }

  leaveToRow(property: string): void {
    this.finish();
    this.showRow(property);
  }

  leaveToComponent(componentId: string): void {
    this.finish();
    this.selectComponent(componentId);
  }

  async open(member: string, place: OpenPlace): Promise<void> {
    // Settings opens below the dialog
    if (place === 'editor' && this.editorReason) this.finish();
    const id = this.details?.node.id;
    this.openError = null;
    const error = await this.openMember(member, place);
    if (this.details?.node.id === id) this.openError = error;
  }

  private hasRow(property: string): boolean {
    return this.choices.some((choice) => choice.property === property);
  }

  /** An empty name stands for the whole component */
  private canShow(property: string): boolean {
    return !property || this.hasRow(property);
  }

  private describe(id: string | null): void {
    if (id !== this.details?.node.id) this.openError = null;
    const node = this.model.nodes.find((item) => item.id === id);
    if (!node) {
      this.details = null;
      return;
    }
    const byId = new Map(this.model.nodes.map((item) => [item.id, item]));
    const modes = new Map(this.model.edges.map((edge) => [edge.id, edge.mode]));
    const list = (ids: string[], edgesOf: (other: string) => [string, string]): GraphNeighbour[] =>
      ids.map((other) => {
        const [edge, reverse] = edgesOf(other);
        const mode = modes.get(edge) ?? modes.get(reverse) ?? '';
        const { name, kind } = byId.get(other)!;
        return { id: other, name, kind, word: KIND_WORDS[kind], isLink: kind !== 'more', mode, modeTitle: modeTitle(mode) };
      });
    const down = [...chainOf(this.model, node.id, this.joined).down].map((other) => byId.get(other)!.kind);
    const hasRow = isOwn(node) && this.hasRow(node.property);
    this.details = {
      node,
      kind: KIND_WORDS[node.kind],
      valueClass: valueClass(node.value),
      inside: node.inside && `${node.inside}. It is not known whether ${node.inside.includes('›') ? 'they read' : 'it reads'} the value too.`,
      hasRow,
      canNarrow: hasRow && this.scope !== node.property,
      from: list(this.joined.from.get(id!)!, (other) => [`${other}>${id}`, `${id}>${other}`]),
      to: list(this.joined.to.get(id!)!, (other) => [`${id}>${other}`, `${other}>${id}`]),
      leadsTo: LEADS_TO.map(({ kinds, one, many }) => {
        const count = down.filter((kind) => kinds.includes(kind)).length;
        return count && plural(count, one, many);
      }).filter(Boolean).join(', '),
    };
  }
}
