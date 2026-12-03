import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { Page } from '@playwright/test';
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
