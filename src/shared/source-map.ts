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

/** [generated column, source index, original line, original column] per segment; unmapped segments have only the column. */
type Segment = number[];

export class SourceMap {
  readonly sources: (string | null)[];
  readonly sourceRoot: string;
  private lines: Segment[][] | null = null;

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
    let found: Segment | undefined;
    for (const segment of segments) {
      if (segment[0] > column) break;
      found = segment;
    }
    found ??= segments.find((segment) => segment.length >= 4);
    if (!found || found.length < 4) return null;
    return { source: this.sources[found[1]], line: found[2] + 1, column: found[3] + 1 };
  }

  // Source, line and column deltas carry across lines, so the whole string is decoded once
  private decoded(): Segment[][] {
    if (this.lines) return this.lines;
    if (this.sections.length) return (this.lines = this.joinSections());
    let source = 0;
    let originalLine = 0;
    let originalColumn = 0;
    this.lines = (this.raw.mappings ?? '').split(';').map((line) => {
      let column = 0;
      return line.split(',').filter(Boolean).map((text) => {
        const [dc, ds, dl, doc] = decodeVlq(text);
        column += dc;
        if (doc === undefined) return [column];
        source += ds;
        originalLine += dl;
        originalColumn += doc;
        return [column, source, originalLine, originalColumn];
      }).sort((a, b) => a[0] - b[0]);
    });
    return this.lines;
  }

  // Each section's lines move down by its line offset, its first line right by its column offset, its source indexes past the sources before it
  private joinSections(): Segment[][] {
    const lines: Segment[][] = [];
    let sourceBase = 0;
    for (const { line, column, map } of this.sections) {
      map.decoded().forEach((segments, index) => {
        const shift = index ? 0 : column;
        const target = (lines[line + index] ??= []);
        for (const segment of segments) target.push(segment.length < 4 ? [segment[0] + shift] : [segment[0] + shift, segment[1] + sourceBase, segment[2], segment[3]]);
      });
      sourceBase += map.sources.length;
    }
    return lines;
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
