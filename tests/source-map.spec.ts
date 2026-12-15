import { describe, it, expect } from 'bun:test';
import { INDEX_MAP_ERROR, SourceMap, decodeVlq, readDataUrl, sourceMappingUrl } from '@/shared/source-map';

const map = (mappings: string, sources = ['a.ts', 'b.ts']) => new SourceMap({ version: 3, sources, mappings });

describe('decodeVlq', () => {
  it('decodes single and multi-digit values with signs', () => {
    expect(decodeVlq('AAAA')).toEqual([0, 0, 0, 0]);
    expect(decodeVlq('CACE')).toEqual([1, 0, 1, 2]);
    expect(decodeVlq('D')).toEqual([-1]);
    expect(decodeVlq('gB')).toEqual([16]);
    expect(decodeVlq('2HAAU')).toEqual([123, 0, 0, 10]);
  });
});

describe('SourceMap.originalPositionFor', () => {
  // line 0: col 0 -> a.ts 1:1, col 4 -> a.ts 1:3; line 1 empty; line 2: col 2 -> b.ts 2:1, col 8 unmapped
  const sample = map('AAAA,IAAE;;ECCF,M');

  it('returns 1-based positions for an exact segment', () => {
    expect(sample.originalPositionFor(0, 0)).toEqual({ source: 'a.ts', line: 1, column: 1 });
    expect(sample.originalPositionFor(0, 4)).toEqual({ source: 'a.ts', line: 1, column: 3 });
  });

  it('uses the closest segment before the column', () => {
    expect(sample.originalPositionFor(0, 6)).toEqual({ source: 'a.ts', line: 1, column: 3 });
  });

  it('carries source and line deltas across lines', () => {
    expect(sample.originalPositionFor(2, 2)).toEqual({ source: 'b.ts', line: 2, column: 1 });
  });

  it('Short segment: a 2- or 3-field segment maps no line and leaves later lines intact', () => {
    expect(map('AA;AACA').originalPositionFor(1, 0)).toEqual({ source: 'a.ts', line: 2, column: 1 });
    expect(map('AAA;AACA').originalPositionFor(1, 0)).toEqual({ source: 'a.ts', line: 2, column: 1 });
    expect(map('AA').originalPositionFor(0, 0)).toBeNull();
  });

  it('gives null for a line without mappings and for unmapped segments', () => {
    expect(sample.originalPositionFor(1, 0)).toBeNull();
    expect(sample.originalPositionFor(2, 9)).toBeNull();
    expect(sample.originalPositionFor(9, 0)).toBeNull();
  });

  it('falls back to the first mapped segment when the column is before every segment', () => {
    expect(sample.originalPositionFor(2, 0)).toEqual({ source: 'b.ts', line: 2, column: 1 });
  });

  it('keeps each decoded line as one Int32Array of four numbers per segment', () => {
    const lines = (map('AAAA,CACA,E;CAAC') as any).decoded();
    expect(lines.every((line: unknown) => line instanceof Int32Array)).toBe(true);
    expect([...lines[0]]).toEqual([0, 0, 0, 0, 1, 0, 1, 0, 3, -1, 0, 0]);
  });

  it('sorts segments written out of column order', () => {
    expect(map('EAAC,DACA').originalPositionFor(0, 1)).toEqual({ source: 'a.ts', line: 2, column: 2 });
    expect(map('EAAC,DACA').originalPositionFor(0, 2)).toEqual({ source: 'a.ts', line: 1, column: 2 });
  });

  it('answers positions in a 2-million-segment map', () => {
    const line = (first: string) => first + ',CACA'.repeat(999);
    const big = map([line('AAAA'), ...Array.from({ length: 1999 }, () => line('AACA'))].join(';'), ['a.ts']);
    for (const [l, c] of [[0, 0], [0, 999], [1, 0], [1000, 500], [1999, 998], [1999, 5000]]) {
      expect(big.originalPositionFor(l, c)).toEqual({ source: 'a.ts', line: l * 1000 + Math.min(c, 999) + 1, column: 1 });
    }
  });

  describe('index maps', () => {
    const section = (line: number, column: number, map: object) => ({ offset: { line, column }, map: { version: 3, ...map } });

    it('Two sections: positions map into the section that holds their line', () => {
      const map = new SourceMap({ version: 3, sections: [section(40, 0, { sources: ['b.ts'], mappings: 'AAAA;;;;;AAKA' }), section(0, 0, { sources: ['a.ts'], mappings: 'AAAA;AACA' })] });
      expect(map.originalPositionFor(1, 0)).toEqual({ source: 'a.ts', line: 2, column: 1 });
      expect(map.originalPositionFor(45, 0)).toEqual({ source: 'b.ts', line: 6, column: 1 });
      expect(map.sources).toEqual(['a.ts', 'b.ts']);
    });

    it('shifts the columns of a section only on its first line', () => {
      const map = new SourceMap({ version: 3, sections: [section(0, 10, { sources: ['a.ts'], mappings: 'AAAA,KAAK;AACL' })] });
      expect(map.originalPositionFor(0, 12)).toEqual({ source: 'a.ts', line: 1, column: 1 });
      expect(map.originalPositionFor(0, 16)).toEqual({ source: 'a.ts', line: 1, column: 6 });
      expect(map.originalPositionFor(1, 0)).toEqual({ source: 'a.ts', line: 2, column: 1 });
    });

    it('folds a section sourceRoot into its sources', () => {
      expect(new SourceMap({ version: 3, sections: [section(0, 0, { sourceRoot: 'src', sources: ['a.ts'], mappings: 'AAAA' })] }).sources).toEqual(['src/a.ts']);
    });

    it('rejects a section that names a url instead of a map', () => {
      expect(() => new SourceMap({ version: 3, sections: [{ offset: { line: 0, column: 0 }, url: 'part.js.map' }] })).toThrow(INDEX_MAP_ERROR);
    });
  });
});

describe('sourceMappingUrl', () => {
  it('takes the last comment and ignores scripts without one', () => {
    expect(sourceMappingUrl('a\n//# sourceMappingURL=old.map\nb\n//# sourceMappingURL=index.js.map\n')).toBe('index.js.map');
    expect(sourceMappingUrl('/*# sourceMappingURL=x.css.map */')).toBe('x.css.map');
    expect(sourceMappingUrl('console.log(1)')).toBeNull();
  });
});

describe('readDataUrl', () => {
  it('reads base64 and percent-encoded data urls', () => {
    expect(readDataUrl(`data:application/json;base64,${btoa('{"a":1}')}`)).toBe('{"a":1}');
    expect(readDataUrl('data:application/json;charset=utf-8,%7B%22a%22%3A1%7D')).toBe('{"a":1}');
    expect(readDataUrl('http://x/a.map')).toBeNull();
  });
});
