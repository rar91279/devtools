import { describe, it, expect } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const entry = readFileSync(resolve(src, 'sidebar/sidebar-app.css'), 'utf8');

const registeredModules = (main: string) =>
  new Set([...readFileSync(resolve(src, main), 'utf8').matchAll(/from '(\.[^']+)'/g)].map((m) => resolve(dirname(resolve(src, main)), m[1])));

describe('Shared component styles', () => {
  it('imports every file in src/sidebar/styles exactly once from sidebar-app.css', () => {
    const imports = [...entry.matchAll(/@import '\.\/styles\/([^']+)';/g)].map((m) => m[1]);
    const files = readdirSync(resolve(src, 'sidebar/styles')).filter((file) => file.endsWith('.css'));
    expect(files.length).toBeGreaterThan(0);
    expect([...imports].sort()).toEqual([...files].sort());
  });

  it('keeps no rule in sidebar-app.css outside its imports', () => {
    const rest = entry.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import '[^']+';/g, '').trim();
    expect(rest).toBe('');
  });

  it('hides the inspector when it has the hidden attribute, which its own display rule would beat', () => {
    expect(readFileSync(resolve(src, 'sidebar/styles/inspector-header.css'), 'utf8')).toMatch(/inspector-view\[hidden\]\s*\{\s*display: none;/);
  });

  it('pairs no stylesheet with a component registered on both surfaces', () => {
    const panel = registeredModules('panel/main.ts');
    const shared = [...registeredModules('sidebar/main.ts')].filter((module) => panel.has(module) && existsSync(`${module}.html`));
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.filter((module) => existsSync(`${module}.css`))).toEqual([]);
  });
});

