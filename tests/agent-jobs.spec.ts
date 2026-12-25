import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JOBS } from '../e2e/helpers/agent-jobs';

const root = resolve(__dirname, '..');
const source = (path: string) => readFileSync(resolve(root, 'e2e/fixtures', path), 'utf8');

describe('debugging jobs of an agent', () => {
  it('has the ten jobs in order', () => {
    expect(JOBS.map(({ fault }) => fault)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  // a model can read the source map of the page, so the code of a fault holds no word about it
  for (const { fault, solve } of JOBS) {
    it(`job ${fault} has its fault in both fixtures, without a comment on it, and its buttons there`, () => {
      const apps = [source(`aurelia-app/src/shop/app-${fault}.ts`), source(`aurelia1-app/src/shop/app-${fault}.js`)];
      const clicked = [...solve.toString().matchAll(/["']\.([a-z]+)["']/g)].map(([, name]) => name);
      for (const code of apps) {
        expect(code).not.toMatch(/(^|\s)\/\/|\/\*/);
        for (const name of clicked) expect(code).toContain(`class="${name}"`);
      }
    });
  }

  it('offers the faults only behind the parameter', () => {
    for (const main of ['aurelia-app/src/main.ts', 'aurelia1-app/src/main.js']) expect(source(main)).toMatch(/params\.(get|has)\('fault'\)/);
  });
});
