import { layoutGraph, type GraphLayout, type Size } from './graph-layout';
import { chainOf, type GraphModel, type Neighbours } from './graph-model';
import { arrowElements, arrowMarker, boxElement, measureBox, svg, type Box, type BoxSize } from './graph-drawing';

/** Only Fit goes below it, for a graph that needs it */
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
/** The graph never opens smaller than this; Fit shows the rest */
const READABLE_ZOOM = 0.75;
export const ZOOM_IN = 1.25;
export const ZOOM_OUT = 0.8;
const PAN = 60;
const MARGIN = 16;
/** So much of the graph always stays in view */
const KEEP = 60;
const CLICK_MOVE = 4;
const FALLBACK_SIZE: Size = { width: 1000, height: 600 };

const PAN_KEYS: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

export interface Drawing {
  model: GraphModel;
  joined: Neighbours;
  /** The box whose chain is shown; null for the whole component */
  centre: string | null;
}

const centreOf = (box: Box): [number, number] => [box.x + box.width / 2, box.y + box.height / 2];

/** Left and right follow the arrows, up and down go through the boxes of the same column, then on to the nearest box */
export function nextBox(boxes: readonly Box[], { to, from }: Neighbours, id: string, key: string): string | null {
  const at = boxes.find((box) => box.id === id);
  if (!at) return null;
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
  const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  const [x, y] = centreOf(at);
  const linked = horizontal ? (sign > 0 ? to : from).get(id) ?? [] : [];
  const distance = (box: Box) => {
    const [bx, by] = centreOf(box);
    if (horizontal) return Math.abs(bx - x) + 3 * Math.abs(by - y);
    const sameColumn = box.x < at.x + at.width && at.x < box.x + box.width;
    return Math.abs(by - y) + (sameColumn ? 0 : 3 * Math.abs(bx - x));
  };
  let best: { id: string; direct: boolean; distance: number } | null = null;
  for (const box of boxes) {
    const [bx, by] = centreOf(box);
    const ahead = horizontal ? (bx - x) * sign > 1 && (box.x - at.x) * sign > 0 : (by - y) * sign > 1;
    if (box === at || !ahead) continue;
    const found = { id: box.id, direct: linked.includes(box.id), distance: distance(box) };
    if (!best || (found.direct === best.direct ? found.distance < best.distance : found.direct)) best = found;
  }
  return best?.id ?? null;
}

/** Draws one graph into the SVG element and handles pointer, wheel and keys on it. Plain DOM: 300 boxes with bindings each would cost more than they help */
export class GraphCanvas {
  private readonly edges = svg('g', { 'aria-hidden': 'true' });
  private readonly nodes = svg('g');
  private readonly world = svg('g', {}, this.edges, this.nodes);
  private readonly boxes = new Map<string, SVGGElement>();
  private readonly resizing: ResizeObserver;
  private drawing: Drawing | null = null;
  private layout: GraphLayout<BoxSize> | null = null;
  private size = FALLBACK_SIZE;
  private camera = { x: 0, y: 0, zoom: 1 };
  /** The user moved or zoomed, so a new panel size keeps the place */
  private moved = false;
  private selected: string | null = null;
  private tabStop: string | null = null;
  private drag: { x: number; y: number; far: boolean } | null = null;

  constructor(
    private readonly canvas: SVGSVGElement,
    private readonly onSelect: (id: string | null) => void,
    private readonly onZoom: (zoom: number) => void,
  ) {
    canvas.append(svg('defs', {}, arrowMarker()), this.world);
    canvas.addEventListener('keydown', this.onKeydown);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('lostpointercapture', () => canvas.classList.remove('dragging'));
    canvas.addEventListener('click', this.onClick);
    this.nodes.addEventListener('pointerover', (event) => {
      if (!this.drag?.far) this.highlight(this.idOf(event.target));
    });
    this.nodes.addEventListener('pointerout', (event) => {
      if (!this.idOf(event.relatedTarget)) this.highlight(this.resting());
    });
    // Not on the SVG: Chrome makes an SVG element with focus listeners a tab stop
    const frame = canvas.parentElement!;
    frame.addEventListener('focusin', (event) => {
      if ((event.target as Element).matches('.graph-box:focus-visible')) this.highlight(this.idOf(event.target));
    });
    frame.addEventListener('focusout', (event) => {
      if (!this.idOf(event.relatedTarget)) this.highlight(this.resting());
    });
    this.resizing = new ResizeObserver(() => {
      this.readSize();
      if (this.moved) this.applyCamera();
      else this.startView();
    });
    this.resizing.observe(canvas);
  }

