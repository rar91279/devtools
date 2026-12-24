import { isOwn, neighbours, type GraphEdge, type GraphModel, type GraphNode, type Neighbours } from './graph-model';

export interface Size {
  width: number;
  height: number;
}

export type PlacedNode<S extends Size = Size> = GraphNode & S & { x: number; y: number };

export interface PlacedEdge extends GraphEdge {
  /** SVG path, in absolute commands */
  d: string;
  endX: number;
  endY: number;
}

export interface GraphLayout<S extends Size = Size> extends Size {
  nodes: PlacedNode<S>[];
  edges: PlacedEdge[];
  /** How many parts are not joined to each other */
  pieces: number;
}

const COLUMN_GAP = 84;
const ROW_GAP = 12;
const PIECE_GAP = 28;
const LANE = 10;
const BEND = 6;
/** Room left of the first column for arrows that run back to it */
const BACK_MARGIN = 48;
const SWEEPS = 12;
const PASSES = 24;
const MAX_STACKS = 8;

/** A box, or the place where a long arrow passes a column */
interface Slot extends Size {
  isLane: boolean;
  column: number;
  /** Position in the column */
  order: number;
  x: number;
  y: number;
  /** Right end of the column */
  edge: number;
  previous: Slot[];
  next: Slot[];
}

interface Route {
  edge: GraphEdge;
  stops: Slot[];
  /** From the middle of the box the arrow leaves */
  offset: number;
  /** Which of the lanes below the piece an arrow against the reading direction takes */
  back: number | null;
}

interface Piece<S extends Size> extends Size {
  boxes: Array<{ node: GraphNode; size: S; slot: Slot }>;
  slots: Slot[];
  routes: Route[];
  /** Height without the lanes of the arrows that run back */
  floor: number;
}

const middle = (slot: Slot) => slot.y + slot.height / 2;

/** The component's boxes stand after all they read, and so does a source that the component writes; other sources stand right before what reads them */
function columnsOf(nodes: GraphNode[], { to, from }: Neighbours): Map<string, number> {
  const column = new Map<string, number>();
  const busy = new Set<string>();
  // The Set grows while it is walked
  const reached = new Set(nodes.filter(isOwn).map((node) => node.id));
  for (const id of reached) for (const next of to.get(id)!) reached.add(next);
  const upstream = new Set(nodes.filter((node) => (node.kind === 'source' ? !reached.has(node.id) : !from.get(node.id)!.length && !isOwn(node))).map((node) => node.id));
  const forward = (id: string): number => {
    if (column.has(id)) return column.get(id)!;
    if (busy.has(id)) return 0;
    busy.add(id);
    const before = from.get(id)!.filter((source) => !upstream.has(source)).map(forward);
    const at = before.length ? Math.max(...before) + 1 : 0;
    column.set(id, at);
    return at;
  };
  const backward = (id: string): number => {
    if (column.has(id)) return column.get(id)!;
    column.set(id, -1);
    const after = to.get(id)!.map(backward);
    const at = after.length ? Math.min(...after) - 1 : 0;
    column.set(id, at);
    return at;
  };
  for (const { id } of nodes) if (!upstream.has(id)) forward(id);
  for (const id of upstream) backward(id);
  const least = Math.min(...column.values());
  for (const [id, at] of column) column.set(id, at - least);
  return column;
}

function crossings(columns: Slot[][]): number {
  let count = 0;
  for (const column of columns) {
    const lines = column.flatMap((slot) => slot.next.map((next) => [slot.order, next.order]));
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) if ((lines[i][0] - lines[j][0]) * (lines[i][1] - lines[j][1]) < 0) count++;
  }
  return count;
}

function crossingsBetween(upper: Slot, lower: Slot): number {
  let count = 0;
  for (const side of ['next', 'previous'] as const) for (const a of upper[side]) for (const b of lower[side]) if (a.order > b.order) count++;
  return count;
}

function reorder(column: Slot[]): void {
  column.forEach((slot, order) => (slot.order = order));
}

function swapNeighbours(columns: Slot[][]): void {
  for (const column of columns) {
    for (let i = 0; i + 1 < column.length; i++) {
      const [upper, lower] = [column[i], column[i + 1]];
      if (crossingsBetween(lower, upper) >= crossingsBetween(upper, lower)) continue;
      [column[i], column[i + 1]] = [lower, upper];
      [upper.order, lower.order] = [lower.order, upper.order];
    }
  }
}

/** The order with the fewest crossings of a few sweeps in both directions */
function untangle(columns: Slot[][]): Slot[][] {
  columns.forEach(reorder);
  let fewest = crossings(columns);
  let best = columns.map((column) => [...column]);
  for (let sweep = 0; sweep < SWEEPS && fewest; sweep++) {
    const side = sweep % 2 ? 'next' : 'previous';
    for (const column of sweep % 2 ? [...columns].reverse() : columns) {
      const weight = new Map(column.map((slot) => [slot, slot[side].length ? slot[side].reduce((sum, joined) => sum + joined.order, 0) / slot[side].length : slot.order]));
      column.sort((a, b) => weight.get(a)! - weight.get(b)!);
      reorder(column);
    }
    swapNeighbours(columns);
    const count = crossings(columns);
    if (count >= fewest) continue;
    fewest = count;
    best = columns.map((column) => [...column]);
  }
  return best;
}

