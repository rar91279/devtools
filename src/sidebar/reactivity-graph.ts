import type { ReactivityEntry, ReactivityNode, ReactivitySnapshot } from '../shared/types';
import { BINDING_TYPE_LABELS } from './format';

export const GRAPH_MAX_VERTICES = 120;
export const GRAPH_ROW = 20;
const ROW_GAP = 6;
const COLUMN_GAP = 48;
const MIN_WIDTH = 60;
const MAX_WIDTH = 180;
const PADDING = 12;
const MARGIN = 2;

export const ENTRY_WORDS: Record<string, string> = {
  property: 'property binding',
  attribute: 'attribute binding',
  interpolation: 'interpolation',
  listener: 'event listener',
  ref: 'ref binding',
  let: 'let binding',
  watch: 'watcher',
  get: 'getter',
  this: 'own property',
  foreign: 'foreign property',
};

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;
export const nodeId = (node: ReactivityNode): string => (node.foreign ? `foreign:${node.label}` : node.key);

export type VertexKind = 'key' | 'getter' | 'foreign' | 'binding' | 'watch';

export interface GraphVertex {
  id: string;
  label: string;
  kind: VertexKind;
  kindWord: string;
  name: string;
  openable: boolean;
  key?: string;
  bindingId?: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
}

export interface Graph {
  vertices: GraphVertex[];
  edges: GraphEdge[];
}

export interface LaidVertex extends GraphVertex {
  column: number;
  row: number;
  x: number;
  y: number;
  width: number;
  text: string;
}

export interface LaidEdge extends GraphEdge {
  d: string;
}

export interface GraphLayout {
  vertices: LaidVertex[];
  edges: LaidEdge[];
  columns: string[][];
  width: number;
  height: number;
  targets: Record<string, string[]>;
  sources: Record<string, string[]>;
}

export type Tone = 'active' | 'related' | 'dim';

function nodeVertex(node: ReactivityNode): GraphVertex {
  const reads = node.reads.length;
  const used = node.usedBy.length;
  const words = [
    node.label,
    node.isGetter ? 'getter' : '',
    node.foreign?.classHint ? `class ${node.foreign.classHint}` : '',
    reads ? plural(reads, 'read') : '',
    used ? `${used} used by` : '',
  ];
  return {
    id: `n:${nodeId(node)}`,
    label: node.label,
    kind: node.isGetter ? 'getter' : node.foreign ? 'foreign' : 'key',
    kindWord: node.isGetter ? 'get' : '',
    name: words.filter(Boolean).join(', '),
    openable: true,
    key: node.foreign ? undefined : node.key,
  };
}

function entryVertexId(entry: ReactivityEntry): string {
  if (entry.kind === 'foreign') return `n:foreign:${entry.label}`;
  if ((entry.kind === 'get' || entry.kind === 'this') && entry.key) return `n:${entry.key}`;
  if (entry.kind === 'watch') return `w:${entry.label}`;
  return `b:${entry.bindingId ?? entry.label}`;
}

function entryVertex(entry: ReactivityEntry): GraphVertex {
  const id = entryVertexId(entry);
  const word = ENTRY_WORDS[entry.kind] ?? entry.kind;
  if (id.startsWith('n:')) {
    const kind: VertexKind = entry.kind === 'get' ? 'getter' : entry.kind === 'foreign' ? 'foreign' : 'key';
    return { id, label: entry.label, kind, kindWord: kind === 'getter' ? 'get' : '', name: entry.label, openable: true, key: kind === 'foreign' ? undefined : entry.key };
  }
  if (entry.kind === 'watch') return { id, label: entry.label, kind: 'watch', kindWord: 'watch', name: `${entry.label}, ${word}`, openable: false };
  return { id, label: entry.label, kind: 'binding', kindWord: BINDING_TYPE_LABELS[entry.kind] ?? entry.kind, name: `${entry.label}, ${word}`, openable: !!entry.bindingId, bindingId: entry.bindingId };
}

export function buildGraph(snapshot: ReactivitySnapshot | null): Graph {
  const vertices = new Map<string, GraphVertex>();
  const edges = new Map<string, GraphEdge>();
  const nodes = snapshot?.nodes ?? [];
  for (const node of nodes) {
    const vertex = nodeVertex(node);
    vertices.set(vertex.id, vertex);
  }
  const link = (from: string, to: string) => {
    const id = `${from}>${to}`;
    if (!edges.has(id)) edges.set(id, { id, from, to });
  };
  const ensure = (entry: ReactivityEntry) => {
    const id = entryVertexId(entry);
    if (!vertices.has(id)) vertices.set(id, entryVertex(entry));
    return id;
  };
  for (const node of nodes) {
    const id = `n:${nodeId(node)}`;
    for (const entry of node.usedBy) link(id, ensure(entry));
    if (node.isGetter) for (const entry of node.reads) link(ensure(entry), id);
  }
  return { vertices: [...vertices.values()], edges: [...edges.values()] };
}

