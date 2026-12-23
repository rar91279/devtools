import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage } from '../helpers/panel-bridge';
import type { BrowserContext, Page } from '@playwright/test';
import type { ComponentNode, ComponentTreeSnapshot } from '../../src/shared/types';

async function setup(page: Page) {
  await page.goto('/');
  await waitForAureliaDetection(page);
  await injectHook(page);
}

async function idOf(page: Page, name: string): Promise<string> {
  const tree = (await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2())) as ComponentTreeSnapshot;
  const find = (nodes: ComponentNode[]): ComponentNode | undefined =>
    nodes.reduce<ComponentNode | undefined>((hit, n) => hit ?? (n.name === name ? n : find(n.children)), undefined);
  return find(tree.apps)!.componentId;
}

const hook = (page: Page, method: string, ...args: unknown[]) =>
  page.evaluate(([m, a]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m as string](...(a as unknown[])), [method, args] as const);

async function recordPicks(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__picks = [];
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
    window.addEventListener('message', (e) => {
      if (e.data?.source !== 'aurelia-devtools-hook') return;
      for (const ev of e.data.events) if (ev.kind === 'picked') w.__picks.push(ev.payload.componentId);
    });
  });
}

const overlay = (page: Page) => page.locator('au-devtools-overlay');

test.describe('Component overlay', () => {
  test('outlines a custom element without touching it', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    const counter = page.locator('counter').first();
    const before = await counter.evaluate((el) => ({ cls: el.className, style: el.getAttribute('style'), attrs: el.attributes.length }));

    expect(await hook(page, 'highlight', { componentId: await idOf(page, 'counter') })).toBe(true);

    const box = await overlay(page).boundingBox();
    const host = await counter.evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(box!.width).toBeGreaterThan(0);
    expect(Math.abs(box!.x - host.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.y - host.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.width - host.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.height - host.height)).toBeLessThanOrEqual(1);
    expect(await overlay(page).getAttribute('data-component')).toBe('counter');
    expect(await counter.evaluate((el) => ({ cls: el.className, style: el.getAttribute('style'), attrs: el.attributes.length }))).toEqual(before);
  });

  test('outlines the containerless component and hides on null', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await hook(page, 'highlight', { componentId: await idOf(page, 'plain-note') });
    const box = await overlay(page).boundingBox();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);

    expect(await hook(page, 'highlight', { componentId: null })).toBe(false);
    await expect(overlay(page)).toHaveCSS('display', 'none');
    expect(await overlay(page).boundingBox()).toBeNull();
  });

  test('outlines template controllers as the union of their rendered views', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);

    expect(await hook(page, 'highlight', { componentId: await idOf(page, 'repeat') })).toBe(true);
    await expect(overlay(page)).toHaveAttribute('data-component', 'repeat');
    const cards = await page.locator('user-card').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    const box = (await overlay(page).boundingBox())!;
    expect(cards.length).toBe(2);
    expect(Math.abs(box.y - cards[0].y)).toBeLessThanOrEqual(1);
    expect(box.y + box.height).toBeGreaterThanOrEqual(cards[1].bottom - 1);

    expect(await hook(page, 'highlight', { componentId: await idOf(page, 'if') })).toBe(true);
    await expect(overlay(page)).toHaveAttribute('data-component', 'if');
    const panel = await page.locator('toggled-panel').evaluate((el) => el.getBoundingClientRect().toJSON());
    const ifBox = (await overlay(page).boundingBox())!;
    expect(Math.abs(ifBox.y - panel.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(ifBox.height - panel.height)).toBeLessThanOrEqual(1);
  });

  test('the repeat box ends at its last rendered view', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await hook(page, 'highlight', { componentId: await idOf(page, 'repeat') });
    const last = await page.locator('user-card').last().evaluate((el) => el.getBoundingClientRect().bottom);
    const box = (await overlay(page).boundingBox())!;
    expect(Math.abs(box.y + box.height - last)).toBeLessThanOrEqual(1);
  });

  test('never scrolls the page for an off-screen component', async ({ context }) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 800, height: 120 });
    await setup(page);
    const shadow = await idOf(page, 'shadow-card');
    expect(await page.locator('shadow-card').evaluate((el) => el.getBoundingClientRect().top > window.innerHeight)).toBe(true);

    expect(await hook(page, 'highlight', { componentId: shadow })).toBe(true);
    await expect(overlay(page)).toHaveAttribute('data-component', 'shadow-card');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('picker: a click inside an if view picks the if, not the app around it', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    const button = page.locator('.show-slow-btn');
    await button.scrollIntoViewIfNeeded();
    await hook(page, 'startPicker');
    const at = (await button.boundingBox())!;
    await page.mouse.move(at.x + 3, at.y + 3);
    await page.mouse.click(at.x + 3, at.y + 3);
    const id = await hook(page, 'getPickedComponentId');
    const tree = (await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2())) as ComponentTreeSnapshot;
    const find = (nodes: ComponentNode[]): ComponentNode | undefined => nodes.reduce<ComponentNode | undefined>((hit, n) => hit ?? (n.componentId === id ? n : find(n.children)), undefined);
    expect([find(tree.apps)?.name, find(tree.apps)?.kind]).toEqual(['if', 'template-controller']);
  });

  test('picker: Escape cancels, click picks counter without running its handler', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await recordPicks(page);
    const value = page.locator('counter').first().locator('.counter-value');
    const start = await value.textContent();

    await hook(page, 'startPicker');
    await page.keyboard.press('Escape');
    expect(await hook(page, 'getPickedComponentId')).toBeNull();
    expect(await overlay(page).boundingBox()).toBeNull();

    await hook(page, 'startPicker');
    const button = page.locator('counter').first().locator('button.increment');
    const at = (await button.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);

    const counterId = await idOf(page, 'counter');
    await expect.poll(() => page.evaluate(() => (window as any).__picks)).toEqual([counterId]);
    expect(await hook(page, 'getPickedComponentId')).toBe(counterId);
    await expect(value).toHaveText(start!);
    expect(await overlay(page).boundingBox()).toBeNull();
  });

  test('picker: a click-outside listener on document never hears the pick and focus stays put', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await recordPicks(page);
    await page.evaluate(() => {
      const w = window as any;
      w.__presses = [];
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) document.addEventListener(type, () => w.__presses.push(type));
    });
    const counter = page.locator('counter').first();
    await counter.scrollIntoViewIfNeeded();
    await counter.locator('button.increment').focus();
    await hook(page, 'startPicker');
    const at = (await counter.locator('.counter-value').boundingBox())!;
    await page.mouse.move(at.x + 2, at.y + 2);
    await page.mouse.click(at.x + 2, at.y + 2);

    await expect.poll(() => page.evaluate(() => (window as any).__picks)).toEqual([await idOf(page, 'counter')]);
    expect(await page.evaluate(() => (window as any).__presses)).toEqual([]);
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('increment');
  });

  test('stopPicker hides everything and the page gets clicks again', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await hook(page, 'startPicker');
    await hook(page, 'stopPicker');
    expect(await overlay(page).boundingBox()).toBeNull();
    const value = page.locator('counter').first().locator('.counter-value');
    const start = Number(await value.textContent());
    await page.locator('counter').first().locator('button.increment').click();
    await expect(value).toHaveText(String(start + 1));
  });

  test('stays out of focus and assistive technology', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    await page.locator('counter').first().locator('button.increment').focus();
    await hook(page, 'highlight', { componentId: await idOf(page, 'counter') });
    await expect(overlay(page)).toHaveAttribute('aria-hidden', 'true');
    expect(await overlay(page).getAttribute('tabindex')).toBeNull();
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('increment');
  });

  test('outlines a custom element inside a shadow root at its own rect', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    expect(await hook(page, 'highlight', { componentId: await idOf(page, 'shadow-child') })).toBe(true);
    const host = await page.evaluate(() => document.querySelector('shadow-card')!.shadowRoot!.querySelector('shadow-child')!.getBoundingClientRect().toJSON());
    const box = (await overlay(page).boundingBox())!;
    expect(host.width).toBeGreaterThan(0);
    expect(Math.abs(box.x - host.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - host.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.height - host.height)).toBeLessThanOrEqual(1);
  });

  test.describe('over a modal @aurelia/dialog', () => {
    const closeButton = (page: Page) => page.locator('dialog .close-dialog');
    const placement = (page: Page) =>
      page.evaluate(() => {
        const hosts = document.querySelectorAll('au-devtools-overlay');
        return { count: hosts.length, parent: hosts[0]?.parentElement?.localName, popover: hosts[0]?.matches(':popover-open'), modals: document.querySelectorAll('dialog:modal').length };
      });

    async function openForms(context: BrowserContext, dialog = true) {
      const page = await context.newPage();
      await page.goto('/forms?plugins');
      await waitForAureliaDetection(page);
      await injectHook(page);
      await recordPicks(page);
      if (dialog) await openDialog(page);
      return page;
    }

    async function openDialog(page: Page) {
      await clickInPage(page, '.open-dialog');
      await expect(closeButton(page)).toBeVisible();
    }

    async function pickCloseButton(page: Page): Promise<string> {
      const at = (await closeButton(page).boundingBox())!;
      await page.mouse.move(at.x + 5, at.y + 5);
      await expect(overlay(page)).toHaveAttribute('data-component', 'fixture-dialog');
      expect(await placement(page)).toEqual({ count: 1, parent: 'dialog', popover: true, modals: 1 });
      await page.mouse.click(at.x + 5, at.y + 5);
      const picks = () => page.evaluate(() => (window as any).__picks as string[]);
      await expect.poll(async () => (await picks()).length).toBe(1);
      expect(await placement(page)).toEqual({ count: 1, parent: 'html', popover: true, modals: 1 });
      return (await picks())[0];
    }

    test('picks the dialog component without closing the dialog, and paints its box above it', async ({ context }) => {
      const page = await openForms(context);
      await hook(page, 'startPicker');
      const id = await pickCloseButton(page);

      await page.mouse.move(1, 1);
      const dialog = (await page.locator('dialog .fixture-dialog').boundingBox())!;
      const shot = () => page.screenshot({ clip: dialog });
      const plain = await shot();
      expect(await hook(page, 'highlight', { componentId: id })).toBe(true);
      expect((await shot()).equals(plain)).toBe(false);
      await hook(page, 'highlight', { componentId: null });
      await expect.poll(async () => (await shot()).equals(plain)).toBe(true);
    });

    test('picks in a dialog that opened after the picker started', async ({ context }) => {
      const page = await openForms(context, false);
      await hook(page, 'startPicker');
      await page.mouse.move(2, 2);
      await openDialog(page);
      await pickCloseButton(page);
    });

    test('Escape cancels the picker and the dialog stays open', async ({ context }) => {
      const page = await openForms(context);
      await hook(page, 'startPicker');
      await page.keyboard.press('Escape');
      expect(await hook(page, 'getPickedComponentId')).toBeNull();
      expect(await placement(page)).toEqual({ count: 1, parent: 'html', popover: true, modals: 1 });
      const at = (await closeButton(page).boundingBox())!;
      await page.mouse.click(at.x + 5, at.y + 5);
      await expect(closeButton(page)).toHaveCount(0);
    });
  });

  test('resolves hosts for Reveal, including the containerless first element, and null for unknown ids', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    const note = await idOf(page, 'plain-note');
    expect(await page.evaluate((i) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentHost(i)?.className, note)).toBe('plain-note');
    expect(await hook(page, 'getComponentHost', 'aui-99999')).toBeNull();
    expect(await hook(page, 'highlight', { componentId: 'aui-99999' })).toBe(false);
  });

  test('exposes the component class for Open in Sources', async ({ context }) => {
    const page = await context.newPage();
    await setup(page);
    const id = await idOf(page, 'counter');
    expect(await page.evaluate((i) => typeof (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentType(i), id)).toBe('function');
  });
});
