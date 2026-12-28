import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { DetailHead } from '@/panel/detail-head';
import { defineElement } from './helpers';

const DetailHeadElement = await defineElement('detail-head', DetailHead, 'src/panel/detail-head.html');

const PANEL = join(import.meta.dir, '..', 'src', 'panel');
const read = (file: string) => readFileSync(join(PANEL, file), 'utf8');

/** Every tab with a detail pane and how many it has; Components has the inspector's own header */
const PANES: Record<string, number> = { timeline: 1, problems: 1, i18n: 1, validation: 1, profiler: 1, services: 1, resources: 1, messaging: 2, router: 1, store: 1, plugins: 1 };

describe('One detail head', () => {
  it('starts every detail pane, and none has a bar or a heading of its own', () => {
    for (const [tab, count] of Object.entries(PANES)) {
      const html = read(`tabs/${tab}-tab.html`);
      expect([tab, html.match(/<detail-head\b/g)?.length]).toEqual([tab, count]);
      const pane = html.slice(html.indexOf('<detail-head'));
      expect([tab, /<h[1-3]\b|-detail-(head|toolbar|title|name)\b/.test(html)]).toEqual([tab, false]);
      const end = tab === 'i18n' ? pane.indexOf('</split-pane>') : pane.length;
      expect([tab, pane.slice(0, end).includes('pane-toolbar')]).toEqual([tab, false]);
    }
  });

  it('is a bar in the toolbar colour whose name starts at the 8 px of --space-3', () => {
    expect(read('detail-head.html')).toContain('class="pane-toolbar toolbar-wrap detail-bar');
    expect(read('detail-head.css')).toMatch(/\.pane-toolbar\.detail-bar \{[^}]*padding-left: var\(--space-3\)/);
    expect(read('detail-head.css')).toMatch(/\.detail-name \{[^}]*font-weight: 600/);
  });

  it('keeps actions with a menu at the right end when they wrap, as the menu opens to the left', () => {
    expect(read('detail-head.css')).toMatch(/\.detail-actions:has\(> more-menu\) \{[^}]*justify-content: flex-end;[^}]*margin-inline-start: auto/);
  });

  it('has the name, its state and the actions in the bar, and wraps the name only with a second line', async () => {
    const f = createFixture(
      '<detail-head heading.bind="name" tip.bind="tip" state.bind="state" state-tip.bind="stateTip" meta.bind="meta"><button>Go</button></detail-head>',
      class { name = 'user-card'; tip = ''; state = '2 rendered'; stateTip = ''; meta = ''; },
      [DetailHeadElement, Registration.instance(IPlatform, PLATFORM)],
    );
    await f.startPromise;
    const bar = f.appHost.querySelector('.detail-bar')!;
    const titles = () => [...bar.querySelectorAll('.detail-text > *')].map((el) => [el.textContent, el.getAttribute('title')]);
    expect(titles()).toEqual([['user-card', 'user-card'], ['2 rendered', '2 rendered']]);
    expect(bar.querySelector('.detail-actions button')!.textContent).toBe('Go');
    expect([f.appHost.querySelector('.detail-meta') === null, bar.classList.contains('detail-wraps')]).toEqual([true, false]);
    Object.assign(f.component, { tip: 'user-card in app', state: '', meta: '12:00 · Error' });
    await tasksSettled();
    expect(titles()).toEqual([['user-card', 'user-card in app']]);
    expect(f.appHost.querySelector('.detail-meta')!.textContent).toBe('12:00 · Error');
    expect(bar.classList.contains('detail-wraps')).toBe(true);
    await f.stop(true);
  });
});

describe('The inspector header', () => {
  it('has the measures of the detail head', () => {
    const css = readFileSync(join(PANEL, '..', 'sidebar', 'styles', 'inspector-header.css'), 'utf8');
    const header = css.match(/\.component-header \{[^}]*\}/)![0];
    for (const rule of ['min-height: 26px', 'padding: var(--space-1) var(--space-2) var(--space-1) var(--space-3)', 'background: var(--bg-toolbar)']) expect(header).toContain(rule);
  });
});
