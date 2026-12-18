import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const OLD_PHRASE = /\b[Oo]pen(ed|s|ing)?\b(?:[^.\n]|\.(?=\S)){0,60}\bin sources\b/;
const SKIPPED = new Set(['docs/team', 'docs/store/release-notes-2.0.0-rc.1.md', 'node_modules']);
const TEXT = /\.(ts|html|css|md|adoc|yml|json)$/;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name).replace(/\\/g, '/');
    if (SKIPPED.has(path) || entry.name === 'node_modules') return [];
    if (entry.isDirectory()) return files(path);
    return TEXT.test(entry.name) ? [path] : [];
  });
}

describe('open in sources wording', () => {
  it('names the action "in Sources" everywhere in src and docs', () => {
    const hits = ['src', 'docs'].flatMap(files).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split(/\r?\n/)
        .flatMap((line, i) => (OLD_PHRASE.test(line) ? [`${path}:${i + 1}: ${line.trim()}`] : [])),
    );
    expect(hits).toEqual([]);
  });
});
