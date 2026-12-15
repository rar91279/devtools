export const INDEX_MAP_ERROR = 'Unsupported source map (index map)';

export interface RawSourceMap {
  version?: number;
  sources?: (string | null)[];
  sourceRoot?: string;
  mappings?: string;
  sections?: IndexSection[];
}

/** A section of an index map; the locator replaces `url` with the loaded `map` */
export interface IndexSection {
  offset: { line: number; column: number };
  map?: RawSourceMap;
  url?: string;
}

export interface OriginalPosition {
  source: string | null;
  /** 1-based */
  line: number;
  /** 1-based */
  column: number;
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const DIGIT = new Map([...BASE64].map((char, index) => [char, index]));

export function decodeVlq(segment: string): number[] {
  const values: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = DIGIT.get(char) ?? 0;
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
      continue;
    }
    values.push(value & 1 ? -(value >>> 1) : value >>> 1);
    value = 0;
    shift = 0;
  }
  return values;
}

/** Four numbers per segment, sorted by column: generated column, source index (-1 when unmapped), original line, original column. Typed arrays keep a 2-million-segment map near 32 MB instead of one array object per segment. */
type Line = Int32Array;
const EMPTY = new Int32Array(0);

function sortedByColumn(line: Line): Line {
  const count = line.length / 4;
  const order = Array.from({ length: count }, (_, index) => index).sort((a, b) => line[a * 4] - line[b * 4]);
  const sorted = new Int32Array(line.length);
  order.forEach((from, to) => sorted.set(line.subarray(from * 4, from * 4 + 4), to * 4));
  return sorted;
}

export class SourceMap {
  readonly sources: (string | null)[];
  readonly sourceRoot: string;
  private lines: Line[] | null = null;

  private readonly sections: { line: number; column: number; map: SourceMap }[] = [];

  constructor(private readonly raw: RawSourceMap) {
    if (raw.sections) {
      if (raw.sections.some((section) => !section.map)) throw new Error(INDEX_MAP_ERROR);
      this.sections = [...raw.sections]
        .sort((a, b) => a.offset.line - b.offset.line || a.offset.column - b.offset.column)
        .map(({ offset, map }) => ({ ...offset, map: new SourceMap(map!) }));
      this.sources = this.sections.flatMap(({ map }) => map.sources.map((source) => (source !== null && map.sourceRoot ? `${map.sourceRoot.replace(/\/?$/, '/')}${source}` : source)));
      this.sourceRoot = '';
      return;
    }
    this.sources = raw.sources ?? [];
    this.sourceRoot = raw.sourceRoot ?? '';
  }

  originalPositionFor(line: number, column: number): OriginalPosition | null {
    const segments = this.decoded()[line];
    if (!segments?.length) return null;
    let low = 0;
    let high = segments.length / 4 - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (segments[middle * 4] <= column) {
        found = middle * 4;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    if (found < 0) for (let at = 1; at < segments.length && found < 0; at += 4) if (segments[at] >= 0) found = at - 1;
    if (found < 0 || segments[found + 1] < 0) return null;
    return { source: this.sources[segments[found + 1]], line: segments[found + 2] + 1, column: segments[found + 3] + 1 };
  }

  // Source, line and column deltas carry across lines, so the whole string is decoded once
  private decoded(): Line[] {
    if (this.lines) return this.lines;
    if (this.sections.length) return (this.lines = this.joinSections());
    let source = 0;
    let originalLine = 0;
    let originalColumn = 0;
    this.lines = (this.raw.mappings ?? '').split(';').map((line) => {
      if (!line) return EMPTY;
      const texts = line.split(',').filter(Boolean);
      const segments = new Int32Array(texts.length * 4);
      let column = 0;
      let sorted = true;
      texts.forEach((text, index) => {
        const [dc, ds, dl, doc] = decodeVlq(text);
        if (dc < 0) sorted = false;
        column += dc;
        const at = index * 4;
        segments[at] = column;
        if (doc === undefined) {
          segments[at + 1] = -1;
          return;
        }
        source += ds;
        originalLine += dl;
        originalColumn += doc;
        segments[at + 1] = source;
        segments[at + 2] = originalLine;
        segments[at + 3] = originalColumn;
      });
      return sorted ? segments : sortedByColumn(segments);
    });
    return this.lines;
  }

  // Each section's lines move down by its line offset, its first line right by its column offset, its source indexes past the sources before it
  private joinSections(): Line[] {
    const lines: number[][] = [];
    let sourceBase = 0;
    for (const { line, column, map } of this.sections) {
      map.decoded().forEach((segments, index) => {
        const shift = index ? 0 : column;
        const target = (lines[line + index] ??= []);
        for (let at = 0; at < segments.length; at += 4) {
          const mapped = segments[at + 1] >= 0;
          target.push(segments[at] + shift, mapped ? segments[at + 1] + sourceBase : -1, segments[at + 2], segments[at + 3]);
        }
      });
      sourceBase += map.sources.length;
    }
    return Array.from(lines, (segments) => (segments ? Int32Array.from(segments) : EMPTY));
  }
}

export function sourceMappingUrl(script: string): string | null {
  const matches = [...script.matchAll(/[#@]\s*sourceMappingURL=([^\s'"*]+)/g)];
  return matches.length ? matches[matches.length - 1][1] : null;
}

export function readDataUrl(url: string): string | null {
  const match = /^data:[^,]*?(;base64)?,(.*)$/s.exec(url);
  if (!match) return null;
  if (!match[1]) return decodeURIComponent(match[2]);
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
