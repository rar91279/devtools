import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMPONENT_GONE, errorSentence } from '@/shared/sentences';

const SRC = join(import.meta.dir, '../src');
const HOME = join(SRC, 'shared', 'sentences.ts');

const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .map((file) => join(SRC, file))
  .filter((file) => /\.(ts|html)$/.test(file) && file !== HOME)
  .map((file) => ({ file: file.slice(SRC.length + 1).replace(/\\/g, '/'), text: readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '') }));

const holding = (words: RegExp): string[] => sources.filter(({ text }) => words.test(text)).map(({ file }) => file);

// The one sentence and the older wordings
const ONCE: Array<[string, RegExp]> = [
  ['the component is gone', /component is no longer|component (was|is) detached|no longer attached|Select it again/i],
  ['the hook does not answer', /hook not available|The page did not answer/i],
];

describe('one sentence for one state', () => {
  it.each(ONCE)('holds the sentence once: %s', (_state, words) => {
    expect(holding(words)).toEqual([]);
  });

  it('gives a sentence for a code of the hook and keeps every other error', () => {
    expect(['component-not-found', 'gone', 'boom'].map(errorSentence)).toEqual([COMPONENT_GONE, 'It is no longer on the page.', 'boom']);
  });
});
