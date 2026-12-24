import { describe, it, expect } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const ROOT = 'docs/antora/modules/ROOT';
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const nav = read(`${ROOT}/nav.adoc`);
const guide = read('docs/user-guide.md').replace(/```[\s\S]*?```/g, '');

const SITE = 'https://rar91279.github.io/devtools/aurelia-devtools/2.0/';
const troubleshooting = read(`${ROOT}/pages/troubleshooting.adoc`);

const navPages = [...nav.matchAll(/^\*+ xref:([^[#]+)\.adoc\[/gm)].map((m) => m[1]);
const navTitles = [...nav.matchAll(/^\*+ xref:[^[]+\[([^\]]+)\]/gm)].map((m) => m[1]);
const guideHeadings = [...guide.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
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
  it('has the Chrome update note on the troubleshooting page', () => {
    expect(troubleshooting).toContain('It broke after a Chrome update.::');
  });

  it('explains every inspector notice that links to Troubleshooting', () => {
    const text = troubleshooting.replace(/\s+/g, ' ');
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
  });

  it('clones the fork in the install steps and still credits the original project', () => {
    for (const file of ['README.md', 'docs/user-guide.md', `${ROOT}/pages/index.adoc`]) {
      const text = read(file);
      expect([...text.matchAll(/git clone (https:[^\s`]+)/g)].map((m) => m[1])).toEqual(['https://github.com/rar91279/devtools.git']);
      expect(/https:\/\/github\.com\/aurelia\/devtools[)[]/.test(text)).toBe(true);
    }
  });

  it('explains dotted names on the components page', () => {
    const page = read(`${ROOT}/pages/components.adoc`).split('== Names with a dotted underline')[1]?.split('\n== ')[0] ?? '';
    expect(page).toContain('follows by polling');
    expect(page).toContain('BindingEngine.propertyObserver');
    expect(page).toContain('injected services');
  });

  it('lists the panel tabs in the nav in the order of the panel', () => {
    expect(navTitles.filter((t) => panelTabs.includes(t))).toEqual(panelTabs);
  });

  it('links every nav page from the short guide, in the order of the nav', () => {
    const list = guide.split('## The full guide')[1]?.split('\n## ')[0] ?? '';
    const links = [...list.matchAll(/^- \[([^\]]+)\]\(([^)]+)\)/gm)].map((m) => `${m[1]} ${m[2]}`);
    expect(links).toEqual(navPages.map((page, i) => `${navTitles[i]} ${SITE}${page}.html`));
  });

  it('keeps the short guide to the introduction, the install steps, the links and the Timeline leftovers', () => {
    expect(guideHeadings.filter((h) => h !== 'Timeline: more details')).toEqual(['5-minute introduction', 'Install and open', 'The full guide']);
  });

  it('links the published site only at pages and sections that exist', () => {
    const texts = ['README.md', 'CHANGELOG.md', 'docs/user-guide.md'].map(read).join('\n');
    const links = [...texts.matchAll(/https:\/\/rar91279\.github\.io\/devtools\/([^\s)#]*)(?:#([\w-]+))?/g)].filter((m) => m[1]);
    const broken = links.filter(([url, path, id]) => {
      const page = path.replace('aurelia-devtools/2.0/', '').replace('.html', '.adoc');
      return !url.startsWith(SITE) || !existsSync(`${ROOT}/pages/${page}`) || (id && !adocIds(page).has(id));
    });
    expect(broken.map((m) => m[0])).toEqual([]);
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

  it('puts the 5-minute introduction first in the nav and before the install steps of the guide', () => {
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
  });

  it('gives the Plugin API types, the replace and the ship sentences, and no badge', () => {
    const page = read(`${ROOT}/pages/plugins.adoc`);
    expect(/\[source,ts\]\n----\ninclude::attachment\$[\w-]+\.d\.ts\[\]\n----/.test(page)).toBe(true);
    expect(page.includes('Registering the same id again replaces the plugin')).toBe(true);
    expect(page.includes('so the code is safe to ship')).toBe(true);
    expect(page.includes('badge, starts collapsed')).toBe(false);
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
