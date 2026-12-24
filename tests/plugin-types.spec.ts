import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

const ATTACHMENT = 'docs/antora/modules/ROOT/attachments/aurelia-devtools-plugin.d.ts';
const EXAMPLES = 'tests/plugin-examples.ts';
const CHECK = 'tests/plugin-types.check.ts';
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const key = (path: string) => resolve(path).replace(/\\/g, '/').toLowerCase();

const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], paths: { '@/*': [resolve('src/*')] },
  strict: true, noEmit: true, skipLibCheck: true,
};
const base = ts.createCompilerHost(options);
const parsed = new Map<string, ts.SourceFile | undefined>();

/** Compiles one file strictly, with some files replaced in memory, and returns its messages */
function errorsOf(file: string, replaced: Record<string, string> = {}): string[] {
  const texts = new Map(Object.entries(replaced).map(([path, text]) => [key(path), text]));
  const host: ts.CompilerHost = {
    ...base,
    fileExists: (path) => texts.has(key(path)) || base.fileExists(path),
    readFile: (path) => texts.get(key(path)) ?? base.readFile(path),
    getSourceFile: (path, target) => {
      const text = texts.get(key(path));
      if (text !== undefined) return ts.createSourceFile(path, text, target);
      if (!parsed.has(key(path))) parsed.set(key(path), base.getSourceFile(path, target));
      return parsed.get(key(path));
    },
  };
  const program = ts.createProgram([resolve(file)], options, host);
  const source = program.getSourceFile(resolve(file));
  return [...program.getOptionsDiagnostics(), ...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)].map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
}

const withMember = (path: string, owner: string, member: string) => {
  const text = read(path);
  const at = text.indexOf(`interface ${owner} {`);
  expect(at).toBeGreaterThan(-1);
  const open = text.indexOf('{', at) + 1;
  return { [path]: `${text.slice(0, open)} ${member} ${text.slice(open)}` };
};

describe('types for plugin authors', () => {
  const page = read('docs/antora/modules/ROOT/pages/plugins.adoc');
  const scripts = [...page.matchAll(/\[source,js\]\n----\n([^]*?)\n----/g)].map((m) => m[1]);
  const typed = (script: string) => ({
    [EXAMPLES]: `import type { PluginRegistration, PluginTimelineRow } from '../${ATTACHMENT.replace('.d.ts', '')}';
declare const cart: { items: unknown[]; clear(): void; resize(to: number): void; record: ((row: PluginTimelineRow) => void) | null };
${script.replaceAll("new CustomEvent('aurelia-devtools-plugin-register'", "new CustomEvent<PluginRegistration>('aurelia-devtools-plugin-register'")}`,
  });

  it('are the source types', () => {
    expect(errorsOf(CHECK)).toEqual([]);
  }, 30_000);

  it.each([
    ['src/hook/plugins.ts', 'PluginRegistration', 'extra?: string;'],
    ['src/hook/plugins.ts', 'PluginContext', 'extra: string;'],
    ['src/shared/types.ts', 'PluginRow', 'extra?: string;'],
    ['src/shared/types.ts', 'PluginContent', 'extra?: string;'],
    [ATTACHMENT, 'PluginAction', 'extra?: string;'],
  ])('fail the check when %s gets another member in %s', (path, owner, member) => {
    expect(errorsOf(CHECK, withMember(path, owner, member)).join()).toContain("'true' is not assignable to type 'false'");
  }, 30_000);

  it('accept the examples of the Plugins page', () => {
    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) expect(errorsOf(EXAMPLES, typed(script))).toEqual([]);
  }, 30_000);

  it('report a mistake in an example', () => {
    expect(errorsOf(EXAMPLES, typed(scripts[0].replace("label: 'Items'", "lable: 'Items'"))).join()).toContain('lable');
    expect(errorsOf(EXAMPLES, typed(scripts[0].replace('api: 2', 'api: 1'))).join()).toContain("'1' is not assignable to type '2'");
  }, 30_000);

  it('type the window events that the hook uses', () => {
    const events = (text: string) => [...new Set(text.match(/aurelia-devtools-(?:plugin-\w+|ready)(?=')/g))].sort();
    expect(events(read(ATTACHMENT))).toEqual(events(read('src/hook/plugins.ts')));
    const listener = "import type {} from '../" + ATTACHMENT.replace('.d.ts', '') + "';\nwindow.addEventListener('aurelia-devtools-ready', (event) => { const api: 2 = event.detail.api; return api; });";
    expect(errorsOf(EXAMPLES, { [EXAMPLES]: listener })).toEqual([]);
  }, 30_000);

  it('need no other file and are shown and linked on the Plugins page', () => {
    expect(/^\s*import\b|\bfrom '|import\(/m.test(read(ATTACHMENT))).toBe(false);
    expect(page.includes('xref:attachment$aurelia-devtools-plugin.d.ts[')).toBe(true);
    expect(page.includes('include::attachment$aurelia-devtools-plugin.d.ts[]')).toBe(true);
  });
});
