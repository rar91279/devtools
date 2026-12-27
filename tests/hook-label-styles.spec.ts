import { afterEach, describe, it, expect } from 'bun:test';
import './setup';
import { PICKER_CSS } from '@/hook/overlay';
import { UPDATES_CSS } from '@/hook/updates';

const FORCED = /@media \(forced-colors: ?active\) ?\{((?:[^{}]*\{[^{}]*\})*)\s*\}/;

// happy-dom knows no system colours
const named = (css: string) => css.replace(/CanvasText/g, 'black').replace(/Canvas/g, 'white').replace(/Highlight/g, 'blue');

/** What a part of the label looks like; forced: with the rules of forced colours on */
function looks(css: string, className: string, props: string[], forced = false) {
  document.body.innerHTML = `<style>${named(css.replace(FORCED, forced ? '$1' : ''))}</style><div class="box hot hotter"></div><div class="box"></div><div class="label"><span class="name"></span><span class="tag"></span></div><div class="catcher"></div>`;
  const style = getComputedStyle(document.querySelector(`[class="${className}"]`)!);
  return props.map((prop) => style.getPropertyValue(prop).replace(/\s+/g, ''));
}

const TEXT = ['background-color', 'color', 'font-size', 'line-height', 'white-space', 'overflow', 'text-overflow'];
const DARK = ['#202124', '#e8eaed', '11px', '16px', 'nowrap', 'hidden', 'ellipsis'];
const LABEL = ['position', 'box-sizing', 'max-width', 'padding-top', 'padding-left', 'border-top-left-radius'];
const BOX = ['position', 'box-sizing', 'border-top-width', 'border-top-style', 'border-top-color'];

describe('the labels on the page', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('look the same in the picker and in the updates, each with its own place', () => {
    for (const css of [PICKER_CSS, UPDATES_CSS]) {
      expect(looks(css, 'label', TEXT)).toEqual(DARK);
      expect(looks(css, 'name', ['color'])).toEqual(['#f09ac9']);
    }
    expect(looks(PICKER_CSS, 'label', LABEL)).toEqual(['fixed', 'border-box', `${window.innerWidth}px`, '2px', '6px', '2px']);
    expect(looks(UPDATES_CSS, 'label', LABEL)).toEqual(['absolute', '', '100%', '0px', '4px', '']);
    expect(looks(PICKER_CSS, 'tag', ['color'])).toEqual(['#9aa0a6']);
  });

  it('keep the outline of each', () => {
    expect(looks(PICKER_CSS, 'box', [...BOX, 'background-color'])).toEqual(['absolute', 'border-box', '1px', 'solid', '#b6307f', 'rgba(182,48,127,0.15)']);
    expect(PICKER_CSS).toMatch(/inset: ?-4px/);
    expect(looks(UPDATES_CSS, 'box', BOX)).toEqual(['absolute', 'border-box', '2px', 'solid', '#b6307f']);
    expect(looks(UPDATES_CSS, 'box hot hotter', [...BOX, 'background-color'])).toEqual(['absolute', 'border-box', '4px', 'solid', '#b6307f', '#b6307f1f']);
    expect(UPDATES_CSS).toMatch(/animation: ?au-fade 600ms linear forwards/);
    expect(UPDATES_CSS).toMatch(/prefers-reduced-motion: ?reduce\) ?\{ ?\.box ?\{ ?animation: ?none/);
    expect(looks(PICKER_CSS, 'catcher', ['position', 'pointer-events', 'cursor'])).toEqual(['fixed', 'auto', 'crosshair']);
  });

  it('take the system colours in forced colours, over the own rules of each', () => {
    for (const css of [PICKER_CSS, UPDATES_CSS]) {
      expect(css).toMatch(FORCED);
      expect(looks(css, 'label', ['background-color', 'color'], true)).toEqual(['white', 'black']);
      expect(looks(css, 'name', ['background-color', 'color'], true)).toEqual(['white', 'black']);
      expect(looks(css, 'box', ['border-top-color'], true)).toEqual(['blue']);
    }
    expect(looks(PICKER_CSS, 'tag', ['background-color', 'color'], true)).toEqual(['white', 'black']);
    expect(looks(UPDATES_CSS, 'box hot hotter', ['background-color'], true)).not.toEqual(['#b6307f1f']);
    expect(looks(PICKER_CSS, 'box', ['background-color'], true)).not.toEqual(['rgba(182,48,127,0.15)']);
  });
});