  dispose(): void {
    this.resizing.disconnect();
  }

  draw(drawing: Drawing): void {
    const { model, joined, centre } = drawing;
    this.drawing = drawing;
    this.readSize();
    const names = new Map(model.nodes.map((node) => [node.id, node.name]));
    this.layout = layoutGraph(centre ? chainOf(model, centre, joined) : model, measureBox, this.size);
    this.edges.replaceChildren(...arrowElements(this.layout.edges));
    this.boxes.clear();
    for (const box of this.layout.nodes) this.boxes.set(box.id, boxElement(box, joined, (id) => names.get(id)!));
    this.nodes.replaceChildren(...this.boxes.values());
    this.setTabStop(centre ?? this.layout.nodes[0]?.id ?? null);
    this.select(centre);
    this.startView();
  }

  has(id: string): boolean {
    return this.boxes.has(id);
  }

  /** `centre` starts out selected without a highlight: its chain is all there is */
  select(id: string | null): void {
    if (this.selected) this.boxes.get(this.selected)?.setAttribute('aria-pressed', 'false');
    this.selected = id;
    if (id) this.boxes.get(id)?.setAttribute('aria-pressed', 'true');
    this.highlight(id === this.drawing?.centre ? null : id);
  }

  focus(id: string | null = null): void {
    (id ? this.boxes.get(id) : this.canvas)?.focus({ preventScroll: true });
  }

  moveTo(id: string): void {
    this.setTabStop(id);
    this.focus(id);
    this.reveal(id);
  }

  zoom(factor: number, x = this.size.width / 2, y = this.size.height / 2): void {
    const { camera } = this;
    const zoom = Math.min(MAX_ZOOM, Math.max(Math.min(MIN_ZOOM, camera.zoom), camera.zoom * factor));
    this.moved = true;
    this.setCamera(x - ((x - camera.x) * zoom) / camera.zoom, y - ((y - camera.y) * zoom) / camera.zoom, zoom);
  }

  fullSize(): void {
    this.zoom(1 / this.camera.zoom);
  }

  fit(): void {
    this.moved = false;
    this.lookAt(this.fitted());
  }

  private idOf(target: EventTarget | null): string | null {
    return (target as Element | null)?.closest?.<SVGGElement>('.graph-box')?.dataset.id ?? null;
  }

  private setTabStop(id: string | null): void {
    if (this.tabStop) this.boxes.get(this.tabStop)?.setAttribute('tabindex', '-1');
    this.tabStop = id;
    if (id) this.boxes.get(id)?.setAttribute('tabindex', '0');
  }

  /** Lights up everything the box comes from and everything it reaches */
  private highlight(id: string | null): void {
    const chain = id && this.drawing && this.boxes.has(id) ? chainOf(this.drawing.model, id, this.drawing.joined) : null;
    const lit = chain && new Set([...chain.nodes, ...chain.edges].map((item) => item.id));
    for (const [boxId, element] of this.boxes) element.classList.toggle('dim', !!lit && !lit.has(boxId));
    for (const element of this.edges.children as Iterable<SVGGElement>) {
      const on = !!lit?.has(element.dataset.id!);
      element.classList.toggle('on', on);
      element.classList.toggle('dim', !!lit && !on);
    }
  }

  /** What stays lit when the pointer leaves: the box with the keyboard focus, else the selected one */
  private resting(): string | null {
    const focused = this.nodes.querySelector<SVGGElement>('.graph-box:focus-visible')?.dataset.id;
    return focused ?? (this.selected === this.drawing?.centre ? null : this.selected);
  }

  private readSize(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.size = width && height ? { width, height } : FALLBACK_SIZE;
  }

