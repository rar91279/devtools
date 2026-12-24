import type { GraphLayout, PlacedNode, Size } from './graph-layout';
import { KIND_WORDS, type GraphNode, type GraphNodeKind, type Neighbours } from './graph-model';

const SVG = 'http://www.w3.org/2000/svg';
const TEXT_WIDTH = 210;
const MIN_TAG = 50;
const LINE = 14;
/** The fonts of the box texts in reactivity-graph.css: the layout needs the widths before anything is drawn */
const UI = '11px system-ui, sans-serif';
const CODE = '11px Menlo, Consolas, "DejaVu Sans Mono", monospace';
const NAME = CODE.replace('11px', '600 12px');
/** Room for the slanted or round ends of a shape, left and right */
const PADDING: Partial<Record<GraphNodeKind, [number, number]>> = { source: [10, 16], getter: [14, 14], callback: [16, 16], watcher: [16, 16], child: [14, 10] };

const paddingOf = ({ kind }: GraphNode) => PADDING[kind] ?? [10, 10];

interface BoxLine {
  className: string;
  text: string;
}

export interface BoxSize extends Size {
  left: number;
  lines: BoxLine[];
}

export type Box = PlacedNode<BoxSize>;

let pen: CanvasRenderingContext2D | null = null;
function widthOf(text: string, font: string): number {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = font;
  return pen.measureText(text).width;
}

function cut(text: string, font: string, room = TEXT_WIDTH): string {
  if (widthOf(text, font) <= room) return text;
  let [fits, tooLong] = [1, text.length];
  while (tooLong - fits > 1) {
    const middle = (fits + tooLong) >> 1;
    if (widthOf(`${text.slice(0, middle)}…`, font) <= room) fits = middle;
    else tooLong = middle;
  }
  return `${text.slice(0, fits)}…`;
}

/** Two parts of one element differ only in their target, so the tag gives way and the target stays whole */
function cutName({ name, target }: GraphNode): string {
  if (!target) return cut(name, NAME);
  const end = ` ${target}`;
  return cut(name.slice(0, -end.length), NAME, Math.max(MIN_TAG, TEXT_WIDTH - widthOf(end, NAME))) + end;
}

function wrap(text: string, font: string): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ').filter(Boolean)) {
    const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && widthOf(longer, font) <= TEXT_WIDTH) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

export function measureBox(node: GraphNode): BoxSize {
  const texts: Array<[className: string, text: string, font: string]> = [
    ['graph-name', node.name, NAME],
    ['graph-value', node.value, CODE],
    ['graph-value', node.binding, CODE],
    ['graph-quiet', node.inside, UI],
    ['graph-quiet', node.note, UI],
    ...wrap(node.reason, UI).map((text): [string, string, string] => ['graph-reason', text, UI]),
  ];
  let widest = widthOf(KIND_WORDS[node.kind], UI);
  const lines: BoxLine[] = [];
  for (const [className, whole, font] of texts) {
    if (!whole) continue;
    const text = className === 'graph-name' ? cutName(node) : cut(whole, font);
    widest = Math.max(widest, widthOf(text, font));
    lines.push({ className, text });
  }
  const [left, right] = paddingOf(node);
  return { lines, left, width: Math.ceil(widest) + left + right, height: 24 + lines.length * LINE };
}

/** Each kind has its own outline, so colour is never the only difference */
function outline({ kind, width: w, height: h }: Box): string {
  if (kind === 'source') return `M0,0H${w - 9}L${w},${h / 2}L${w - 9},${h}H0z`;
  if (kind === 'callback' || kind === 'watcher') return `M9,0H${w - 9}L${w},${h / 2}L${w - 9},${h}H9L0,${h / 2}z`;
  if (kind === 'page') return `M0,0H${w - 9}L${w},9V${h}H0z`;
  const r = kind === 'getter' ? 14 : 2;
  return `M${r},0H${w - r}a${r},${r} 0 0 1 ${r},${r}V${h - r}a${r},${r} 0 0 1 -${r},${r}H${r}a${r},${r} 0 0 1 -${r},-${r}V${r}a${r},${r} 0 0 1 ${r},-${r}z`;
}