/** Moves each slot towards the ones it is joined to; the mean of a pass down and a pass up keeps the order and the gaps */
function placeRows(columns: Slot[][]): void {
  for (const column of columns) {
    let y = 0;
    for (const slot of column) {
      slot.y = y;
      y += slot.height + ROW_GAP;
    }
  }
  for (let pass = 0; pass < PASSES; pass++) {
    for (const column of pass % 2 ? [...columns].reverse() : columns) {
      const wish = column.map((slot) => {
        // Plain loops: a long chain has 45,000 slots, each met in every pass
        let sum = 0;
        for (const joined of slot.previous) sum += middle(joined);
        for (const joined of slot.next) sum += middle(joined);
        const count = slot.previous.length + slot.next.length;
        return count ? sum / count - slot.height / 2 : slot.y;
      });
      const down: number[] = [];
      const up: number[] = [];
      for (let i = 0; i < column.length; i++) down[i] = i ? Math.max(wish[i], down[i - 1] + column[i - 1].height + ROW_GAP) : wish[i];
      for (let i = column.length - 1; i >= 0; i--) up[i] = i < column.length - 1 ? Math.min(wish[i], up[i + 1] - column[i].height - ROW_GAP) : wish[i];
      column.forEach((slot, i) => (slot.y = (down[i] + up[i]) / 2));
    }
  }
}

/** Arrows leave a box side by side, in the order of what they lead to, so a two-way arrow head belongs to one line */
function spreadStarts(routes: Route[]): void {
  const leaving = new Map<string, Route[]>();
  for (const route of routes) {
    const list = leaving.get(route.edge.from);
    if (list) list.push(route);
    else leaving.set(route.edge.from, [route]);
  }
  const aim = (route: Route) => (route.back === null ? middle(route.stops[1]) : Infinity);
  for (const list of leaving.values()) {
    const step = Math.max(0, Math.min(8, (list[0].stops[0].height - 14) / list.length));
    list.sort((a, b) => (aim(a) === aim(b) ? 0 : aim(a) - aim(b)));
    list.forEach((route, i) => (route.offset = (i - (list.length - 1) / 2) * step));
  }
}

/** Layered layout of one connected piece: sources left, readers right, long arrows get their own lane past the boxes between */
function layoutPiece<S extends Size>(nodes: GraphNode[], edges: GraphEdge[], measure: (node: GraphNode) => S): Piece<S> {
  const columnOf = columnsOf(nodes, neighbours({ nodes, edges }, true));
  const columns: Slot[][] = Array.from({ length: Math.max(...columnOf.values()) + 1 }, () => []);
  const put = (column: number, { width, height }: Size, isLane = false): Slot => {
    const slot: Slot = { isLane, column, width, height, order: 0, x: 0, y: 0, edge: 0, previous: [], next: [] };
    columns[column].push(slot);
    return slot;
  };
  const boxes = nodes.map((node) => {
    const size = measure(node);
    return { node, size, slot: put(columnOf.get(node.id)!, size) };
  });
  const slotOf = new Map(boxes.map(({ node, slot }) => [node.id, slot]));

  let backs = 0;
  let returnsToStart = false;
  const routes = edges.map((edge): Route => {
    const start = slotOf.get(edge.from)!;
    const end = slotOf.get(edge.to)!;
    if (end.column <= start.column) {
      returnsToStart ||= end.column === 0;
      return { edge, stops: [start, end], offset: 0, back: backs++ };
    }
    const stops = [start];
    for (let at = start.column + 1; at < end.column; at++) stops.push(put(at, { width: 0, height: LANE }, true));
    stops.push(end);
    for (let i = 1; i < stops.length; i++) {
      stops[i - 1].next.push(stops[i]);
      stops[i].previous.push(stops[i - 1]);
    }
    return { edge, stops, offset: 0, back: null };
  });

  const ordered = untangle(columns);
  placeRows(ordered);

  const slots = ordered.flat();
  const top = Math.min(...slots.map((slot) => slot.y));
  let x = returnsToStart ? BACK_MARGIN : 0;
  for (const column of ordered) {
    const width = Math.max(...column.map((slot) => slot.width));
    for (const slot of column) {
      slot.x = x;
      slot.y = Math.round(slot.y - top);
      slot.edge = x + width;
      if (slot.isLane) slot.width = width;
    }
    x += width + COLUMN_GAP;
  }
  spreadStarts(routes);
  const floor = Math.max(...slots.map((slot) => slot.y + slot.height));
  const hasRightTurn = routes.some((route) => route.back !== null && route.stops[0].column === ordered.length - 1);
  return { boxes, slots, routes, floor, width: x - COLUMN_GAP + (hasRightTurn ? BACK_MARGIN : 0), height: floor + (backs ? ROW_GAP + backs * LANE : 0) };
}

