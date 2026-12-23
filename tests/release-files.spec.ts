import { describe, expect, it } from 'bun:test';
import fs from 'fs';
import path from 'path';

const root = path.join(import.meta.dir, '..');
const read = (file: string) => (fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n') : '');
const manifest = JSON.parse(read('manifest.json')) as { permissions?: string[]; host_permissions?: string[]; optional_host_permissions?: string[] };
const declared = [...(manifest.permissions ?? []), ...(manifest.host_permissions ?? []), ...(manifest.optional_host_permissions ?? [])];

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
    .map((line) => line.match(/^\|\s*`([^`]+)`\s*\|([^|]*)\|([^|]*)\|([^|]*)\|/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map(([, name, granted, code, reason]) => ({ name, granted: granted.trim(), code: code.trim(), reason: reason.trim() }));

  it('has one row with a code reference and a reason for each manifest permission, and none other', () => {
    expect(rows.map((row) => row.name).sort()).toEqual([...declared].sort());
    for (const row of rows) {
      expect(row.code).toMatch(/src\/\S+/);
      expect(row.granted).toBe((manifest.optional_host_permissions ?? []).includes(row.name) ? 'optional, not requested' : 'at install');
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

  it('always allows only the local hosts and leaves every other site optional', () => {
    expect(manifest.host_permissions).toEqual(['http://localhost/*', 'http://127.0.0.1/*']);
    expect(manifest.optional_host_permissions).toEqual(['file:///*', 'http://*/*', 'https://*/*']);
    expect(manifest.permissions ?? []).toEqual([]);
  });

  it('exposes no extension page to web pages', () => {
    expect(Object.keys(manifest)).not.toContain('web_accessible_resources');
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

describe('changelog', () => {
  const version = (JSON.parse(read('package.json')) as { version: string }).version;
  const changelog = read('CHANGELOG.md');
  const changesDir = path.join(root, 'openspec/changes');
  const changeIds = [
    ...fs.readdirSync(changesDir).filter((name) => name.includes('-')),
    ...fs.readdirSync(path.join(changesDir, 'archive')).map((name) => name.replace(/^\d{4}-\d{2}-\d{2}-/, '')),
  ];

  it('has a dated section for the package.json version with the four lists', () => {
    expect(changelog.split('\n').some((line) => /^## \[[^\]]+\] - \d{4}-\d{2}-\d{2}$/.test(line) && line.startsWith(`## [${version}]`))).toBe(true);
    const lists = changelog.slice(changelog.indexOf(`## [${version}]`)).split(/^## /m)[1];
    for (const list of ['Added', 'Changed', 'Fixed', 'Removed']) expect(lists).toContain(`### ${list}\n`);
  });

  it('names every panel tab and the Elements pane', () => {
    for (const name of ['Components', 'Timeline', 'Profiler', 'Memory', 'Router', 'Services', 'Store', 'Messaging', 'Plugins', 'Elements pane']) {
      expect(changelog).toContain(name);
    }
  });

  it('uses no change ids and no decision ids', () => {
    const found = changeIds.filter((id) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(changelog));
    expect(found).toEqual([]);
    expect(changelog).not.toMatch(/\bR\d+-\d+\b/);
  });

  it('keeps the release notes to at most 20 lines from the Added list', () => {
    const notes = read(`docs/store/release-notes-${version}.md`);
    const lines = notes.split('\n').filter((line) => line.startsWith('- '));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(20);
  });
});

describe('relationship and rights note', () => {
  for (const file of ['README.md', 'docs/user-guide.md', 'docs/antora/modules/ROOT/pages/index.adoc']) {
    it(`says near the top of ${file} that the project has no relationship with the Aurelia team and who owns the marks`, () => {
      const top = read(file).split('\n').slice(0, 30).join(' ');
      expect(top).toContain('not made by the Aurelia team');
      expect(top).toContain('no relationship with the Aurelia team or its products');
      expect(top).toContain('do not endorse or support it');
      expect(top).toContain('The Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them');
    });
  }
});

describe('Package check', () => {
  it('lists no tslib, sets no importHelpers and locks no registry URL', () => {
    const pkg = JSON.parse(read('package.json')) as Record<string, Record<string, string> | undefined>;
    const deps = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((field) => Object.keys(pkg[field] ?? {}));
    expect(deps).not.toContain('tslib');
    const tsconfig = read('tsconfig.json');
    expect(tsconfig).not.toMatch(/"importHelpers"\s*:\s*true/);
    // a package resolved from any registry other than the default one is locked with its URL
    expect(read('bun.lock')).not.toMatch(/https?:\/\//);
  });
});

describe('design prototypes', () => {
  const folder = path.join(root, 'docs/team/prototypes');
  const files = fs.readdirSync(folder);

  it('are one HTML file each that names no address to load from', () => {
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(file).toMatch(/\.html$/);
      const page = read(`docs/team/prototypes/${file}`);
      expect(page.match(/https?:\/\/(?!www\.w3\.org\/)[^\s"']+/g) ?? []).toEqual([]);
      expect([...page.matchAll(/<(?:script|img|iframe|link)\b[^>]*\b(?:src|href)="([^"]*)"/g)].map((m) => m[1]).filter((url) => !url.startsWith('data:'))).toEqual([]);
      expect(page).not.toMatch(/@import|\bfetch\(|XMLHttpRequest|\bimport\(/);
    }
  });

  it('are not copied into the build', () => {
    expect(read('vite.config.mjs')).not.toMatch(/docs|prototypes/);
    const dist = path.join(root, 'dist');
    const built = fs.existsSync(dist) ? fs.readdirSync(dist, { recursive: true }).map((file) => path.basename(String(file))) : [];
    for (const file of files) expect(built).not.toContain(file);
  });
});
