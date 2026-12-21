import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve as resolvePath } from 'node:path';

const root = resolvePath(__dirname, '..');

function filesUnder(dir: string, extensions: string[]): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ['node_modules', 'dist'].includes(entry.name) ? [] : filesUnder(path, extensions);
    return extensions.some((extension) => entry.name.endsWith(extension)) ? [join(root, path)] : [];
  });
}

const LIFECYCLE = new Set([
  'constructor', 'binding', 'bound', 'attaching', 'attached', 'detaching', 'detached', 'unbinding',
  'created', 'hydrated', 'hydrating', 'dispose', 'loading', 'canLoad', 'unloading', 'canUnload',
]);
const member = /^ {2}(?:@\w+(?:\([^)]*\))?\s+)?(?:(?:public|private|protected|readonly|static|override|async|declare|get|set)\s+)*#?(\w+)\s*(?:[(:=<!?;]|$)/;

export function classMembers(source: string): string[] {
  const names: string[] = [];
  let inClass = false;
  for (const line of source.split(/\r?\n/)) {
    if (/^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s/.test(line)) inClass = true;
    else if (line.startsWith('}')) inClass = false;
    else if (inClass) {
      const name = line.match(member)?.[1];
      if (name && !LIFECYCLE.has(name) && !name.endsWith('Changed')) names.push(name);
    }
  }
  return names;
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
function wordCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [word] of text.matchAll(/\w+(?:-\w+)*/g)) {
    for (const part of new Set([word, ...word.split('-')])) counts.set(part, (counts.get(part) ?? 0) + 1);
  }
  return counts;
}

// shortcut: word count, common names always pass; upgrade to a per-class reference check if a dead common name slips through
export function deadMembers(viewModels: { file: string; source: string }[], sources: string, e2e: string): string[] {
  const counts = wordCounts(sources);
  const count = (word: string) => counts.get(word) ?? 0;
  return viewModels.flatMap(({ file, source }) =>
    [...new Set(classMembers(source))]
      .filter((name) => {
        const uses = count(name) + (kebab(name) === name ? 0 : count(kebab(name)));
        return uses <= 1 && !e2e.includes(name);
      })
      .map((name) => `${file}: ${name}`),
  );
}

describe('lean source', () => {
  it('finds a getter only its definition names', () => {
    const source = 'export class A {\n  get shown(): boolean {\n    return this.used;\n  }\n  used = true;\n}\n';
    expect(deadMembers([{ file: 'a.ts', source }], source, '')).toEqual(['a.ts: shown']);
  });

  it('counts a template, a kebab binding and e2e as readers', () => {
    const source = 'export class A {\n  shown = 1;\n  selectedKey = 2;\n  probed = 3;\n  binding() {}\n  valueChanged() {}\n}\n';
    const html = '${shown} <b selected-key.bind="x">';
    expect(deadMembers([{ file: 'a.ts', source }], source + html, 'panel.eval("probed")')).toEqual([]);
  });

  it('has no view-model member that only its definition names', () => {
    const sources = filesUnder('src', ['.ts', '.html']);
    const text = sources.map((file) => readFileSync(file, 'utf8')).join('\n');
    const e2e = filesUnder('e2e', ['.ts']).map((file) => readFileSync(file, 'utf8')).join('\n');
    const viewModels = sources
      .filter((file) => /[\\/]src[\\/](panel|sidebar|sources)[\\/]/.test(file) && file.endsWith('.ts'))
      .map((file) => ({ file: relative(root, file).replace(/\\/g, '/'), source: readFileSync(file, 'utf8') }));
    expect(deadMembers(viewModels, text, e2e)).toEqual([]);
  });
});
