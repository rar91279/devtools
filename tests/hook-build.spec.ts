import { describe, it, expect } from 'bun:test';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

const hookPath = resolve(import.meta.dir, '../dist/build/hook.js');
const built = existsSync(hookPath);

if (!built) console.info('hook build check skipped: run `bun run build` to produce dist/build/hook.js');

describe('built hook', () => {
  it.skipIf(!built)('keeps the Break debugger statement and ships no source map', () => {
    const source = readFileSync(hookPath, 'utf8');
    expect(source).toMatch(/\bdebugger\b/);
    expect(source).not.toContain('sourceMappingURL');
  });

  it.skipIf(!built)('keeps no function or class names', () => {
    expect(readFileSync(hookPath, 'utf8')).not.toMatch(/"name",\{value:\w+,configurable:!0\}/);
  });
});
