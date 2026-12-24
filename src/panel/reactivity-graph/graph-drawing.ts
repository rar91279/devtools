import { HIDDEN } from '../../shared/hide-secrets';
import { typeClass } from '../../sidebar/format';
import type { GraphLayout, PlacedNode, Size } from './graph-layout';
import { KIND_WORDS, type GraphNode, type GraphNodeKind, type Neighbours } from './graph-model';

const SVG = 'http://www.w3.org/2000/svg';
/** On a grid, so columns line up and a small change of a value moves nothing */
const WIDTHS = [144, 184, 224, 264];
const MAX_WIDTH = WIDTHS[WIDTHS.length - 1];
const PAD = 8;
const LINE = 16;
const RADIUS = 6;
const RING = 3;
/** The texts stand right of the dot */
const TEXT_X = PAD + 14;
const BASELINE = PAD + 12;
const KIND_GAP = 12;
/** The fonts of the box texts in reactivity-graph.css: the layout needs the widths before anything is drawn */
const UI = '11px system-ui, sans-serif';
const CODE = '12px Menlo, Consolas, "DejaVu Sans Mono", monospace';
const NAME = `600 ${CODE}`;

/** Shorter in the box than in the details */
const BOX_WORDS: Partial<Record<GraphNodeKind, string>> = { controller: 'controller', child: 'child' };
const wordFor = (kind: GraphNodeKind) => BOX_WORDS[kind] ?? KIND_WORDS[kind];

interface BoxLine {
  className: string;
  text: string;
}

export interface BoxSize extends Size {
  lines: BoxLine[];
}

export type Box = PlacedNode<BoxSize>;

let pen: CanvasRenderingContext2D | null = null;
function widthOf(text: string, font: string): number {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = font;
  return pen.measureText(text).width;
}

function cut(text: string, font: string, room: number): string {
  if (widthOf(text, font) <= room) return text;
  let [fits, tooLong] = [1, text.length];
  while (tooLong - fits > 1) {
    const middle = (fits + tooLong) >> 1;
    if (widthOf(`${text.slice(0, middle)}…`, font) <= room) fits = middle;
    else tooLong = middle;
  }
  return `${text.slice(0, fits)}…`;
}

const AT_WORDS = /(?<= )/;
/** Also inside a name such as `selectedCustomerName` */
const AT_CAPITALS = /(?<= )|(?<=[a-z\d])(?=[A-Z])/;

/** Up to two lines. A name is broken only when the whole reason fits that way; what two lines cannot hold is cut */
function reasonLines(text: string, room: number): string[] {
  if (widthOf(text, UI) <= room) return [text];
  const splits = [AT_WORDS, AT_CAPITALS].map((breaks) => {
    let first = '';
    for (const word of text.split(breaks)) {
      if (widthOf((first + word).trimEnd(), UI) > room) break;
      first += word;
    }
    return [first.trimEnd(), text.slice(first.length)];
  });
  const [first, second] = splits.find(([, rest]) => widthOf(rest, UI) <= room) ?? splits[0];
  return [first, cut(second, UI, room)];
}

/** The class a property row gives the same value */
export function valueClass(text: string): string {
  if (text === HIDDEN) return 'graph-quiet';
  if (text.startsWith('"')) return typeClass('string');
  if (/^-?(\d|Infinity$)|^NaN$/.test(text)) return typeClass('number');
  if (text === 'true' || text === 'false') return typeClass('boolean');
  return typeClass(text);
}

const valueLine = (value: string): string => `graph-value ${valueClass(value)}`;

/** The second line: a value, what a page part sets and from what, a binding, or what a child does with the value */
function secondLine(node: GraphNode): BoxLine {
  if (node.value) return { className: valueLine(node.value), text: node.value };
  const text = [node.target, node.binding].filter(Boolean).join(' ');
  return { className: 'graph-quiet', text: text || (node.kind === 'child' ? node.note : '') };
}