/** The folded corner of a page part and the side bars of a child component or template controller */
function innerLine({ kind, width: w, height: h }: Box): string {
  if (kind === 'page') return `M${w - 9},0V9H${w}`;
  if (kind === 'child') return `M5,0V${h}`;
  return kind === 'controller' ? `M5,0V${h}M${w - 5},0V${h}` : '';
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}, ...children: Array<Node | string>): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

/** The accessible name: everything the box shows, and what its arrows say */
function spoken(node: GraphNode, { to, from }: Neighbours, nameOf: (id: string) => string): string {
  const list = (words: string, ids: string[]) => ids.length && `${words} ${ids.map(nameOf).join(', ')}`;
  return [node.name, KIND_WORDS[node.kind], node.value && `value ${node.value}`, node.binding, node.reason, node.inside, node.note, list('comes from', from.get(node.id) ?? []), list('goes to', to.get(node.id) ?? [])].filter(Boolean).join(', ');
}

const tooltip = (box: GraphNode) => [box.name, box.value, box.binding, box.inside, box.note, box.detail, box.advice].filter(Boolean).join('\n');

const roomOf = (box: Box) => box.width - paddingOf(box).reduce((sum, side) => sum + side);

/** Whether the box has a line for the value and can show it as well as a box measured for it would */
export const fitsValue = (box: Box, value: string) => box.lines.some(({ className }) => className === 'graph-value') && (roomOf(box) >= TEXT_WIDTH || widthOf(value, CODE) <= roomOf(box));

/** Shows `box.value` in the box that is already drawn */
export function updateValue(element: SVGGElement, box: Box, joined: Neighbours, nameOf: (id: string) => string): void {
  element.querySelector('title')!.textContent = tooltip(box);
  element.querySelector('.graph-value')!.textContent = cut(box.value, CODE, roomOf(box));
  element.setAttribute('aria-label', spoken(box, joined, nameOf));
}

export function boxElement(box: Box, joined: Neighbours, nameOf: (id: string) => string): SVGGElement {
  const { id, kind, left, width, height } = box;
  const inner = innerLine(box);
  return svg(
    'g',
    { class: `graph-box kind-${kind}`, 'data-id': id, role: 'button', tabindex: -1, 'aria-label': spoken(box, joined, nameOf), 'aria-pressed': 'false', transform: `translate(${box.x},${box.y})` },
    svg('title', {}, tooltip(box)),
    svg('path', { class: 'graph-shape', d: outline(box) }),
    ...(inner ? [svg('path', { class: 'graph-inner', d: inner })] : []),
    svg('rect', { class: 'graph-ring', x: -4, y: -4, width: width + 8, height: height + 8, rx: 4 }),
    svg('text', { class: 'graph-kind', x: left, y: 14 }, KIND_WORDS[kind]),
    ...box.lines.map(({ className, text }, i) => svg('text', { class: className, x: left, y: 29 + i * LINE }, text)),
  );
}

export const ARROW_ID = 'graph-arrow';

export function arrowMarker(): SVGMarkerElement {
  return svg('marker', { id: ARROW_ID, viewBox: '0 0 8 8', refX: 7.5, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, svg('path', { d: 'M0,0.5L8,4L0,7.5z', fill: 'context-stroke' }));
}

/** One group per arrow. Arrows into the same box with the same mode name it once */
export function arrowElements(edges: GraphLayout['edges']): SVGGElement[] {
  const named = new Map<string, string[]>();
  return edges.map(({ id, to, mode, d, endX, endY }) => {
    const group = svg('g', { class: 'graph-edge', 'data-id': id }, svg('path', { d, 'marker-end': `url(#${ARROW_ID})`, ...(mode === 'twoWay' ? { 'marker-start': `url(#${ARROW_ID})` } : {}) }));
    const modes = named.get(to) ?? [];
    named.set(to, modes);
    if (mode && !modes.includes(mode)) {
      group.append(svg('text', { x: endX - 11, y: endY - 5 - 12 * modes.length }, mode));
      modes.push(mode);
    }
    return group;
  });
}
