import { bindable } from 'aurelia';
import { HIDDEN } from '../../shared/hide-secrets';
import type { IControllerInfo, Property } from '../../shared/types';
import type { FlowRow } from '../../sidebar/flow-chains';
import { modeTitle, shownValue } from '../../sidebar/format';
import { readHidePattern } from '../../sidebar/preferences';
import { GraphCanvas, ZOOM_IN, ZOOM_OUT } from './graph-canvas';
import { KIND_WORDS, buildGraph, chainOf, isOwn, neighbours, ownId, type GraphModel, type GraphNode, type GraphNodeKind, type Neighbours } from './graph-model';

interface GraphNeighbour {
  id: string;
  name: string;
  isLink: boolean;
  mode: string;
  modeTitle: string;
}

interface GraphDetails {
  node: GraphNode;
  kind: string;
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
];

const MAX_VALUE = 300;
const PREVIEW_KEY = /"([^"]*)" => |([^\s{,][^{,]*?)(?:: | => )/g;

/** The text a property row shows, cut when very long. Objects and Maps arrive as preview text, so one secret key in it hides the whole value */
function valueText({ name, value, type }: Property, hide: RegExp | null): string {
  if (hide?.test(name)) return HIDDEN;
  const full = shownValue(value, type);
  const text = full.length > MAX_VALUE ? `${full.slice(0, MAX_VALUE)}…` : full;
  const holdsSecret = hide && type !== 'string' && [...text.matchAll(PREVIEW_KEY)].some(([, quoted, plain]) => hide.test(quoted ?? plain));
  return holdsSecret ? HIDDEN : text;
}

/** The Reactivity section of one component as a graph over the whole panel. It draws what it is given when it opens */
export class ReactivityGraph {
  @bindable component: IControllerInfo | null = null;
  @bindable rows: readonly FlowRow[] = [];
  /** Opens the chain of this property; empty for the whole component */
  @bindable property = '';
  @bindable close: () => void = () => {};
  @bindable showRow: (property: string) => void = () => {};
  @bindable selectComponent: (componentId: string) => void = () => {};

  dialog: HTMLDialogElement | null = null;
  svg: SVGSVGElement | null = null;
  scope = '';
  zoomText = '';
  details: GraphDetails | null = null;
  private model: GraphModel = { nodes: [], edges: [] };
  private joined: Neighbours = neighbours(this.model);
  private canvas: GraphCanvas | null = null;
  private closed = false;

  attached(): void {
    this.dialog!.showModal();
    this.canvas = new GraphCanvas(
      this.svg!,
      (id) => this.describe(id),
      (zoom) => (this.zoomText = `${Math.round(zoom * 100)} %`),
    );
    const values = new Map([...(this.component?.properties ?? []), ...(this.component?.bindables ?? [])].map((property) => [property.name, property]));
    const hide = readHidePattern();
    this.model = buildGraph(this.rows, (name) => {
      const property = values.get(name);
      return property ? valueText(property, hide) : '';
    });
    this.joined = neighbours(this.model);
    this.show(this.property);
    this.canvas.focus(this.property ? ownId(this.property) : null);
  }

  detaching(): void {
    this.canvas?.dispose();
    this.canvas = null;
    this.closed = true;
    if (this.dialog?.open) this.dialog.close();
  }

  get title(): string {
    return `Reactivity of ${this.component?.name ?? ''}`;
  }

  get canvasLabel(): string {
    return this.scope ? `Chain of ${this.scope}` : `Reactivity graph of ${this.component?.name ?? ''}`;
  }

  /** Draws one property's chain, or the whole component for an empty name */
  show(property: string): void {
    this.scope = this.hasRow(property) ? property : '';
    const centre = this.scope ? ownId(this.scope) : null;
    this.canvas?.draw({ model: this.model, joined: this.joined, centre });
    this.describe(centre);
  }

  narrow(property: string): void {
    this.show(property);
    this.canvas?.focus(ownId(property));
  }

  /** Selects a box that may be outside the shown chain */
  go(id: string): void {
    if (!this.canvas) return;
    if (!this.canvas.has(id)) this.show('');
    this.canvas.moveTo(id);
    this.canvas.select(id);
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
    this.finish();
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

  private hasRow(property: string): boolean {
    return this.rows.some((row) => row.property === property);
  }

  private describe(id: string | null): void {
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
        return { id: other, name, isLink: kind !== 'more', mode, modeTitle: modeTitle(mode) };
      });
    const down = [...chainOf(this.model, node.id, this.joined).down].map((other) => byId.get(other)!.kind);
    const hasRow = isOwn(node) && this.hasRow(node.property);
    this.details = {
      node,
      kind: KIND_WORDS[node.kind],
      inside: node.inside && `${node.inside}. It is not known whether ${node.inside.includes('›') ? 'they read' : 'it reads'} the value too.`,
      hasRow,
      canNarrow: hasRow && this.scope !== node.property,
      from: list(this.joined.from.get(id!)!, (other) => [`${other}>${id}`, `${id}>${other}`]),
      to: list(this.joined.to.get(id!)!, (other) => [`${id}>${other}`, `${other}>${id}`]),
      leadsTo: LEADS_TO.map(({ kinds, one, many }) => {
        const count = down.filter((kind) => kinds.includes(kind)).length;
        return count && `${count} ${count === 1 ? one : many}`;
      }).filter(Boolean).join(', '),
    };
  }
}
