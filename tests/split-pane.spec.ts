import { describe, it, expect, beforeEach, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, INode, IPlatform, PLATFORM, Registration } from 'aurelia';
import { SplitPane } from '@/sidebar/components/split-pane';
import { defineElement } from './helpers';

function createPane(width = 1000, height = 600) {
  const pane = DI.createContainer().register(Registration.instance(INode, document.createElement('div'))).get(SplitPane) as any;
  pane.storageKey = 'components';
  pane.binding();
  pane.resize(width, height);
  return pane;
}

const key = (k: string, shiftKey = false) => ({ key: k, shiftKey, preventDefault: mock() }) as any;

describe('split-pane view model', () => {
  beforeEach(() => localStorage.clear());

  it('starts at the default ratio side by side', () => {
    const pane = createPane();
    expect(pane.orientation).toBe('vertical');
    expect(pane.startSize).toBe(350);
    expect(pane.valueNow).toBe(35);
    expect(pane.valueMin).toBe(20);
    expect(pane.valueMax).toBe(76);
  });

  it('moves 16px per arrow and 64px with Shift', () => {
    const pane = createPane();
    pane.onKeydown(key('ArrowRight'));
    pane.onKeydown(key('ArrowRight'));
    expect(pane.startSize).toBe(382);
    pane.onKeydown(key('ArrowLeft'));
    expect(pane.startSize).toBe(366);
    pane.onKeydown(key('ArrowRight', true));
    expect(pane.startSize).toBe(430);
    expect(pane.valueNow).toBe(43);
    pane.onKeydown(key('ArrowDown'));
    expect(pane.startSize).toBe(430);
  });

  it('clamps to the minimum sizes with Home and End', () => {
    const pane = createPane();
    pane.onKeydown(key('Home'));
    expect(pane.startSize).toBe(200);
    pane.onKeydown(key('ArrowLeft'));
    expect(pane.startSize).toBe(200);
    pane.onKeydown(key('End'));
    expect(pane.startSize).toBe(760);
    pane.onKeydown(key('ArrowRight', true));
    expect(pane.startSize).toBe(760);
  });

  it('resets with Enter and double-click', () => {
    const pane = createPane();
    pane.onKeydown(key('End'));
    pane.onKeydown(key('Enter'));
    expect(pane.valueNow).toBe(35);
    pane.onKeydown(key('Home'));
    pane.reset();
    expect(pane.valueNow).toBe(35);
  });

  it('stacks below 720px and resizes along the vertical axis', () => {
    const pane = createPane(640, 800);
    expect(pane.orientation).toBe('horizontal');
    expect(pane.valueNow).toBe(40);
    pane.onKeydown(key('ArrowDown'));
    expect(pane.startSize).toBe(336);
    pane.onKeydown(key('ArrowRight'));
    expect(pane.startSize).toBe(336);
  });

  it('persists the ratio per orientation', () => {
    const pane = createPane();
    pane.onKeydown(key('Home'));
    expect(localStorage.getItem('au-devtools.split.components.v')).toBe('0.2');

    pane.resize(640, 800);
    pane.onKeydown(key('End'));
    expect(localStorage.getItem('au-devtools.split.components.h')).toBe('0.7');

    pane.resize(1000, 600);
    expect(pane.valueNow).toBe(20);

    const restored = createPane();
    expect(restored.valueNow).toBe(20);
  });

  it('ignores invalid stored ratios', () => {
    localStorage.setItem('au-devtools.split.components.v', 'wide');
    expect(createPane().valueNow).toBe(35);
  });
});

describe('split-pane (rendered)', () => {
  it('renders the separator with its ARIA attributes and both slots', async () => {
    const element = await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html');
    const { appHost, startPromise, stop } = createFixture(
      '<split-pane storage-key="components" label="Resize component tree"><div au-slot="start">tree</div><div au-slot="end">inspector</div></split-pane>',
      class {},
      [element, Registration.instance(IPlatform, PLATFORM)]
    );
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('split-pane')!).viewModel as any;
    vm.resize(1280, 600);
    await tasksSettled();

    const separator = appHost.querySelector('[role="separator"]')!;
    expect(separator.getAttribute('tabindex')).toBe('0');
    expect(separator.getAttribute('aria-orientation')).toBe('vertical');
    expect(separator.getAttribute('aria-label')).toBe('Resize component tree');
    expect(separator.getAttribute('aria-valuenow')).toBe('35');
    const start = appHost.querySelector(`#${separator.getAttribute('aria-controls')}`)!;
    expect(start.textContent).toBe('tree');
    expect(appHost.textContent).toContain('inspector');

    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await tasksSettled();
    expect(Number(separator.getAttribute('aria-valuenow'))).toBe(36);
    separator.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await tasksSettled();
    expect(separator.getAttribute('aria-valuenow')).toBe('35');
    await stop(true);
  });
});

describe('split-pane fit-start (rendered)', () => {
  beforeEach(() => localStorage.clear());

  async function renderFit(rows: number, width = 400) {
    const element = await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html');
    const { appHost, startPromise, stop, component } = createFixture(
      '<split-pane storage-key="services-start" default-ratio="0.35" min-start="60" fit-start.bind="rows"><div au-slot="start" class="tree"><div repeat.for="i of rows">row</div></div><div au-slot="end">list</div></split-pane>',
      class {
        rows = rows;
      },
      [element, Registration.instance(IPlatform, PLATFORM)]
    );
    await startPromise;
    const tree = appHost.querySelector<HTMLElement>('.tree')!;
    const vm = CustomElement.for(appHost.querySelector('split-pane')!).viewModel as any;
    Object.defineProperty(tree, 'scrollHeight', { get: () => (vm.orientation === 'horizontal' ? tree.children.length * 22 : 800) });
    vm.resize(width, 800);
    return { appHost, vm, component, stop };
  }

  it('sizes the stacked start part to its rows while no ratio is stored', async () => {
    const { appHost, vm, component, stop } = await renderFit(3);
    vm.fitStartChanged();
    await tasksSettled();
    expect(vm.startSize).toBe(66);
    expect(appHost.querySelector<HTMLElement>('.split')!.getAttribute('style')).toContain('--split-start: 66px');
    component.rows = 4;
    await tasksSettled();
    await tasksSettled();
    expect(vm.startSize).toBe(88);
    component.rows = 100;
    await tasksSettled();
    await tasksSettled();
    expect(vm.startSize).toBe(320);
    await stop(true);
  });

  it('fits the rows when a side-by-side pane narrows and stacks', async () => {
    const { vm, stop } = await renderFit(3, 1000);
    await tasksSettled();
    vm.resize(400, 800);
    await tasksSettled();
    expect(vm.startSize).toBe(66);
    await stop(true);
  });

  it('keeps a stored ratio and stops fitting after a drag', async () => {
    localStorage.setItem('au-devtools.split.services-start.h', '0.5');
    const { vm, stop } = await renderFit(3);
    vm.fitStartChanged();
    await tasksSettled();
    expect(vm.startSize).toBe(400);
    await stop(true);

    localStorage.clear();
    const fresh = await renderFit(3);
    fresh.vm.fitStartChanged();
    await tasksSettled();
    expect(fresh.vm.startSize).toBe(66);
    fresh.vm.onKeydown(key('ArrowDown'));
    expect(fresh.vm.startSize).toBe(82);
    await fresh.stop(true);
  });
});
