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
    expect(localStorage.getItem('au-devtools.split.components.h')).toBe('0.88');

    pane.resize(1000, 600);
    expect(pane.valueNow).toBe(20);

    const restored = createPane();
    expect(restored.valueNow).toBe(20);
  });

  it('Stacked start size: starts stacked at the given px until resized, and Enter restores it', () => {
    const pane = DI.createContainer().register(Registration.instance(INode, document.createElement('div'))).get(SplitPane) as any;
    pane.storageKey = 'components';
    pane.stackedStart = '60';
    pane.binding();
    pane.resize(640, 600);
    expect(pane.splitStyle).toBe('--split-start: 60px');
    expect(pane.valueNow).toBe(10);
    pane.onKeydown(key('ArrowDown'));
    expect(pane.startSize).toBe(76);
    expect(localStorage.getItem('au-devtools.split.components.h')).toBe(String(76 / 600));
    pane.onKeydown(key('Enter'));
    expect(pane.startSize).toBe(60);
    pane.onKeydown(key('ArrowUp'));
    expect(pane.startSize).toBe(60);
    pane.resize(1000, 600);
    expect(pane.valueNow).toBe(35);
  });

  it('caps the stacked start size, follows its changes and lets a stored size win', () => {
    const pane = DI.createContainer().register(Registration.instance(INode, document.createElement('div'))).get(SplitPane) as any;
    pane.storageKey = 'services-start';
    pane.minStart = 60;
    pane.stackedMaxRatio = '0.35';
    pane.binding();
    pane.resize(400, 600);
    expect(pane.startSize).toBe(240);
    pane.stackedStart = 44;
    expect(pane.startSize).toBe(44);
    pane.stackedStart = 900;
    expect(pane.startSize).toBe(210);
    pane.onKeydown(key('ArrowDown'));
    pane.stackedStart = 44;
    expect(pane.startSize).toBe(226);
    pane.onKeydown(key('Enter'));
    expect(pane.startSize).toBe(44);
  });

  it('Key step on a stale size: measures the host once, so the first ArrowDown moves 16px', () => {
    const host = document.createElement('div');
    host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 603 }) as DOMRect;
    const pane = DI.createContainer().register(Registration.instance(INode, host)).get(SplitPane) as any;
    pane.storageKey = 'profiler';
    pane.minStart = 160;
    pane.stackedStart = '60';
    pane.binding();
    pane.resize(360, 559);
    pane.onKeydown(key('ArrowDown'));
    pane.resize(360, 603);
    expect(pane.startSize).toBe(76);
    expect(pane.valueNow).toBe(13);
    pane.onKeydown(key('ArrowDown'));
    expect(pane.startSize).toBe(92);
  });

  it('Stacked start before measure: uses the stacked start, not the minimum, until the first resize', () => {
    const pane = DI.createContainer().register(Registration.instance(INode, document.createElement('div'))).get(SplitPane) as any;
    pane.storageKey = 'profiler';
    pane.minStart = 160;
    pane.stackedStart = '60';
    pane.binding();
    expect(pane.splitStyle).toBe('--split-start: 60px');
  });

  const lowPane = (minStart: number | string, minEnd: number | string = 240, height = 246) => {
    const pane = createPane(299, height);
    pane.minStart = minStart;
    pane.minEnd = minEnd;
    return pane;
  };

  it('Low and narrow: a stacked pane asks for at most 96px of height', () => {
    const pane = lowPane('220');
    expect(pane.startSize).toBe(98);
    expect([pane.valueMin, pane.valueNow, pane.valueMax]).toEqual([39, 40, 61]);
    pane.onKeydown(key('End'));
    expect(pane.startSize).toBe(150);
    pane.onKeydown(key('ArrowDown'));
    expect(pane.startSize).toBe(150);
  });

  it('Home when stacked: gives 96px, and side by side still the least width', () => {
    const pane = lowPane('220');
    pane.onKeydown(key('Home'));
    expect(pane.startSize).toBe(96);
    pane.resize(1000, 246);
    pane.onKeydown(key('Home'));
    expect(pane.startSize).toBe(220);
    pane.onKeydown(key('End'));
    expect(pane.startSize).toBe(760);
  });

  it('Small panes: least sizes below 96px stay when stacked', () => {
    const pane = lowPane('60', '80', 300);
    pane.onKeydown(key('Home'));
    expect(pane.startSize).toBe(60);
    pane.onKeydown(key('End'));
    expect(pane.startSize).toBe(220);
  });

  it('Room for nested panes: starts at the asked height when 40 % is less, and keeps what the user stored', () => {
    const pane = lowPane('240');
    pane.stackedLeast = '240';
    expect(pane.startSize).toBe(150);
    pane.resize(299, 346);
    expect(pane.startSize).toBe(240);
    pane.resize(299, 800);
    expect(pane.startSize).toBe(320);
    pane.resize(299, 346);
    pane.onKeydown(key('Home'));
    expect(pane.startSize).toBe(96);
    pane.onKeydown(key('Enter'));
    expect(pane.startSize).toBe(240);
    pane.resize(1000, 346);
    expect(pane.startSize).toBe(350);
  });

  it('keeps a stored stacked size that does not fit and uses it again when it does', () => {
    localStorage.setItem('au-devtools.split.components.h', '0.8');
    const pane = lowPane('220');
    expect(pane.startSize).toBe(150);
    expect(localStorage.getItem('au-devtools.split.components.h')).toBe('0.8');
    pane.resize(299, 600);
    expect(pane.startSize).toBe(480);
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
