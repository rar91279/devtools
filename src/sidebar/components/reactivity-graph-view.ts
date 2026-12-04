import { bindable, INode, queueTask, resolve } from 'aurelia';
import type { ReactivitySnapshot } from '../../shared/types';
import { buildGraph, GRAPH_MAX_VERTICES, GRAPH_ROW, layoutGraph, toneFor, type Graph, type GraphLayout, type GraphVertex, type LaidVertex, type Tone } from '../reactivity-graph';

const FALLBACK_CHAR_WIDTH = 7.2;

export class ReactivityGraphView {
  @bindable snapshot: ReactivitySnapshot | null = null;
  @bindable onOpen: ((vertex: GraphVertex) => void) | null = null;
  @bindable onShowList: (() => void) | null = null;

  readonly row = GRAPH_ROW;
  graph: Graph = { vertices: [], edges: [] };
  layout: GraphLayout | null = null;
  tone: Record<string, Tone> = {};
  selectedId: string | null = null;
  focusId: string | null = null;
  svg: SVGSVGElement | null = null;

  private readonly host = resolve(INode) as HTMLElement;
  private charWidth = 0;

  binding(): void {
    this.snapshotChanged();
  }

  snapshotChanged(): void {
    const hadFocus = !!this.svg?.contains(document.activeElement);
    this.graph = buildGraph(this.snapshot);
    this.layout = this.tooMany ? null : layoutGraph(this.graph, this.measureChar());
    const ids = new Set(this.layout?.vertices.map((v) => v.id));
    if (!this.selectedId || !ids.has(this.selectedId)) this.selectedId = null;
    if (!this.focusId || !ids.has(this.focusId)) this.focusId = this.layout?.vertices[0]?.id ?? null;
    this.tone = {};
    if (hadFocus) queueTask(() => this.focus(this.focusId));
  }

  get tooMany(): boolean {
    return this.graph.vertices.length > GRAPH_MAX_VERTICES;
  }

  get capText(): string {
    return `Too many dependencies to draw (${this.graph.vertices.length}). Use the list.`;
  }

  setActive(id: string | null): void {
    this.tone = this.layout ? toneFor(this.layout, id) : {};
  }

  onFocus(vertex: LaidVertex): void {
    this.focusId = vertex.id;
    this.setActive(vertex.id);
  }

  onFocusOut(): void {
    this.setActive(null);
  }

  select(vertex: LaidVertex): void {
    this.selectedId = vertex.id;
  }

  open(vertex: LaidVertex): void {
    if (vertex.openable) this.onOpen?.(vertex);
  }

  onKeydown(event: KeyboardEvent): boolean {
    const layout = this.layout;
    const id = (event.target as Element | null)?.closest?.('[data-vertex]')?.getAttribute('data-vertex') ?? this.focusId;
    const current = layout?.vertices.find((v) => v.id === id);
    if (!layout || !current) return true;
    if (event.key === 'Enter' && event.altKey) {
      this.open(current);
      return false;
    }
    const column = layout.columns[current.column];
    const first = (ids: string[]) => layout.vertices.filter((v) => ids.includes(v.id)).sort((a, b) => a.row - b.row || a.column - b.column)[0]?.id;
    const next: Record<string, string | undefined> = {
      ArrowUp: column[current.row - 1],
      ArrowDown: column[current.row + 1],
      ArrowRight: first(layout.targets[current.id]),
      ArrowLeft: first(layout.sources[current.id]),
      Home: layout.vertices[0].id,
      End: layout.vertices[layout.vertices.length - 1].id,
    };
    if (event.key === 'Enter' || event.key === ' ') {
      this.select(current);
      return false;
    }
    if (!(event.key in next)) return true;
    this.focus(next[event.key] ?? null);
    return false;
  }

  private focus(id: string | null): void {
    if (!id) return;
    const element = [...(this.svg?.querySelectorAll<SVGSVGElement>('[data-vertex]') ?? [])].find((el) => el.getAttribute('data-vertex') === id);
    this.focusId = id;
    element?.focus();
  }

  private measureChar(): number {
    if (this.charWidth) return this.charWidth;
    try {
      const style = getComputedStyle(this.host.ownerDocument.documentElement);
      const context = document.createElement('canvas').getContext('2d');
      if (context) {
        context.font = `${style.getPropertyValue('--size-code').trim() || '12px'} ${style.getPropertyValue('--font-code').trim() || 'monospace'}`;
        this.charWidth = context.measureText('0123456789').width / 10;
      }
    } catch {
      /* no canvas: use the fallback width */
    }
    this.charWidth ||= FALLBACK_CHAR_WIDTH;
    return this.charWidth;
  }
}