  private setCamera(x: number, y: number, zoom: number): void {
    this.camera = { x, y, zoom };
    this.applyCamera();
  }

  private applyCamera(): void {
    const { camera, layout, size } = this;
    if (!layout) return;
    camera.x = Math.min(size.width - KEEP, Math.max(KEEP - layout.width * camera.zoom, camera.x));
    camera.y = Math.min(size.height - KEEP, Math.max(KEEP - layout.height * camera.zoom, camera.y));
    this.world.setAttribute('transform', `translate(${camera.x},${camera.y}) scale(${camera.zoom})`);
    this.onZoom(camera.zoom);
  }

  private fitted(): number {
    const { layout, size } = this;
    return layout ? Math.min(1, (size.width - 2 * MARGIN) / layout.width, (size.height - 2 * MARGIN) / layout.height) : 1;
  }

  private lookAt(zoom: number): void {
    const { layout, size } = this;
    if (layout) this.setCamera(Math.max(MARGIN, (size.width - layout.width * zoom) / 2), Math.max(MARGIN, (size.height - layout.height * zoom) / 2), zoom);
  }

  private startView(): void {
    this.moved = false;
    this.lookAt(Math.max(READABLE_ZOOM, this.fitted()));
    const centre = this.drawing?.centre;
    if (centre) this.reveal(centre);
  }

  private pan(dx: number, dy: number): void {
    this.moved = true;
    this.setCamera(this.camera.x + dx, this.camera.y + dy, this.camera.zoom);
  }

  private reveal(id: string): void {
    const box = this.layout?.nodes.find((node) => node.id === id);
    if (!box) return;
    const { x, y, zoom } = this.camera;
    const shift = (low: number, length: number, room: number) => (low < MARGIN ? MARGIN - low : Math.min(0, room - MARGIN - low - length));
    this.setCamera(x + shift(x + box.x * zoom, box.width * zoom, this.size.width), y + shift(y + box.y * zoom, box.height * zoom, this.size.height), zoom);
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || !this.drawing || !this.layout) return;
    const { key } = event;
    const boxes = this.layout.nodes;
    const id = this.idOf(event.target);
    const pan = PAN_KEYS[key];
    if (pan && (event.shiftKey || !id)) this.pan(pan[0] * PAN, pan[1] * PAN);
    else if (pan) this.moveTo(nextBox(boxes, this.drawing.joined, id!, key) ?? id!);
    else if (key === '+' || key === '=') this.zoom(ZOOM_IN);
    else if (key === '-') this.zoom(ZOOM_OUT);
    else if (key === '0') this.fit();
    else if (id && (key === 'Enter' || key === ' ')) this.choose(id);
    else if (id && (key === 'Home' || key === 'End')) this.moveTo(boxes[key === 'Home' ? 0 : boxes.length - 1].id);
    else return;
    event.preventDefault();
  };

  private choose(id: string | null): void {
    this.select(id);
    this.onSelect(id);
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const { left, top } = this.canvas.getBoundingClientRect();
      this.zoom(Math.exp(-event.deltaY / 300), event.clientX - left, event.clientY - top);
    } else if (event.shiftKey) this.pan(-(event.deltaX || event.deltaY), 0);
    else this.pan(-event.deltaX, -event.deltaY);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button === 0) this.drag = { x: event.clientX, y: event.clientY, far: false };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.drag) return;
    if (!event.buttons) {
      this.drag = null;
      return;
    }
    const [dx, dy] = [event.clientX - this.drag.x, event.clientY - this.drag.y];
    if (!this.drag.far) {
      if (Math.hypot(dx, dy) < CLICK_MOVE) return;
      this.canvas.setPointerCapture(event.pointerId);
      this.canvas.classList.add('dragging');
    }
    this.drag = { x: event.clientX, y: event.clientY, far: true };
    this.pan(dx, dy);
  };

  private readonly onClick = (event: MouseEvent): void => {
    const dragged = this.drag?.far;
    this.drag = null;
    if (dragged) return;
    const id = this.idOf(event.target);
    if (id) this.moveTo(id);
    this.choose(id);
  };
}