const isNode = (vertex: GraphVertex) => vertex.kind === 'key' || vertex.kind === 'getter' || vertex.kind === 'foreign';
const byLabel = (a: GraphVertex, b: GraphVertex) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : Infinity);

function fit(vertex: GraphVertex, charWidth: number): { width: number; text: string } {
  const extra = vertex.kindWord ? vertex.kindWord.length + 1 : 0;
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil((vertex.label.length + extra) * charWidth) + PADDING));
  const room = Math.floor((MAX_WIDTH - PADDING) / charWidth) - extra;
  const text = vertex.label.length > room ? `${vertex.label.slice(0, Math.max(1, room - 1))}…` : vertex.label;
  return { width, text };
}

export function layoutGraph(graph: Graph, charWidth: number): GraphLayout {
  const byId = new Map(graph.vertices.map((v) => [v.id, v]));
  const targets: Record<string, string[]> = {};
  const sources: Record<string, string[]> = {};
  for (const v of graph.vertices) {
    targets[v.id] = [];
    sources[v.id] = [];
  }
  for (const e of graph.edges) {
    targets[e.from].push(e.to);
    sources[e.to].push(e.from);
  }

  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const getterDepth = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return -1;
    visiting.add(id);
    const deepest = Math.max(-1, ...sources[id].filter((s) => byId.get(s)!.kind === 'getter').map(getterDepth));
    visiting.delete(id);
    depth.set(id, deepest + 1);
    return deepest + 1;
  };

  const columnOf = new Map<string, number>();
  let readerColumn = 1;
  for (const v of graph.vertices) {
    if (v.kind !== 'getter') continue;
    const c = 1 + getterDepth(v.id);
    columnOf.set(v.id, c);
    readerColumn = Math.max(readerColumn, c + 1);
  }
  for (const v of graph.vertices) if (!columnOf.has(v.id)) columnOf.set(v.id, isNode(v) ? 0 : readerColumn);

  const columns: GraphVertex[][] = Array.from({ length: readerColumn + 1 }, () => []);
  for (const v of graph.vertices) columns[columnOf.get(v.id)!].push(v);
  const rowOf = new Map<string, number>();
  const place = (column: GraphVertex[]) => column.forEach((v, i) => rowOf.set(v.id, i));

  columns[0].sort(byLabel);
  place(columns[0]);
  for (let c = 1; c < columns.length; c++) {
    const weight = new Map(columns[c].map((v) => [v.id, mean(sources[v.id].filter((s) => rowOf.has(s)).map((s) => rowOf.get(s)!))]));
    columns[c].sort((a, b) => weight.get(a.id)! - weight.get(b.id)! || byLabel(a, b));
    place(columns[c]);
  }
  const back = new Map(columns[0].map((v) => [v.id, mean(targets[v.id].map((t) => rowOf.get(t)!))]));
  columns[0].sort((a, b) => back.get(a.id)! - back.get(b.id)! || byLabel(a, b));
  place(columns[0]);

  const nonEmpty = columns.filter((column) => column.length);
  const vertices: LaidVertex[] = [];
  let x = MARGIN;
  nonEmpty.forEach((column, c) => {
    const fitted = column.map((v) => fit(v, charWidth));
    column.forEach((v, row) => vertices.push({ ...v, ...fitted[row], column: c, row, x, y: MARGIN + row * (GRAPH_ROW + ROW_GAP) }));
    x += Math.max(...fitted.map((f) => f.width)) + COLUMN_GAP;
  });

  const laid = new Map(vertices.map((v) => [v.id, v]));
  const edges: LaidEdge[] = graph.edges.map((e) => {
    const from = laid.get(e.from)!;
    const to = laid.get(e.to)!;
    const x1 = from.x + from.width;
    const y1 = from.y + GRAPH_ROW / 2;
    const x2 = to.x;
    const y2 = to.y + GRAPH_ROW / 2;
    const mid = (x1 + x2) / 2;
    return { ...e, d: `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}` };
  });

  const tallest = Math.max(0, ...nonEmpty.map((column) => column.length));
  return {
    vertices,
    edges,
    columns: nonEmpty.map((column) => column.map((v) => v.id)),
    width: Math.max(0, x - COLUMN_GAP + MARGIN),
    height: tallest ? tallest * (GRAPH_ROW + ROW_GAP) - ROW_GAP + 2 * MARGIN : 0,
    targets,
    sources,
  };
}

export function toneFor(layout: GraphLayout, activeId: string | null): Record<string, Tone> {
  if (!activeId || !layout.targets[activeId]) return {};
  const tone: Record<string, Tone> = {};
  for (const v of layout.vertices) tone[v.id] = 'dim';
  for (const e of layout.edges) tone[e.id] = 'dim';
  for (const id of [...layout.targets[activeId], ...layout.sources[activeId]]) tone[id] = 'related';
  for (const e of layout.edges) if (e.from === activeId || e.to === activeId) tone[e.id] = 'related';
  tone[activeId] = 'active';
  return tone;
}
