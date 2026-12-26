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
  for (const { fault, file, solve } of JOBS) {
    it(`job ${fault} has its fault in both fixtures, without a comment on it, and its buttons there`, () => {
      const apps = [source(`aurelia-app/src/shop/${file}.ts`), source(`aurelia1-app/src/shop/${file}.js`)];
      const clicked = [...solve.toString().matchAll(/["']\.([a-z]+)["']/g)].map(([, name]) => name);
      for (const code of apps) {
        expect(code).not.toMatch(/(^|\s)\/\/|\/\*|\bfault/i);
        for (const name of clicked) expect(code).toContain(`class="${name}"`);
      }
    });

    it(`job ${fault} is part of the main script in both fixtures`, () => {
      const [start, start1] = [source('aurelia-app/src/shop/start.ts'), source('aurelia1-app/src/shop/start.js')];
      const [, name] = new RegExp(`^  ${fault}: (\\w+),$`, 'm').exec(start) ?? [];
      expect(start).toContain(`import * as ${name} from './${file}';`);
      expect(start1).toContain(`  ${fault}: PLATFORM.moduleName('shop/${file}'),`);
    });
  }

  it('has no comment and no hint in the route modules of Aurelia 1, and no chunk for them', () => {
    for (const name of ['invoice-list', 'order-list', 'price-list', 'start-page']) expect(source(`aurelia1-app/src/shop/${name}.js`)).not.toMatch(/(^|\s)\/\/|\/\*|\bfault/i);
    for (const name of ['prices', 'account']) expect(source(`aurelia1-app/src/shop/${name}.js`)).not.toMatch(/moduleName\([^)]*,/);
  });

  it('offers the faults only behind the parameter', () => {
    for (const main of ['aurelia-app/src/main.ts', 'aurelia1-app/src/main.js']) expect(source(main)).toMatch(/params\.(get|has)\('fault'\)/);
  });
});
