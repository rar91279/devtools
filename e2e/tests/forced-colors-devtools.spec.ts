import { test, expect } from '@playwright/test';
import { PANEL_VM, launchWithDevTools, openPanelReady } from '../helpers/devtools-cdp';
import { waitForRow } from '../helpers/row-wait';

// Windows high contrast in real DevTools: icons, the row triangles, the active tab, pressed chips and the selected row keep a system colour of their own; values have no frame, an open editor field has one.

interface Colours {
  system: Record<'Canvas' | 'ButtonText' | 'GrayText' | 'Highlight', string>;
  icon: string;
  tabs: { id: string; outline: string }[];
  chips: { pressed: boolean; outline: string }[];
  row: string;
  triangle: { point: string; edges: string[] };
}

const OUTLINE = `(element) => { const style = getComputedStyle(element); return style.outlineStyle === 'none' ? '' : style.outlineColor; }`;
const ERRORS = `document.querySelector('#panel-timeline .layer-chip.layer-errors')`;

for (const fixture of [{ name: 'Aurelia 2', url: 'http://localhost:4174/' }, { name: 'Aurelia 1', url: 'http://localhost:4175/' }]) {
  test(`forced colours keep icons, the active tab, pressed chips and the selected row apart (${fixture.name})`, async () => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(fixture.url);
      const panel = await openPanelReady(port, app);
      await waitForRow(panel, 'counter');
      await panel.eval(`([...document.querySelectorAll('[role=treeitem][id^="tree-aui-"] .node-name')].find((n) => n.textContent.trim() === 'counter').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem][aria-selected="true"]')`)).toBe(true);
      await panel.eval(`(${PANEL_VM}.activeTab = 'timeline', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ERRORS}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${ERRORS}.getAttribute('aria-pressed') === 'true' && ${ERRORS}.click(), true)`);
      await expect.poll(() => panel.eval<string | null>(`${ERRORS}.getAttribute('aria-pressed')`)).toBe('false');
      await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });

      const colours = await panel.eval<Colours>(`(() => {
        const outline = ${OUTLINE};
        const probe = document.body.appendChild(document.createElement('span'));
        const system = Object.fromEntries(['Canvas', 'ButtonText', 'GrayText', 'Highlight'].map((name) => [name, (probe.style.color = name, getComputedStyle(probe).color)]));
        probe.remove();
        const triangle = getComputedStyle(document.querySelector('#panel-components [role=treeitem] .disclosure'), '::before');
        return {
          system,
          icon: getComputedStyle(document.querySelector('#panel-timeline [data-icon="clear"]'), '::before').backgroundColor,
          tabs: [...document.querySelectorAll('.panel-bar [role=tab]')].map((tab) => ({ id: tab.id, outline: outline(tab) })),
          chips: [...document.querySelectorAll('#panel-timeline .timeline-layers .layer-chip')].map((chip) => ({ pressed: chip.getAttribute('aria-pressed') === 'true', outline: outline(chip) })),
          row: outline(document.querySelector('#panel-components [role=treeitem][aria-selected="true"]')),
          triangle: { point: triangle.borderLeftColor, edges: [triangle.borderTopColor, triangle.borderBottomColor] },
        };
      })()`);

      expect([colours.system.ButtonText, colours.system.GrayText]).toContain(colours.icon);
      expect(colours.icon).not.toBe(colours.system.Canvas);
      expect(colours.tabs.filter((tab) => tab.outline)).toEqual([{ id: 'tab-timeline', outline: colours.system.Highlight }]);
      expect(new Set(colours.chips.map((chip) => chip.pressed)).size).toBe(2);
      for (const chip of colours.chips) expect(chip.outline).toBe(chip.pressed ? colours.system.Highlight : '');
      expect(colours.row).toBe(colours.system.Highlight);
      expect(colours.triangle).toEqual({ point: colours.system.ButtonText, edges: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'] });

      await panel.eval(`(${PANEL_VM}.activeTab = 'components', true)`);
      const border = (selector: string) => panel.eval<string[]>(`[...new Set([...document.querySelectorAll('#panel-components inspector-view ${selector}')].map((el) => getComputedStyle(el).borderTopColor))]`);
      await expect.poll(() => border('.property-value')).toEqual([colours.system.Canvas]);
      await panel.eval(`(document.querySelector('#panel-components inspector-view .property-value.editable').click(), true)`);
      await expect.poll(() => border('.property-editor')).toHaveLength(1);
      expect(await border('.property-editor')).not.toEqual([colours.system.Canvas]);
      panel.close();
    } finally {
      await context.close();
    }
  });
}
