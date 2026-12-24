import { describe, expect, it } from 'bun:test';
import { Glob } from 'bun';

const BUILT_IN = ['if', 'else', 'repeat', 'with', 'switch', 'case', 'default-case', 'promise', 'pending', 'then', 'catch', 'portal', 'focus', 'show', 'hide'];

describe('bindable names', () => {
  it('never repeat a custom attribute of Aurelia, which logs "is ambiguous" in the extension', async () => {
    const clashes: string[] = [];
    for await (const file of new Glob('src/**/*.ts').scan('.')) {
      const source = await Bun.file(file).text();
      for (const [, name] of source.matchAll(/@bindable(?:\([^)]*\))?\s+(\w+)/g)) if (BUILT_IN.includes(name)) clashes.push(`${file}: ${name}`);
    }
    expect(clashes).toEqual([]);
  });
});
