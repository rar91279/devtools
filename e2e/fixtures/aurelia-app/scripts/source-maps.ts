// Writes public/indexed (indexed.js, its two-section index map and the section loaded by url) and prints the
// inline <script> block for index.html; run once with `bun scripts/source-maps.ts` after changing the originals
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
const lineMap = (source: string, text: string, skip = 0) => ({
  version: 3,
  sources: [source],
  mappings: ';'.repeat(skip) + text.split('\n').map((_, index) => (index ? 'AACA' : 'AAAA')).join(';'),
});

const first = read('src/indexed/first.js');
const second = read('src/indexed/second.js');
mkdirSync(new URL('public/indexed/', root), { recursive: true });
writeFileSync(new URL('public/indexed/indexed.js', root), `${first}\n${second}\n`);
writeFileSync(new URL('public/indexed/second.js.map', root), JSON.stringify(lineMap('../src/indexed/second.js', second)));
writeFileSync(new URL('public/indexed/indexed.js.map', root), JSON.stringify({
  version: 3,
  sections: [
    { offset: { line: 0, column: 0 }, map: lineMap('../src/indexed/first.js', first) },
    { offset: { line: first.split('\n').length, column: 0 }, url: 'second.js.map' },
  ],
}));

const inline = read('src/inline/inline-helper.js');
const map = Buffer.from(JSON.stringify(lineMap('src/inline/inline-helper.js', inline, 1))).toString('base64');
console.log(`<script>\n${inline}\n//# sourceMappingURL=data:application/json;base64,${map}\n</script>`);
