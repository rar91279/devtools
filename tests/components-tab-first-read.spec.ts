import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab } from '@/panel/tabs/components-tab';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';

const counterTree = {
  version: 2 as const,
  generatedAt: 0,
  apps: [{ componentId: 'aui-1', name: 'app', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [
    { componentId: 'aui-2', name: 'counter', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] },
  ] }],
};
const noApp = { version: 2 as const, generatedAt: 0, apps: [] };
const flush = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

describe('ComponentsTab first tree read on open', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;

  const open = async () => {
    tab.activate({
      selectedComponentKey: null,
      refreshConsoleSlots: mock(),
      onTreeChanged: mock(() => mock()),
      onUpdateCounts: mock(() => mock()),
      onPageNavigated: mock(() => mock()),
      onErrors: mock(() => mock()),
      onTimelineRows: mock(() => mock()),
      onActivations: mock(() => mock()),
    } as any);
    tab.attaching();
    await flush();
  };
  const wait = async (ms: number) => {
    jest.advanceTimersByTime(ms);
    await flush();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = {
      getComponentTreeV2: mock(),
      getItemTexts: mock().mockResolvedValue({}),
      getUpdateCounts: mock().mockResolvedValue({}),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
    };
    announcer = new Announcer();
    announcer.announce = mock();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('reads again when the hook does not answer the first read', async () => {
    debugHost.getComponentTreeV2.mockResolvedValueOnce(null).mockResolvedValue(counterTree);
    await open();
    expect(tab.error).toBeNull();
    await wait(NAVIGATION_RETRY_MS);
    expect(tab.snapshot?.apps[0].children[0].name).toBe('counter');
    expect(tab.error).toBeNull();
  });

  it('stops after 21 reads on a page without Aurelia', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(noApp);
    await open();
    for (let i = 0; i < 25; i++) await wait(NAVIGATION_RETRY_MS);
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(21);
    expect(tab.snapshot?.apps.length).toBe(0);
    expect(tab.error).toBeNull();
  });

  it('shows the error instead of looking once the hook never answers', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(null);
    await open();
    await wait(NAVIGATION_RETRY_MS);
    expect(tab.looking).toBe(true);
    expect(tab.error).toBeNull();
    for (let i = 0; i < 25; i++) await wait(NAVIGATION_RETRY_MS);
    expect(tab.error).toBe('The page did not answer. Reload the page.');
    expect(tab.looking).toBe(false);
  });

  it('schedules no further read when the first read answers', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(counterTree);
    await open();
    await wait(NAVIGATION_RETRY_MS * 5);
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(1);
  });
});
