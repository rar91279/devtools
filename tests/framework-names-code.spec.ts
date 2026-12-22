import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FRAMEWORK_NAMES } from '@/hook/framework-names';
import { CODES, encodeNames, namesExpression } from '../scripts/framework-names-code';

const plain = readFileSync(resolve(import.meta.dir, 'fixtures/framework-names.txt'), 'utf8').trim().split(/\s+/);

describe('word-coded framework names', () => {
  it('Framework names unchanged: decodes to exactly the round 87 list', () => {
    expect(FRAMEWORK_NAMES.size).toBe(plain.length);
    expect([...FRAMEWORK_NAMES]).toEqual(plain);
  });

  it('round-trips through the encoder', () => {
    const names = ['$Recognized', 'I18N', 'I18nService', 'IRouter', 'IRouterEvents', 'IRouterOptions', 'RouterEvents', 'RouterOptions'];
    const { words } = encodeNames(names);
    expect(words.length).toBeGreaterThan(0);
    expect([...(0, eval)(namesExpression(names))]).toEqual(names);
  });

  it('round-trips the full list', () => {
    expect([...(0, eval)(namesExpression(plain))]).toEqual(plain);
  });

  it('fails on a name that holds a code character', () => {
    expect(() => encodeNames(['Good', `Bad${CODES[0]}Name`])).toThrow();
  });

  it('never uses characters that break a template literal', () => {
    expect(CODES).not.toMatch(/[`\${\s\w]/);
  });
});
