import { afterEach, describe, it, expect } from 'bun:test';
import './setup';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const read = (file: string) => readFileSync(resolve(src, file), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const FORCED = /@media \(forced-colors: active\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
const panelStyles = [...read('sidebar/sidebar-app.css').matchAll(/@import '\.\/(styles\/[^']+)';/g)].map((m) => read(`sidebar/${m[1]}`)).join('\n') + read('panel/panel-app.css').replace(/@import[^;]*;/g, '');

/** happy-dom knows no system colours; forced: with the rules of forced colours on */
function render(html: string, { css = '', forced = false } = {}) {
  const text = (panelStyles + css).replace(FORCED, forced ? '$1' : '').replace(/CanvasText/g, 'black').replace(/Canvas/g, 'white').replace(/Highlight/g, 'blue');
  document.body.innerHTML = `<style>:root { --space-1: 2px; --space-2: 4px; --space-3: 8px; --space-5: 16px; --accent: magenta; } ${text}</style>${html}`;
  return (selector: string, prop: string) => getComputedStyle(document.querySelector(selector)!).getPropertyValue(prop);
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Values in forced colours', () => {
  const ROW = '<div class="property-row"><span class="property-value editable">3</span><input class="property-editor"></div>';

  it('have a border in the colour of the ground, and the open field keeps the accent', () => {
    expect(render(ROW)('.property-value', 'border-top-color')).toBe('transparent');
    const look = render(ROW, { forced: true });
    expect(look('.property-value', 'border-top-color')).toBe('white');
    expect(look('.property-editor', 'border-top-color')).toBe('magenta');
  });

  it('keep the legend of the Profiler readable: reading is an outline, waiting is hatched', () => {
    const css = read('panel/tabs/profiler-waterfall.css');
    const look = render('<i class="wf-swatch wf-swatch-read"></i><i class="wf-swatch wf-swatch-wait"></i>', { css, forced: true });
    expect([look('.wf-swatch-read', 'opacity'), look('.wf-swatch-read', 'background-color')]).toEqual(['1', 'white']);
    expect(look('.wf-swatch-wait', 'border-top-color')).toBe('black');
    expect(css.indexOf('.wf-band {')).toBeLessThan(css.indexOf('forced-colors'));
  });
});

describe('Settings', () => {
  it('gives the checkboxes under "Hide" the distance of the others', () => {
    const look = render('<div class="settings-page"><fieldset class="setting-group"><div class="setting-hide-list"></div></fieldset></div>');
    expect(look('.setting-hide-list', 'display')).toBe('grid');
    expect(/\.setting-hide-list \{[^}]*gap: inherit;/.test(panelStyles)).toBe(true);
  });

  it('indents the hint of a checkbox, also below a field, and never the hint of a field', () => {
    const look = render(`<fieldset class="setting-group">
      <label class="setting setting-field"></label><p class="setting-hint" id="a"></p><p class="setting-hint" id="b"></p>
      <label class="setting"></label><p class="setting-hint" id="c"></p>
      <label class="setting setting-field"></label><p class="setting-hint" id="d"></p></fieldset>`);
    expect(['#a', '#b', '#c', '#d'].map((id) => look(id, 'padding-left').replace(/^0$/, '0px') === '0px')).toEqual([true, true, false, true]);
  });
});

describe('Shared looks', () => {
  it('lays the line of a sub-tab on the divider of a bar that can wrap', () => {
    const look = render('<div class="pane-toolbar toolbar-wrap"><tab-bar></tab-bar></div><div class="pane-toolbar" id="plain"><tab-bar id="b"></tab-bar></div>');
    expect(look('.toolbar-wrap > tab-bar', 'margin-block')).toBe('calc(-1 * 2px)');
    expect(look('#b', 'margin-block')).toBe('');
  });

  it('gives every list the font of its surroundings from one rule', () => {
    expect(/input,\nselect \{\s*font: inherit;\s*\}/.test(read('sidebar/styles/base.css'))).toBe(true);
    const own = readdirSync(src, { recursive: true }).map(String).filter((file) => file.endsWith('.css') && !file.endsWith('base.css'))
      .flatMap((file) => [...read(file).matchAll(/[^{}]*\bselect\b[^{}]*\{[^}]*font: inherit[^}]*\}/g)].map((m) => m[0].trim()));
    expect(own).toEqual([]);
  });

  it('gives "Where objects are created" the distance and indent of every section', () => {
    expect(/\.memory-creations(?: > \.section-body)? \{/.test(read('panel/tabs/memory-tab.css'))).toBe(false);
  });
});
