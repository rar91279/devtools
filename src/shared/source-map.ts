export const INDEX_MAP_ERROR = 'Unsupported source map (index map)';

export interface RawSourceMap {
  version?: number;
  sources?: string[];
  sourceRoot?: string;
  mappings?: string;
  sections?: unknown;
}

export interface OriginalPosition {
  source: string;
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
  readonly sources: string[];
  readonly sourceRoot: string;
  private lines: Segment[][] | null = null;

  constructor(private readonly raw: RawSourceMap) {
    if (raw.sections) throw new Error(INDEX_MAP_ERROR);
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
    let source = 0;
    let originalLine = 0;
    let originalColumn = 0;
    this.lines = (this.raw.mappings ?? '').split(';').map((line) => {
      let column = 0;
      return line.split(',').filter(Boolean).map((text) => {
        const [dc, ds, dl, doc] = decodeVlq(text);
        column += dc;
        if (ds === undefined) return [column];
        source += ds;
        originalLine += dl;
        originalColumn += doc;
        return [column, source, originalLine, originalColumn];
      }).sort((a, b) => a[0] - b[0]);
    });
    return this.lines;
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