export function measureBox(node: GraphNode): BoxSize {
  const name = node.target ? node.name.slice(0, -node.target.length - 1) : node.name;
  const word = wordFor(node.kind);
  const kindRoom = word && widthOf(word, UI) + KIND_GAP;
  const texts = [
    { className: 'graph-name', text: name, font: NAME, beside: Number(kindRoom) },
    { ...secondLine(node), font: CODE, beside: 0 },
  ].filter(({ text }) => text);
  const wanted = TEXT_X + PAD + Math.max(widthOf(node.reason, UI), ...texts.map(({ text, font, beside }) => widthOf(text, font) + beside));
  const width = WIDTHS.find((step) => step >= wanted) ?? MAX_WIDTH;
  const room = width - TEXT_X - PAD;
  const lines = texts.map(({ className, text, font, beside }) => ({ className, text: cut(text, font, room - beside) }));
  if (node.reason) lines.push(...reasonLines(node.reason, room).map((text) => ({ className: 'graph-reason', text })));
  return { width, height: 2 * PAD + lines.length * LINE, lines };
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

const roomOf = (box: Box) => box.width - TEXT_X - PAD;

/** Whether the box has a line for the value and can show it as well as a box measured for it would */
export const fitsValue = (box: Box, value: string) => box.lines.some(({ className }) => className.startsWith('graph-value')) && (box.width === MAX_WIDTH || widthOf(value, CODE) <= roomOf(box));

/** Shows `box.value` in the box that is already drawn */
export function updateValue(element: SVGGElement, box: Box, joined: Neighbours, nameOf: (id: string) => string): void {
  element.querySelector('title')!.textContent = tooltip(box);
  const line = element.querySelector('.graph-value')!;
  line.textContent = cut(box.value, CODE, roomOf(box));
  line.setAttribute('class', valueLine(box.value));
  element.setAttribute('aria-label', spoken(box, joined, nameOf));
}

function lineElement({ target }: Box, { className, text }: BoxLine, index: number): SVGTextElement {
  const isTarget = !!target && index === 1;
  const content = isTarget ? [svg('tspan', { class: 'graph-target' }, text.slice(0, target.length)), text.slice(target.length)] : [text];
  return svg('text', { class: className, x: TEXT_X, y: BASELINE + index * LINE }, ...content);
}

export function boxElement(box: Box, joined: Neighbours, nameOf: (id: string) => string): SVGGElement {
  const { id, kind, width, height } = box;
  return svg(
    'g',
    { class: `graph-box kind-${kind}`, 'data-id': id, role: 'button', tabindex: -1, 'aria-label': spoken(box, joined, nameOf), 'aria-pressed': 'false', transform: `translate(${box.x},${box.y})` },
    svg('title', {}, tooltip(box)),
    svg('rect', { class: 'graph-ring', x: -RING, y: -RING, width: width + 2 * RING, height: height + 2 * RING, rx: RADIUS + RING }),
    svg('rect', { class: 'graph-shape', width, height, rx: RADIUS }),
    svg('circle', { class: 'graph-dot', cx: PAD + 4, cy: PAD + LINE / 2, r: 4 }),
    svg('text', { class: 'graph-kind', x: width - PAD, y: BASELINE }, wordFor(kind)),
    ...box.lines.map((line, index) => lineElement(box, line, index)),
  );
}

export const ARROW_ID = 'graph-arrow';

export function arrowMarker(): SVGMarkerElement {
  return svg('marker', { id: ARROW_ID, viewBox: '0 0 6 6', refX: 7, refY: 3, markerWidth: 6, markerHeight: 6, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, svg('path', { d: 'M0,0L6,3L0,6z', fill: 'context-stroke' }));
}

/** All arrows, then their words, so no arrow runs over a word. The usual mode has its word only while the arrow is lit */
export function arrowElements(edges: GraphLayout['edges']): SVGElement[] {
  const arrows = edges.map(({ id, mode, d }) => svg('g', { class: 'graph-edge', 'data-id': id }, svg('path', { d, 'marker-end': `url(#${ARROW_ID})`, ...(mode === 'twoWay' ? { 'marker-start': `url(#${ARROW_ID})` } : {}) })));
  const words = edges.flatMap(({ id, mode, word }) => (word ? svg('text', { class: mode === 'toView' ? 'graph-word graph-default' : 'graph-word', 'data-id': id, ...word }, mode) : []));
  return [...arrows, ...words];
}