function pathOf({ stops, offset }: Route): string {
  const leave = (slot: Slot) => middle(slot) + (slot === stops[0] ? offset : 0);
  // Straight to the end of the column first, so no arrow bends behind a wider box above or below
  let d = `M${stops[0].x + stops[0].width},${leave(stops[0])}H${stops[0].edge}`;
  for (let i = 1; i < stops.length; i++) {
    const [before, stop] = [stops[i - 1], stops[i]];
    const bend = (before.edge + stop.x) / 2;
    d += ` C${bend},${leave(before)} ${bend},${leave(stop)} ${stop.x},${leave(stop)}`;
    if (stop.isLane) d += ` H${stop.x + stop.width}`;
  }
  return d;
}

/** Around the boxes: down in the gap after its column, back below the piece, up in the gap before the target */
function backPathOf({ stops: [start, end], offset, back }: Route, floor: number): string {
  const shift = (back! % 4) * 5;
  const [y1, y2, lane] = [middle(start) + offset, middle(end), floor + ROW_GAP + back! * LANE];
  const [right, left] = [start.edge + 16 + shift, end.x - 24 - shift];
  return [
    `M${start.x + start.width},${y1}H${right - BEND}`,
    `Q${right},${y1} ${right},${y1 + BEND}V${lane - BEND}`,
    `Q${right},${lane} ${right - BEND},${lane}H${left + BEND}`,
    `Q${left},${lane} ${left},${lane - BEND}V${y2 + BEND}`,
    `Q${left},${y2} ${left + BEND},${y2}H${end.x}`,
  ].join(' ');
}

function piecesOf(model: GraphModel): GraphModel[] {
  const { to, from } = neighbours(model);
  const pieceOf = new Map<string, GraphModel>();
  const pieces: GraphModel[] = [];
  for (const node of model.nodes) {
    if (!pieceOf.has(node.id)) {
      const piece: GraphModel = { nodes: [], edges: [] };
      const ids = new Set([node.id]);
      for (const id of ids) for (const next of [...to.get(id)!, ...from.get(id)!]) ids.add(next);
      for (const id of ids) pieceOf.set(id, piece);
      pieces.push(piece);
    }
    pieceOf.get(node.id)!.nodes.push(node);
  }
  for (const edge of model.edges) pieceOf.get(edge.from)!.edges.push(edge);
  return pieces;
}

/** Packs the pieces into the number of stacks that lets the whole graph be shown largest, and moves them there */
function pack<S extends Size>(pieces: Piece<S>[], view: Size): Size {
  let best: { scale: number; places: Array<{ piece: Piece<S>; stack: number; y: number }>; widths: number[]; size: Size } | null = null;
  for (let count = 1; count <= Math.min(pieces.length, MAX_STACKS); count++) {
    const widths = new Array<number>(count).fill(0);
    const heights = new Array<number>(count).fill(0);
    const places = pieces.map((piece) => {
      const stack = heights.indexOf(Math.min(...heights));
      const y = heights[stack];
      heights[stack] += piece.height + PIECE_GAP;
      widths[stack] = Math.max(widths[stack], piece.width);
      return { piece, stack, y };
    });
    const size = { width: widths.reduce((sum, width) => sum + width + COLUMN_GAP, -COLUMN_GAP), height: Math.max(...heights) - PIECE_GAP };
    const scale = Math.min(view.width / size.width, view.height / size.height);
    if (!best || scale > best.scale) best = { scale, places, widths, size };
  }
  if (!best) return { width: 0, height: 0 };
  for (const { piece, stack, y } of best.places) {
    const x = best.widths.slice(0, stack).reduce((sum, width) => sum + width + COLUMN_GAP, 0);
    for (const slot of piece.slots) {
      slot.x += x;
      slot.edge += x;
      slot.y += y;
    }
    piece.floor += y;
  }
  return best.size;
}

/** Parts with a reason first, then the larger ones: that is where a problem is looked for */
function byImportance<S extends Size>({ boxes: a }: Piece<S>, { boxes: b }: Piece<S>): number {
  const reasons = (boxes: Piece<S>['boxes']) => Number(boxes.some(({ node }) => node.reason));
  const [first, second] = [a[0].node.name, b[0].node.name];
  return reasons(b) - reasons(a) || b.length - a.length || (first < second ? -1 : Number(first > second));
}

/** Boxes in columns from source to effect; the same model gives the same layout. What `measure` returns stays on the box */
export function layoutGraph<S extends Size>(model: GraphModel, measure: (node: GraphNode) => S, view: Size): GraphLayout<S> {
  const pieces = piecesOf(model)
    .map(({ nodes, edges }) => layoutPiece(nodes, edges, measure))
    .sort(byImportance);
  const size = pack(pieces, view);
  return {
    ...size,
    pieces: pieces.length,
    nodes: pieces.flatMap(({ boxes }) => boxes.map(({ node, size: measured, slot }) => ({ ...node, ...measured, x: slot.x, y: slot.y }))),
    edges: pieces.flatMap(({ routes, floor }) =>
      routes.map((route) => {
        const end = route.stops[route.stops.length - 1];
        return { ...route.edge, d: route.back === null ? pathOf(route) : backPathOf(route, floor), endX: end.x, endY: middle(end) };
      }),
    ),
  };
}
