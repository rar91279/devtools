import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(import.meta.dir, '../scripts/set-version.mjs');

describe('set-version', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'set-version-'));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.2.0', scripts: {} }, null, 2) + '\n');
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ manifest_version: 3, version: '1.2.0', version_name: 'old' }, null, 2) + '\n');
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const run = (version: string) => Bun.spawnSync(['bun', script, version], { cwd: dir });
  const read = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8'));

  it('writes the numeric version and the version name for a release candidate', () => {
    expect(run('2.0.0-rc.1').exitCode).toBe(0);
    expect(read('package.json').version).toBe('2.0.0-rc.1');
    expect(read('manifest.json').version).toBe('2.0.0');
    expect(read('manifest.json').version_name).toBe('2.0.0-rc.1');
  });

  it('drops the version name for a final release', () => {
    expect(run('2.0.0').exitCode).toBe(0);
    expect(read('package.json').version).toBe('2.0.0');
    expect(read('manifest.json').version).toBe('2.0.0');
    expect('version_name' in read('manifest.json')).toBe(false);
  });

  it('refuses other pre-release forms and leaves the files alone', () => {
    const result = run('2.0.0-beta');
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr.toString()).toContain('X.Y.Z or X.Y.Z-rc.N');
    expect(read('package.json').version).toBe('1.2.0');
    expect(read('manifest.json').version).toBe('1.2.0');
  });

  it('keeps the other manifest keys in their order', () => {
    run('2.0.0-rc.1');
    expect(Object.keys(read('manifest.json'))).toEqual(['manifest_version', 'version', 'version_name']);
  });
});