describe('Empty texts', () => {
  it('stand at one position in every pane; only the centred column of the Overview moves them sideways', () => {
    const css = (readdirSync(src, { recursive: true }) as string[]).filter((file) => file.endsWith('.css')).map((file) => readFileSync(resolve(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
    const paddings = css.flatMap((text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)])
      .filter(([, selector]) => /\.(empty|notice)(?![\w-])(?!\))/.test(selector))
      .flatMap(([, selector, body]) => (/padding[^;]*;/.exec(body) ? [[selector.trim(), /padding[^;]*;/.exec(body)![0]]] : []));
    expect(paddings).toEqual(expect.arrayContaining([['.notice', 'padding: var(--space-3);'], ['.empty', 'padding: var(--space-3);'], ['.overview-tab .empty', 'padding-inline: var(--overview-inset);']]));
    expect(paddings).toHaveLength(3);
  });
});

describe('Computed setter rows', () => {
  it('keeps the disclosure gutter on a setter row and lines its name up with plain Computed rows (geometry: inspector-layout-devtools.spec.ts)', () => {
    const style = document.createElement('style');
    style.textContent = readFileSync(resolve(src, 'sidebar/styles/inspector-internals.css'), 'utf8');
    document.head.append(style);
    document.body.innerHTML = '<div class="computed-row setter"><div class="property-list"><div class="property-row" id="top"><span class="disclosure-spacer"></span></div></div></div>';
    expect(getComputedStyle(document.querySelector('#top .disclosure-spacer')!).display).not.toBe('none');
    style.remove();
    document.body.innerHTML = '';
  });
});

describe('Text links', () => {
  const rules = (file: string) =>
    [...readFileSync(resolve(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      selectors: m[1].split(',').map((selector) => selector.trim()),
      body: m[2],
    }));

  it('colours notice links and the Settings footer links with the accent text colour from one rule', () => {
    const linkRules = rules('sidebar/styles/base.css').filter((rule) => rule.selectors.includes('.notice a[href]'));
    expect(linkRules.length).toBe(1);
    expect(linkRules[0].selectors).toContain('.settings-about a');
    expect(linkRules[0].body).toMatch(/color:\s*var\(--accent-text\)/);
  });

  it('keeps no second Settings footer link colour rule', () => {
    expect(rules('sidebar/styles/settings-page.css').filter((rule) => rule.selectors.includes('.settings-about a'))).toEqual([]);
  });
});

describe('Switched-on buttons', () => {
  const stylesheets = readdirSync(src, { recursive: true }).map(String).filter((file) => file.endsWith('.css')).map((file) => readFileSync(resolve(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
  const look = (css: string, classes: string) => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    document.body.innerHTML = `<button class="${classes}" aria-pressed="true"></button>`;
    const { backgroundColor, color } = getComputedStyle(document.body.firstElementChild!);
    style.remove();
    document.body.innerHTML = '';
    return [backgroundColor, color];
  };

  it('give a chip the colours of a pressed button', () => {
    const base = readFileSync(resolve(src, 'sidebar/styles/base.css'), 'utf8');
    const panel = readFileSync(resolve(src, 'panel/panel-app.css'), 'utf8').replace(/@import '[^']+';/g, '');
    const tokens = ':root { --bg-selected: rgb(1, 2, 3); --text: rgb(4, 5, 6); --bg-active: rgb(7, 8, 9); }';
    const button = look(`${tokens}${base}`, 'text-btn');
    expect(button[0]).toMatch(/1, 2, 3/);
    expect(look(`${tokens}${base}${panel}`, 'layer-chip')).toEqual(button);
  });

  it('are never grey', () => {
    const pressed = stylesheets.flatMap((css) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]).filter((m) => m[1].includes('aria-pressed'));
    expect(pressed.length).toBeGreaterThan(5);
    expect(pressed.filter((m) => m[2].includes('--bg-active')).map((m) => m[1].trim())).toEqual([]);
  });

  it('stay pink under the mouse, and a chip that is off has the hover colour of a button', () => {
    const rules = stylesheets.flatMap((css) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]);
    const hover = (name: string) => rules.find((m) => m[1].trim().startsWith(`${name}:hover`))!;
    expect(hover('.text-btn')[1]).toContain(':not([aria-pressed="true"])');
    expect(hover('.layer-chip')[2].replace(/\s+/g, ' ')).toBe(hover('.text-btn')[2].replace(/\s+/g, ' '));
  });
});

describe('Styles of a tab', () => {
  const files = readdirSync(resolve(src, 'panel'), { recursive: true }).map(String);
  const read = (extension: string) => files.filter((file) => file.endsWith(extension)).map((file) => [file, readFileSync(resolve(src, 'panel', file), 'utf8')] as const);
  const classLists = read('.html').flatMap(([, html]) => [...html.matchAll(/\sclass="([^"]*)"/g)].map((m) => m[1].split(/\s+/)));
  const rules = (css: string) =>
    [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      selectors: m[1].split(',').map((selector) => selector.trim()),
      props: [...m[2].matchAll(/([\w-]+)\s*:/g)].map((p) => p[1]),
    }));

  for (const [shared, file] of [['pane-toolbar', 'panel/panel-app.css'], ['text-btn', 'sidebar/styles/base.css'], ['list-row', 'sidebar/styles/lists.css'], ['list-head', 'sidebar/styles/lists.css'], ['list-table', 'sidebar/styles/lists.css']]) {
    it(`set nothing that .${shared}, which comes later in the built file, always beats`, () => {
      const winning = rules(readFileSync(resolve(src, file), 'utf8')).filter((rule) => rule.selectors.includes(`.${shared}`)).flatMap((rule) => rule.props);
      const beaten = (prop: string) => winning.some((winner) => prop === winner || prop.startsWith(`${winner}-`) || (winner === 'gap' && prop.endsWith('-gap')));
      const always = (selector: string) => {
        const lists = classLists.filter((list) => list.includes(selector.slice(1)));
        return selector !== `.${shared}` && lists.length > 0 && lists.every((list) => list.includes(shared));
      };
      expect(winning.length).toBeGreaterThan(1);
      const dead = read('.css').filter(([name]) => name !== 'panel-app.css').flatMap(([, css]) =>
        rules(css).flatMap((rule) => rule.selectors.filter(always).flatMap((selector) => rule.props.filter(beaten).map((prop) => `${selector} ${prop}`))));
      expect(dead).toEqual([]);
    });
  }
});
