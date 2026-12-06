// Installs the Aurelia 2 release named by AURELIA_TAG (an npm dist-tag or a version) into the compat fixture
// and copies the v2 fixture's sources there, so they resolve that release instead of the pinned one.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs';
import path from 'path';

const v2 = path.join(import.meta.dir, '..', 'fixtures', 'aurelia-app');
const compat = path.join(import.meta.dir, '..', 'fixtures', 'aurelia-app-compat');
const tag = process.env.AURELIA_TAG || 'latest';

const tags: Record<string, string> = await (await fetch('https://registry.npmjs.org/-/package/aurelia/dist-tags')).json();
const version = tags[tag] ?? (/^\d/.test(tag) ? tag : undefined);
if (!version) throw new Error(`npm has no aurelia tag "${tag}". Tags: ${Object.entries(tags).map(([name, v]) => `${name} (${v})`).join(', ')}`);

const fixture = JSON.parse(readFileSync(path.join(v2, 'package.json'), 'utf8'));
const isAurelia = (name: string) => name === 'aurelia' || name.startsWith('@aurelia/');
const pin = (deps: Record<string, string>) => Object.fromEntries(Object.entries(deps).map(([name, range]) => [name, isAurelia(name) ? version : range]));

writeFileSync(path.join(compat, 'package.json'), JSON.stringify({
  name: 'aurelia-e2e-fixture-compat',
  private: true,
  type: 'module',
  scripts: { build: 'vite build', preview: 'vite preview --port 4177 --strictPort' },
  dependencies: pin(fixture.dependencies),
  devDependencies: pin(fixture.devDependencies),
}, null, 2) + '\n');

for (const entry of ['src', 'public', 'index.html', 'tsconfig.json']) {
  rmSync(path.join(compat, entry), { recursive: true, force: true });
  cpSync(path.join(v2, entry), path.join(compat, entry), { recursive: true });
}
// A lock file from an earlier tag would pin the old release
rmSync(path.join(compat, 'bun.lock'), { force: true });
console.log(`compat: AURELIA_TAG=${tag} → aurelia ${version}`);
