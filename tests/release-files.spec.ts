import { describe, expect, it } from 'bun:test';
import fs from 'fs';
import path from 'path';

const root = path.join(import.meta.dir, '..');
const read = (file: string) => (fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : '');
const manifest = JSON.parse(read('manifest.json')) as { permissions?: string[]; host_permissions?: string[] };
const declared = [...(manifest.permissions ?? []), ...(manifest.host_permissions ?? [])];

function section(markdown: string, heading: string): string {
  const start = markdown.search(new RegExp(`^#+ ${heading}\\s*$`, 'm'));
  if (start < 0) return '';
  const rest = markdown.slice(start).split('\n').slice(1).join('\n');
  const end = rest.search(/^#+ /m);
  return end < 0 ? rest : rest.slice(0, end);
}

describe('store listing', () => {
  const listing = read('docs/store/listing.md');
  const rows = section(listing, 'Permission justifications')
    .split('\n')
    .map((line) => line.match(/^\|\s*`([^`]+)`\s*\|([^|]*)\|([^|]*)\|/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map(([, name, code, reason]) => ({ name, code: code.trim(), reason: reason.trim() }));

  it('has one row with a code reference and a reason for each manifest permission, and none other', () => {
    expect(rows.map((row) => row.name).sort()).toEqual([...declared].sort());
    for (const row of rows) {
      expect(row.code).toMatch(/src\/\S+/);
      expect(row.reason.length).toBeGreaterThan(0);
    }
  });

  it('keeps the short description within the store limit', () => {
    const short = section(listing, 'Short description').trim();
    expect(short.length).toBeGreaterThan(0);
    expect(short.length).toBeLessThanOrEqual(132);
  });
});

describe('manifest', () => {
  it('declares no permission without a use', () => {
    expect(manifest.permissions ?? []).not.toContain('activeTab');
  });
});

describe('privacy policy', () => {
  const policy = read('PRIVACY_POLICY.md');

  it('names only permissions the manifest declares', () => {
    const named = [...section(policy, 'Permissions').matchAll(/^- \*\*`([^`]+)`\*\*/gm)].map((match) => match[1]);
    expect(named.length).toBeGreaterThan(0);
    for (const name of named) expect(declared).toContain(name);
  });

  it('says where settings and files go and what Open in editor and the JetBrains search contact', () => {
    expect(policy).toContain("kept in the extension's local storage");
    expect(policy).toContain('written only when you save them');
    expect(policy).toMatch(/Open in editor[^.]*your own IDE[^.]*\(localhost\)/);
    expect(policy).toMatch(/choosing a JetBrains IDE in Settings[^.]*\(localhost\)/);
  });
});
