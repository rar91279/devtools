import { describe, it, expect } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const ROOT = 'docs/antora/modules/ROOT';
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const nav = read(`${ROOT}/nav.adoc`);
const guide = read('docs/user-guide.md').replace(/```[\s\S]*?```/g, '');

const navTitles = [...nav.matchAll(/^\*+ xref:[^[]+\[([^\]]+)\]/gm)].map((m) => m[1]);
const guideHeadings = [...guide.matchAll(/^## (.+)$/gm)].map((m) => m[1]).filter((h) => h !== 'Contents');
const panelTabs = [...read('src/panel/panel-app.ts').split('export const PANEL_TABS')[1].split('];')[0].matchAll(/label: '([^']+)'/g)].map((m) => m[1]);

const adocId = (title: string) =>
  '_' +
  title
    .toLowerCase()
    .replace(/<[^>]+>|&[a-z0-9#]+;/g, '')
    .replace(/[^\w\s.-]/g, '')
    .trim()
    .replace(/[\s.-]+/g, '_')
    .replace(/_+$/, '');

function adocIds(page: string): Set<string> {
  const text = read(`${ROOT}/pages/${page}`);
  const ids = new Set<string>();
  for (const m of text.matchAll(/^={2,6} (.+)$/gm)) ids.add(adocId(m[1])).add(m[1]);
  for (const m of text.matchAll(/\[#([\w-]+)[\].]|\[\[([\w-]+)[\],]/g)) ids.add(m[1] ?? m[2]);
  return ids;
}

const ghSlug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s/g, '-');

describe('docs structure', () => {
  it('has the Chrome update note in the guide and the Antora troubleshooting page', () => {
    expect(guide).toContain('**It broke after a Chrome update.**');
    expect(read(`${ROOT}/pages/troubleshooting.adoc`)).toContain('It broke after a Chrome update.::');
  });

  it('explains every inspector notice that links to Troubleshooting', () => {
    const texts = [guide.split('### Troubleshooting')[1].split('\n### ')[0], read(`${ROOT}/pages/troubleshooting.adoc`)];
    for (const text of texts.map((t) => t.replace(/\s+/g, ' '))) {
      for (const notice of [
        'No Aurelia app on this page yet',
        'This component is no longer on the page.',
        'Its parent is no longer on the page either.',
        'This component has nothing rendered to scroll to.',
        'Could not open the component class in Sources',
        'Could not open the template in Sources',
        'Could not open the component class in your editor',
        'Could not open the template in your editor',
        'Could not reveal the component in Elements',
        'Could not scroll the component into view',
        'Several files are named',
      ]) expect(text).toContain(notice);
    }
  });

  it('clones the fork in the install steps and still credits the original project', () => {
    for (const file of ['README.md', 'docs/user-guide.md', `${ROOT}/pages/index.adoc`]) {
      const text = read(file);
      expect([...text.matchAll(/git clone (https:[^\s`]+)/g)].map((m) => m[1])).toEqual(['https://github.com/rar91279/devtools.git']);
      expect(/https:\/\/github\.com\/aurelia\/devtools[)[]/.test(text)).toBe(true);
    }
  });

  it('explains dotted names in the guide and on the Antora components page', () => {
    const section = guide.split('### Names with a dotted underline')[1]?.split('\n### ')[0] ?? '';
    const page = read(`${ROOT}/pages/components.adoc`).split('== Names with a dotted underline')[1]?.split('\n== ')[0] ?? '';
    for (const text of [section, page]) {
      expect(text).toContain('follows by polling');
      expect(text).toContain('BindingEngine.propertyObserver');
      expect(text).toContain('injected services');
    }
  });

  it('lists the panel tabs in the nav in the order of the panel', () => {
    expect(navTitles.filter((t) => panelTabs.includes(t))).toEqual(panelTabs);
  });

  it('gives the guide the same top-level sections as the nav, in the same order', () => {
    expect(guideHeadings.map((h) => h.replace(/ tab$/, ''))).toEqual(navTitles);
  });

  it('lists the guide top-level sections in its Contents list', () => {
    const contents = guide.split('## Contents')[1].split('\n## ')[0];
    const top = [...contents.matchAll(/^- \[([^\]]+)\]/gm)].map((m) => m[1]);
    expect(top).toEqual(guideHeadings);
  });

  it('has no guide link to a missing heading', () => {
    const slugs = new Set([...guide.matchAll(/^#{2,6} (.+)$/gm)].map((m) => ghSlug(m[1])));
    const broken = [...guide.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]).filter((id) => !slugs.has(id));
    expect(broken).toEqual([]);
  });

  it('has no broken xref or in-page reference in the Antora pages', () => {
    const pages = readdirSync(`${ROOT}/pages`).filter((f) => f.endsWith('.adoc'));
    const broken: string[] = [];
    for (const [file, text] of [['nav.adoc', nav] as const, ...pages.map((p) => [p, read(`${ROOT}/pages/${p}`)] as const)]) {
      for (const m of text.matchAll(/xref:([\w-]+\.adoc)(?:#([\w-]+))?\[/g)) {
        if (!existsSync(`${ROOT}/pages/${m[1]}`) || (m[2] && !adocIds(m[1]).has(m[2]))) broken.push(`${file}: ${m[0]}`);
      }
      if (file === 'nav.adoc') continue;
      for (const m of text.matchAll(/<<([\w -]+)[,>]/g)) {
        if (!adocIds(file).has(m[1])) broken.push(`${file}: ${m[0]}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('puts the 5-minute introduction first in the nav and the guide', () => {
    expect(navTitles[0]).toBe('5-minute introduction');
    expect(guideHeadings[0]).toBe('5-minute introduction');
    const page = read(`${ROOT}/pages/quick-start.adoc`);
    for (const next of ['components.adoc', 'timeline.adoc', 'profiler.adoc']) expect(page.includes(`xref:${next}[`)).toBe(true);
  });

  it('links the introduction from the README and names the package version', () => {
    const readme = read('README.md');
    const version = JSON.parse(read('package.json')).version;
    expect(readme).toContain('docs/user-guide.md#5-minute-introduction');
    expect(readme).toContain(`Release candidate: ${version}.`);
  });
  it('starts with a first minute and keeps the panel reference on Panel basics', () => {
    const index = read(`${ROOT}/pages/index.adoc`);
    expect(index.includes('First minute')).toBe(true);
    expect(index.includes('xref:panel-basics.adoc[')).toBe(true);
    expect(index.includes('xref:sources-pane.adoc[')).toBe(true);
    expect(index.includes('status bar')).toBe(false);
    expect(guide.includes('First minute')).toBe(true);
    expect(guide.includes('## Panel basics')).toBe(true);
  });

  it('gives the Plugin API types, the replace and the ship sentences, and no badge', () => {
    const page = read(`${ROOT}/pages/plugins.adoc`);
    expect(/\[source,ts\]\n----\n[^]*?interface /.test(page)).toBe(true);
    for (const text of [page, guide]) {
      expect(text.includes('Registering the same id again replaces the plugin')).toBe(true);
      expect(text.includes('so the code is safe to ship')).toBe(true);
      expect(text.includes('badge, starts collapsed')).toBe(false);
    }
  });

  it('keeps fixture how-tos out of the user docs', () => {
    const pages = readdirSync(`${ROOT}/pages`).map((p) => read(`${ROOT}/pages/${p}`));
    for (const text of [guide, ...pages]) {
      expect(text.includes('Turn on plugins')).toBe(false);
      expect(text.includes('Try it on the fixture')).toBe(false);
    }
    expect(read('e2e/fixtures/README.md')).toContain('Turn on plugins');
  });

  it('keeps maintainer checklists out of the user guide', () => {
    expect(guide.includes('for maintainers')).toBe(false);
    expect(read('docs/team/release-checks.md')).toContain('Manual checks, once per release');
  });
});
