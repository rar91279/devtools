import { layoutGraph, type GraphLayout, type Size } from './graph-layout';
import { chainOf, neighbours, type GraphModel, type GraphNode, type Neighbours } from './graph-model';
import { arrowElements, arrowMarker, boxElement, fitsValue, measureBox, svg, updateValue, type Box, type BoxSize } from './graph-drawing';

/** Only Fit goes below it, for a graph that needs it */
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
/** The 11 px texts are 10 px high at this zoom. A graph that needs less opens at full size; Fit shows all of it */
const READABLE_ZOOM = 10 / 11;
export const ZOOM_IN = 1.25;
export const ZOOM_OUT = 0.8;
const PAN = 60;
const MARGIN = 24;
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
  /** What of the model is drawn */
  shown: GraphModel;
}

const centreOf = (box: Box): [number, number] => [box.x + box.width / 2, box.y + box.height / 2];

/** Where a graph of this length starts: at the margin, or so far back that `at` stands at `target` */
const startOf = (room: number, length: number, at: number, target: number) => Math.min(MARGIN, Math.max(target - at, room - MARGIN - length));

const namesOf = (model: GraphModel) => {
  const names = new Map(model.nodes.map((node) => [node.id, node.name]));
  return (id: string) => names.get(id)!;
};

/** The element the box had before, now looking like the fresh one */
function redrawn(old: SVGGElement | undefined, fresh: SVGGElement): SVGGElement {
  if (!old) return fresh;
  for (const { name, value } of [...fresh.attributes]) old.setAttribute(name, value);
  old.replaceChildren(...fresh.childNodes);
  return old;
}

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
  /** The arrows as drawn: a cut chain has "and <n> more" boxes that the model lacks */
  private links: Neighbours = { to: new Map(), from: new Map() };
  private layout: GraphLayout<BoxSize> | null = null;
  private size = FALLBACK_SIZE;
  private camera = { x: 0, y: 0, zoom: 1 };
  /** The user moved or zoomed, so a new panel size keeps the place */
  private moved = false;
  /** Fit was the last thing the user chose, so a new panel size fits again */
  private fits = false;
  private selected: string | null = null;
  /** Lit and the rest dimmed: the box with the keyboard focus, else the selected one */
  private pinned: string | null = null;
  /** Lit while the pointer is on it; dims nothing, or the graph would flash under the pointer */
  private hovered: string | null = null;
  /** The clicked box, until the details have taken their room */
  private chosen: string | null = null;
  private tabStop: string | null = null;
  /** What Find in graph found: marked and never dimmed */
  private matches: ReadonlySet<string> = new Set();
  private drag: { x: number; y: number; far: boolean } | null = null;

  constructor(
    private readonly canvas: SVGSVGElement,
    private readonly onSelect: (id: string | null, byKey: boolean) => void,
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
      if (!this.drag?.far) this.highlight(this.pinned, this.idOf(event.target));
    });
    this.nodes.addEventListener('pointerout', (event) => {
      if (!this.idOf(event.relatedTarget)) this.highlight(this.pinned);
    });
    // Not on the SVG: Chrome makes an SVG element with focus listeners a tab stop
    const frame = canvas.parentElement!;
    frame.addEventListener('focusin', (event) => {
      if ((event.target as Element).matches('.graph-box:focus-visible')) this.highlight(this.idOf(event.target), this.hovered);
    });
    frame.addEventListener('focusout', (event) => {
      if (!this.idOf(event.relatedTarget)) this.highlight(this.resting(), this.hovered);
    });
    this.resizing = new ResizeObserver(() => {
      this.readSize();
      if (!this.moved) return this.fits ? this.fit() : this.startView();
      this.applyCamera();
      if (this.chosen) this.revealChain(this.chosen);
      this.chosen = null;
    });
    this.resizing.observe(canvas);
  }

  dispose(): void {
    this.resizing.disconnect();
  }

  /** `keep` is for a refresh: boxes that stay keep their element, and focus, selection, zoom and position stay */
  draw(drawing: Drawing, keep = false): void {
    const { model, joined, centre, shown } = drawing;
    const focused = this.idOf(document.activeElement);
    const before = this.layout?.nodes.find((box) => box.id === focused);
    const old = new Map(keep ? this.boxes : []);
    this.drawing = drawing;
    this.links = shown === model ? joined : neighbours(shown);
    this.readSize();
    this.layout = layoutGraph(shown, measureBox, this.size);
    this.edges.replaceChildren(...arrowElements(this.layout.edges));
    this.boxes.clear();
    const nameOf = namesOf(model);
    for (const box of this.layout.nodes) this.boxes.set(box.id, redrawn(old.get(box.id), boxElement(box, joined, nameOf)));
    this.placeBoxes();
    const first = centre ?? this.layout.nodes[0]?.id ?? null;
    if (!keep) {
      this.hovered = null;
      this.setTabStop(first);
      this.select(centre);
      this.startView();
      if (focused) this.focus(centre);
      return;
    }
    const { hovered, selected } = this;
    this.hovered = hovered && this.has(hovered) ? hovered : null;
    this.setTabStop(this.tabStop && this.has(this.tabStop) ? this.tabStop : first);
    this.select(selected && this.has(selected) ? selected : null);
    this.applyCamera();
    if (before && !this.has(before.id)) this.focusNear(before);
  }

  /** Shows the values of a model with the same structure; false when a value needs a wider box or its first line */
  update(model: GraphModel): boolean {
    if (!this.drawing || !this.layout) return false;
    const values = new Map(model.nodes.map((node) => [node.id, node.value]));
    const changed = this.layout.nodes.filter((box) => box.value !== (values.get(box.id) ?? box.value));
    if (!changed.every((box) => fitsValue(box, values.get(box.id)!))) return false;
    this.drawing.model = model;
    const nameOf = namesOf(model);
    for (const box of changed) {
      box.value = values.get(box.id)!;
      updateValue(this.boxes.get(box.id)!, box, this.drawing.joined, nameOf);
    }
    return true;
  }

  get selection(): string | null {
    return this.selected;
  }

  /** In the order of Home, End and Find in graph */
  get drawn(): readonly GraphNode[] {
    return this.layout?.nodes ?? [];
  }

  has(id: string): boolean {
    return this.boxes.has(id);
  }

  /** The centre is selected without a highlight, unless it has the focus: its chain is all there is */
  select(id: string | null): void {
    if (this.selected) this.boxes.get(this.selected)?.setAttribute('aria-pressed', 'false');
    this.selected = id;
    if (id) this.boxes.get(id)?.setAttribute('aria-pressed', 'true');
    this.highlight(this.resting(), this.hovered);
  }

  mark(ids: readonly string[]): void {
    this.matches = new Set(ids);
    this.highlight(this.pinned, this.hovered);
  }

  /** Selects a box and shows its chain, while the focus stays where it is */
  stepTo(id: string): void {
    this.moved = true;
    this.setTabStop(id);
    this.select(id);
    this.revealChain(id);
  }

  focus(id: string | null = null): void {
    (id ? this.boxes.get(id) : this.canvas)?.focus({ preventScroll: true });
  }

  moveTo(id: string): void {
    this.moved = true;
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
    this.fits = true;
    const { layout, size } = this;
    const zoom = this.fitted();
    if (layout) this.setCamera(Math.max(MARGIN, (size.width - layout.width * zoom) / 2), Math.max(MARGIN, (size.height - layout.height * zoom) / 2), zoom, true);
  }

  /** Taking the focused box out of the document, even to put it back, would take the focus from it */
  private placeBoxes(): void {
    const elements = [...this.boxes.values()];
    const at = elements.findIndex((element) => element === document.activeElement);
    if (at < 0) return this.nodes.replaceChildren(...elements);
    for (const child of [...this.nodes.children]) if (child !== elements[at]) child.remove();
    elements[at].before(...elements.slice(0, at));
    elements[at].after(...elements.slice(at + 1));
  }

  private focusNear(gone: Box): void {
    const [x, y] = centreOf(gone);
    let nearest: Box | null = null;
    let least = Infinity;
    for (const box of this.layout!.nodes) {
      const [bx, by] = centreOf(box);
      const distance = Math.hypot(bx - x, by - y);
      if (distance < least) [nearest, least] = [box, distance];
    }
    if (nearest) this.moveTo(nearest.id);
    else this.focus();
  }

  private idOf(target: EventTarget | null): string | null {
    return (target as Element | null)?.closest?.<SVGGElement>('.graph-box')?.dataset.id ?? null;
  }

  private setTabStop(id: string | null): void {
    if (this.tabStop) this.boxes.get(this.tabStop)?.setAttribute('tabindex', '-1');
    this.tabStop = id;
    if (id) this.boxes.get(id)?.setAttribute('tabindex', '0');
  }

  /** The boxes and arrows the box comes from and reaches */
  private partsOf(id: string | null): Set<string> | null {
    if (!id || !this.drawing || !this.boxes.has(id)) return null;
    const { nodes, edges } = chainOf(this.drawing.shown, id, this.links);
    return new Set([...nodes, ...edges].map((item) => item.id));
  }

  private highlight(pinned: string | null, hovered: string | null = null): void {
    this.pinned = pinned;
    this.hovered = hovered;
    const bright = this.partsOf(pinned);
    const lit = this.partsOf(hovered) ?? bright;
    for (const element of [...this.boxes.values(), ...(this.edges.children as Iterable<SVGGElement>)]) {
      const id = element.dataset.id!;
      const on = !!lit?.has(id);
      const match = this.matches.has(id);
      element.classList.toggle('on', on);
      element.classList.toggle('match', match);
      element.classList.toggle('dim', !!bright && !on && !match && !bright.has(id));
    }
  }

  /** What stays lit when the pointer leaves */
  private resting(): string | null {
    const focused = this.nodes.querySelector<SVGGElement>('.graph-box:focus-visible')?.dataset.id;
    return focused ?? (this.selected === this.drawing?.centre ? null : this.selected);
  }

  private readSize(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.size = width && height ? { width, height } : FALLBACK_SIZE;
  }

  private setCamera(x: number, y: number, zoom: number, glide = false): void {
    this.camera = { x, y, zoom };
    this.chosen = null;
    this.applyCamera(glide);
  }

  private applyCamera(glide = false): void {
    const { camera, layout, size } = this;
    if (!layout) return;
    camera.x = Math.min(size.width - KEEP, Math.max(Math.min(0, KEEP - layout.width * camera.zoom), camera.x));
    camera.y = Math.min(size.height - KEEP, Math.max(Math.min(0, KEEP - layout.height * camera.zoom), camera.y));
    this.world.classList.toggle('graph-glide', glide);
    // As a style, because CSS does not animate the attribute
    this.world.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
    this.onZoom(camera.zoom);
  }

  private fitted(): number {
    const { layout, size } = this;
    return layout ? Math.min(1, (size.width - 2 * MARGIN) / layout.width, (size.height - 2 * MARGIN) / layout.height) : 1;
  }

  /** At the top left; a chain too long for the view has its property at the first third */
  private startView(): void {
    this.moved = false;
    this.fits = false;
    const { layout, size, drawing } = this;
    if (!layout) return;
    const fitted = this.fitted();
    const zoom = fitted < READABLE_ZOOM ? 1 : fitted;
    const centre = layout.nodes.find((box) => box.id === drawing?.centre);
    this.setCamera(
      centre ? startOf(size.width, layout.width * zoom, centre.x * zoom, size.width / 3) : MARGIN,
      centre ? startOf(size.height, layout.height * zoom, centreOf(centre)[1] * zoom, size.height / 2) : MARGIN,
      zoom,
    );
  }

  private pan(dx: number, dy: number, glide = false): void {
    this.moved = true;
    this.setCamera(this.camera.x + dx, this.camera.y + dy, this.camera.zoom, glide);
  }

  /** Moves as little as needed to show the box's whole chain; a direction it does not fit in counts for the box alone */
  revealChain(id: string): void {
    const box = this.layout?.nodes.find((node) => node.id === id);
    const parts = this.partsOf(id);
    if (!box || !parts) return;
    const chain = this.layout!.nodes.filter((node) => parts.has(node.id));
    const { zoom } = this.camera;
    const left = Math.min(...chain.map((node) => node.x));
    const top = Math.min(...chain.map((node) => node.y));
    const width = Math.max(...chain.map((node) => node.x + node.width)) - left;
    const height = Math.max(...chain.map((node) => node.y + node.height)) - top;
    const wide = width * zoom > this.size.width - 2 * MARGIN;
    const high = height * zoom > this.size.height - 2 * MARGIN;
    this.show(wide ? box.x : left, high ? box.y : top, wide ? box.width : width, high ? box.height : height);
  }

  private reveal(id: string): void {
    const box = this.layout?.nodes.find((node) => node.id === id);
    if (box) this.show(box.x, box.y, box.width, box.height);
  }

  private show(left: number, top: number, width: number, height: number): void {
    const { x, y, zoom } = this.camera;
    const shift = (low: number, length: number, room: number) => (low < MARGIN ? MARGIN - low : Math.min(0, room - MARGIN - low - length));
    this.setCamera(x + shift(x + left * zoom, width * zoom, this.size.width), y + shift(y + top * zoom, height * zoom, this.size.height), zoom, true);
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || !this.drawing || !this.layout) return;
    const { key } = event;
    const boxes = this.layout.nodes;
    const id = this.idOf(event.target);
    const pan = PAN_KEYS[key];
    if (pan && (event.shiftKey || !id)) this.pan(pan[0] * PAN, pan[1] * PAN, true);
    else if (pan) this.moveTo(nextBox(boxes, this.links, id!, key) ?? id!);
    else if (key === '+' || key === '=') this.zoom(ZOOM_IN);
    else if (key === '-') this.zoom(ZOOM_OUT);
    else if (key === '0') this.fit();
    else if (id && (key === 'Enter' || key === ' ')) this.choose(id, true);
    else if (id && (key === 'Home' || key === 'End')) this.moveTo(boxes[key === 'Home' ? 0 : boxes.length - 1].id);
    else return;
    event.preventDefault();
  };

  /** The details take room from the canvas, which must not move the graph */
  private choose(id: string | null, byKey = false): void {
    this.moved = true;
    this.select(id);
    this.onSelect(id, byKey);
    this.chosen = this.selected;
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
