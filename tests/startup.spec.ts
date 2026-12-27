import { describe, it, expect, mock, jest, beforeEach, afterEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { readFileSync } from 'node:fs';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import type { ComponentNode, ProfileSnapshotV3, WaterfallKind, WaterfallSpan } from '@/shared/types';
import { startupOf, type Startup } from '@/shared/startup';
import { MEASURE_LIMIT_MS, MEASURE_POLL_MS, SETTLED_MS, StartupMeasure } from '@/panel/startup-measure';
import { StartupLine } from '@/panel/startup-line';
import { InspectorView } from '@/sidebar/components/inspector-view';
import { PropertyList } from '@/sidebar/components/property-list';
import { StateNotice } from '@/sidebar/components/state-notice';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { defineElement, stubDebugHost } from './helpers';

const LineElement = await defineElement('startup-line', StartupLine, 'src/panel/startup-line.html');

const CARD = { componentId: 'aui-2', name: 'user-card' };
const span = (id: number, kind: WaterfallKind, label: string, start: number, end: number, parent: number | null = null, extra: Partial<WaterfallSpan> = CARD): WaterfallSpan => ({ id, parent, kind, label, start, end, ...extra });
const profileOf = (...activities: WaterfallSpan[][]): ProfileSnapshotV3 => ({ version: 3, timeOrigin: 5, startedAt: 0, stoppedAt: 9000, truncated: false, otherRequests: [], activities: activities.map((spans, index) => ({ index, start: spans[0].start, end: 9000, trigger: { kind: 'updates', text: 'Updates' }, spans })) });

const SLOW = profileOf([
  span(1, 'hook', 'hydrating', 100, 101),
  span(2, 'compile', 'user-card template compiled', 101, 104, null, { name: 'user-card' }),
  span(3, 'render', 'user-card rendered', 104, 110),
  span(4, 'hook', 'hydrating', 105, 107, 3, { componentId: 'aui-3', name: 'child' }),
  span(5, 'hook', 'constructor', 90, 99),
  span(6, 'activate', 'activate', 112, 420),
  span(7, 'hook', 'attaching', 113, 415, 6, { ...CARD, waiting: 300 }),
  span(8, 'request', 'GET /users.json', 114, 410, 7, { request: { method: 'GET', url: '/users.json', via: 'fetch', endsAt: 'response-end', by: { spanId: 7, how: 'in' } } }),
  span(9, 'activate', 'activate', 114, 120, 6, { componentId: 'aui-3', name: 'child' }),
  span(10, 'activate', 'activate', 118, 130, 6, { componentId: 'aui-4', name: 'child' }),
  span(11, 'activate', 'activate', 119, 125, 10, { componentId: 'aui-5', name: 'grandchild' }),
  span(12, 'hook', 'detaching', 800, 801),
]);

describe('startup of a component from a profile', () => {
  it('lists the steps the component has in the order they ran, with the work, the wait and what it waited for', () => {
    const startup = startupOf(SLOW, 'aui-2', false)!;
    expect(startup.steps.map((step) => step.name)).toEqual(['constructor', 'hydrating', 'compile', 'render', 'attaching']);
    expect(startup.steps[4]).toMatchObject({ start: 113, end: 415, own: 2, waiting: 300, isAsync: true, waits: [{ label: 'GET /users.json', time: 295 }] });
    expect(startup.steps[3]).toMatchObject({ own: 4, waiting: 0, isAsync: false });
    expect([startup.start, startup.end]).toEqual([90, 420]);
  });

  it('adds up the direct children once where they overlap', () => {
    expect(startupOf(SLOW, 'aui-2', false)!.children).toEqual({ count: 2, start: 114, end: 130, time: 16 });
    expect(startupOf(SLOW, 'aui-5', false)!.children).toBeNull();
  });

  it('lists only what exists and is null without an activation', () => {
    const profile = profileOf([span(1, 'activate', 'activate', 0, 5), span(2, 'hook', 'bound', 1, 2, 1)]);
    expect(startupOf(profile, 'aui-2', false)!.steps.map((step) => step.name)).toEqual(['bound']);
    expect(startupOf(profile, 'aui-9', false)).toBeNull();
  });

  it('takes the first start when the component started twice, and steps of another activity', () => {
    const profile = profileOf(
      [span(1, 'router-hook', 'canLoad', 10, 300, null, { ...CARD, waiting: 280 })],
      [span(2, 'activate', 'activate', 500, 510), span(3, 'hook', 'bound', 501, 502, 2)],
      [span(4, 'activate', 'activate', 900, 990), span(5, 'hook', 'bound', 901, 950, 4)]
    );
    const startup = startupOf(profile, 'aui-2', false)!;
    expect(startup.steps.map((step) => [step.name, step.start])).toEqual([['canLoad', 10], ['bound', 501]]);
    expect([startup.start, startup.end]).toEqual([10, 510]);
  });

  it('gives a compile to the instance that needed it, and none on Aurelia 1, where the module compiles it', () => {
    const second = { componentId: 'aui-7', name: 'user-card' };
    const spans = [span(1, 'compile', 'user-card template compiled', 0, 2, null, { name: 'user-card' }), span(2, 'render', 'user-card rendered', 2, 3), span(3, 'render', 'user-card rendered', 4, 5, null, second), span(4, 'activate', 'activate', 6, 7), span(5, 'activate', 'activate', 7, 8, null, second)];
    const names = (id: string, v1: boolean) => startupOf(profileOf(spans), id, v1)!.steps.map((step) => step.key);
    expect(names('aui-2', false)).toEqual(['compile', 'render']);
    expect(names('aui-7', false)).toEqual(['render']);
    expect(names('aui-2', true)).toEqual(['render']);
  });

  it('keeps the Aurelia 1 steps in their order', () => {
    const spans = [span(1, 'router-hook', 'canActivate', 0, 1), span(2, 'router-hook', 'activate', 1, 60, null, { ...CARD, waiting: 58 }), span(3, 'hook', 'created', 61, 62), span(4, 'activate', 'activate', 63, 70), span(5, 'hook', 'bind', 63, 64, 4), span(6, 'hook', 'attached', 69, 70, 4)];
    expect(startupOf(profileOf(spans), 'aui-2', true)!.steps.map((step) => step.name)).toEqual(['canActivate', 'activate', 'created', 'bind', 'attached']);
  });
});

const node = (componentId: string, name: string, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });

describe('measuring a startup', () => {
  let tree: ComponentNode[];
  let recording: boolean;
  let host: ReturnType<typeof makeHost>;
  let measure: StartupMeasure;
  const PATH = [{ name: 'app', nth: 0 }, { name: 'user-card', nth: 0 }];

  function makeHost() {
    return {
      debugHost: {
        reloads: 0,
        reloadAndRecord: mock(async function (this: { reloads: number }) {
          this.reloads++;
          return true;
        }),
        getProfilingStatus: mock(async () => ({ recording, activities: 1, spans: 1, truncated: false as const })),
        stopProfiling: mock(async () => SLOW),
        getComponentTreeV2: mock(async () => ({ version: 2 as const, apps: tree, generatedAt: 9000 })),
        getPageUrl: mock(async () => 'http://app.test/'),
      },
      announcer: { announce: mock() },
      version: () => 2,
      select: mock(async (_id: string | null) => {}),
      hidden: () => false,
    };
  }
  const polls = async (count: number) => {
    for (let i = 0; i < count; i++) {
      jest.advanceTimersByTime(MEASURE_POLL_MS);
      for (let n = 0; n < 12; n++) await Promise.resolve();
    }
  };
  const treeReads = () => host.debugHost.getComponentTreeV2.mock.calls.length;
  const begin = async () => {
    await measure.start(PATH);
    recording = true;
    measure.onPageNavigated();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card')])];
    recording = false;
    host = makeHost();
    measure = new StartupMeasure(host as never);
  });
  afterEach(() => jest.useRealTimers());

  it('reloads once, stops by itself when the component is attached and selects it', async () => {
    await begin();
    expect(measure.progressText).toBe('Measuring the startup of user-card…');
    await polls(4);
    expect(host.debugHost.reloadAndRecord.mock.calls).toEqual([[{ profile: true }]] as never);
    expect(host.debugHost.stopProfiling).toHaveBeenCalledTimes(1);
    expect(host.select).toHaveBeenCalledWith('aui-2', expect.any(Function));
    expect(measure.running).toBeNull();
    expect(measure.measured).toMatchObject({ id: 'aui-2', name: 'user-card', notes: [], saved: { page: { url: 'http://app.test/', aureliaVersion: 2 } } });
    expect(host.announcer.announce).toHaveBeenLastCalledWith('Startup of user-card: 330 ms.');
  });

  it('keeps recording while the component is still activating, for 30 s', async () => {
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card', [], { pendingSince: 1 })], { pending: true })];
    await begin();
    await polls(10);
    expect(host.debugHost.stopProfiling).not.toHaveBeenCalled();
    expect(measure.waiting).toBe(false);
    await polls(MEASURE_LIMIT_MS / MEASURE_POLL_MS - 10);
    expect(measure.measured!.notes).toEqual(['Stopped after 30 s; user-card had not finished starting.']);
  });

  it('waits for the user without a limit when the page does not show the component, and reads the tree only after a change', async () => {
    tree = [node('aui-1', 'app')];
    await begin();
    await polls(SETTLED_MS / MEASURE_POLL_MS + 1);
    expect(measure.progressText).toBe('Waiting for user-card to start. Open the view that shows it.');
    const reads = host.debugHost.getComponentTreeV2.mock.calls.length;
    await polls(100);
    expect(host.debugHost.getComponentTreeV2).toHaveBeenCalledTimes(reads);
    expect(measure.waiting).toBe(true);
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card')])];
    measure.onTreeChanged();
    await polls(2);
    expect(measure.measured!.id).toBe('aui-2');
    expect(host.debugHost.reloadAndRecord).toHaveBeenCalledTimes(1);
  });

  it('reads the tree of a quiet page once and gives up looking at the same moment', async () => {
    tree = [node('aui-1', 'app')];
    await begin();
    await polls(SETTLED_MS / MEASURE_POLL_MS);
    expect([treeReads(), measure.waiting]).toEqual([1, true]);
    await polls(2);
    expect(treeReads()).toBe(1);
  });

  it('ends when only the end of the activation is pushed', async () => {
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card', [], { pendingSince: 1 })])];
    await begin();
    await polls(5);
    expect(treeReads()).toBe(1);
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card')])];
    measure.onTreeChanged();
    await polls(2);
    expect(measure.measured!.id).toBe('aui-2');
  });

  it('asks again before it takes a component for attached, since a long activation is reported late', async () => {
    await begin();
    await polls(1);
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card', [], { pendingSince: 8400 })])];
    await polls(1);
    expect(measure.running).toBe('user-card');
    expect(host.debugHost.stopProfiling).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<ComponentNode>, boolean]>([
    ['whose start the page did not see', { pending: true }, false],
    ['the page has not reported yet', { pendingSince: 8400 }, false],
    ['while the panel is hidden', { pendingSince: 1 }, true],
  ])('keeps reading for an activation %s, as no push tells its end', async (_, extra, hidden) => {
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card', [], extra)])];
    host.hidden = () => hidden;
    await begin();
    await polls(3);
    expect(treeReads()).toBe(3);
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card')])];
    await polls(2);
    expect(measure.measured!.id).toBe('aui-2');
  });

  it('keeps the progress line after Stop until the page has answered', async () => {
    tree = [node('aui-1', 'app', [node('aui-2', 'user-card', [], { pendingSince: 1 })])];
    await begin();
    await polls(2);
    let answer!: (profile: ProfileSnapshotV3) => void;
    host.debugHost.stopProfiling.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const stopped = measure.stop();
    void measure.stop();
    await polls(2);
    expect([measure.running, measure.stopping, measure.measured, measure.error]).toEqual(['user-card', true, null, null]);
    answer(SLOW);
    await stopped;
    expect([measure.running, measure.stopping]).toEqual([null, false]);
    expect(measure.measured!.notes).toEqual(['Stopped before user-card had finished starting.']);
    expect(host.debugHost.stopProfiling).toHaveBeenCalledTimes(1);
  });

  it('drops the answer when the page is left or another row is picked after Stop', async () => {
    for (const leave of [() => measure.onPageNavigated(), () => measure.cancel()]) {
      await begin();
      await polls(1);
      const stopped = measure.stop();
      leave();
      await stopped;
      expect([measure.running, measure.stopping, measure.measured]).toEqual([null, false, null]);
    }
    expect(host.select).not.toHaveBeenCalled();
    expect(host.debugHost.stopProfiling).toHaveBeenCalledTimes(2);
  });

  it('says that it is a guess when only the name matches', async () => {
    tree = [node('aui-1', 'app', [node('aui-8', 'list', [node('aui-2', 'user-card'), node('aui-3', 'user-card')])])];
    await begin();
    await polls(8);
    expect(measure.measured).toMatchObject({ id: 'aui-2', notes: ['Measured the first user-card found; it may be another instance.'] });
  });

  it('Stop before the component started says so and ends the search', async () => {
    tree = [node('aui-1', 'app')];
    await begin();
    await polls(6);
    await measure.stop();
    expect(measure.error).toBe('user-card did not start while recording.');
    expect(host.select).toHaveBeenCalledWith(null, expect.any(Function));
    await polls(5);
    expect(host.debugHost.stopProfiling).toHaveBeenCalledTimes(1);
  });

  it('stopped before the reload came, it stops the recording of the new page', async () => {
    await measure.start(PATH);
    await measure.stop();
    expect(measure.running).toBeNull();
    expect(host.debugHost.stopProfiling).not.toHaveBeenCalled();
    measure.onPageNavigated();
    expect(host.debugHost.stopProfiling).toHaveBeenCalledTimes(1);
  });

  it('measured again before the cancelled reload came, it keeps the recording of the new page', async () => {
    await measure.start(PATH);
    await measure.stop();
    await begin();
    expect(host.debugHost.stopProfiling).not.toHaveBeenCalled();
    await polls(4);
    expect(measure.measured!.id).toBe('aui-2');
  });

  it("leaves another tab's reload and record alone when the cancelled reload never came", async () => {
    await measure.start(PATH);
    measure.cancel();
    await host.debugHost.reloadAndRecord();
    measure.onPageNavigated();
    expect(host.debugHost.stopProfiling).not.toHaveBeenCalled();
  });

  it('ends when the page is left and forgets a result with its page', async () => {
    await begin();
    measure.onPageNavigated();
    expect(measure.running).toBeNull();
    expect(measure.error).toContain('reloaded or left');
    await begin();
    await polls(4);
    expect(measure.measured).not.toBeNull();
    measure.onPageNavigated();
    expect(measure.measured).toBeNull();
  });

  it('reports a page that does not record and a reload that fails', async () => {
    await measure.start(PATH);
    measure.onPageNavigated();
    await polls(12);
    expect(measure.error).toBe('Could not record the start of this page.');
    host.debugHost.reloadAndRecord.mockResolvedValue(false);
    await measure.start(PATH);
    expect(measure.error).toBe('Could not reload the page.');
  });
});

describe('startup time line', () => {
  const render = async (startup: Startup | null, blocked: string | null = null, notes: string[] = []) => {
    const app: { startup: Startup | null; [key: string]: any } = { startup, blocked, notes, measure: mock(), show: mock() };
    const fixture = createFixture('<startup-line name="user-card" startup.bind="startup" blocked.bind="blocked" notes.bind="notes" measure.bind="measure" open-profiler.bind="show"></startup-line>', app, [LineElement, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    await tasksSettled();
    const texts = (selector: string) => [...fixture.appHost.querySelectorAll(selector)].map((el) => el.textContent!.replace(/\s+/g, ' ').trim());
    const button = (label: string) => [...fixture.appHost.querySelectorAll('button')].find((el) => el.textContent === label)!;
    return Object.assign(fixture, { app, texts, button });
  };

  it('groups the digits of a children count from 1,000 on', async () => {
    const startup = startupOf(SLOW, 'aui-2', false)!;
    const f = await render({ ...startup, children: { ...startup.children!, count: 2025 } });
    expect(f.texts('.startup-name').at(-2)).toBe('Children (2,025)');
    expect([...f.appHost.querySelectorAll('.startup-row')].map((el) => el.getAttribute('title'))).toContain('Children (2,025): 16 ms');
    await f.stop(true);
  });

  it('shows a row per step, the children and the total, with the wait in words', async () => {
    const f = await render(startupOf(SLOW, 'aui-2', false), null, ['Stopped after 30 s.']);
    expect(f.texts('.startup-name')).toEqual(['constructor', 'hydrating', 'compile', 'render', 'attachingasync', 'Children (2)', 'Total']);
    expect(f.texts('.startup-time')).toEqual(['9.0 ms', '1.0 ms', '3.0 ms', '6.0 ms', '302 ms', '16 ms', '330 ms']);
    expect(f.texts('.sr-only')).toEqual([', own 4.0 ms', ', own 2.0 ms, waiting 300 ms']);
    expect(f.texts('.startup-wait-for')).toEqual(['waited for GET /users.json (295 ms)']);
    expect(f.texts('.startup-note')).toEqual(['Stopped after 30 s.']);
    const titles = [...f.appHost.querySelectorAll('.startup-row')].map((el) => el.getAttribute('title'));
    expect(titles[0]).toContain('Includes the services it created.');
    expect(titles[4]).toBe('attaching: 302 ms, own 2.0 ms, waiting 300 ms\nwaited for GET /users.json (295 ms)');
    const bar = f.appHost.querySelectorAll<HTMLElement>('.startup-bar')[4].style;
    expect([bar.left, bar.width]).toEqual(['6.970%', '91.515%']);
    await f.stop(true);
  });

  it('offers only the button before a measurement and the Profiler after it', async () => {
    const f = await render(null);
    expect(f.texts('button')).toEqual(['Measure startup']);
    expect(f.button('Measure startup').title).toBe("Reloads the page and times this component's startup");
    f.button('Measure startup').click();
    expect(f.app.measure).toHaveBeenCalledTimes(1);
    f.component.startup = startupOf(SLOW, 'aui-2', false);
    await tasksSettled();
    expect(f.texts('button')).toEqual(['Measure again', 'Show in Profiler']);
    f.button('Show in Profiler').click();
    expect(f.app.show).toHaveBeenCalledTimes(1);
    await f.stop(true);
  });

  it('stands in the Lifecycle hooks section of the panel only', async () => {
    const elements = await Promise.all([
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    ]);
    // the projection as the Components tab writes it
    const tab = readFileSync('src/panel/tabs/components-tab.html', 'utf8');
    const projection = tab.match(/<startup-line[\s\S]*?<\/startup-line>/)![0];
    const app = { component: { name: 'user-card', key: 'aui-2', bindables: [], properties: [] }, inspector: null as InspectorView | null, startupOffered: true, startup: null, shell: { selectedElement: { name: 'user-card' } }, shownStartup: { startup: startupOf(SLOW, 'aui-2', false), notes: [] }, startupBlocked: null, measureStartup: mock(), showStartupInProfiler: mock() };
    const fixture = createFixture(`<inspector-view class="panel" component.bind="component" node-type="custom-element" component.ref="inspector">${projection}</inspector-view><inspector-view class="pane" component.bind="component" node-type="custom-element"></inspector-view>`, app as never, [...elements, LineElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, stubDebugHost())]);
    await fixture.startPromise;
    const inspectors = [...fixture.appHost.querySelectorAll('inspector-view')].map((el) => CustomElement.for(el).viewModel as InspectorView);
    for (const inspector of inspectors) {
      inspector.lifecycleHooks = { version: 2, hooks: [{ name: 'attaching', implemented: true, isAsync: true }] } as never;
      inspector.expandedSections = { ...inspector.expandedSections, internals: true, lifecycle: true } as never;
    }
    await tasksSettled();
    const line = fixture.appHost.querySelector('.panel .section-body > startup-line');
    expect(line?.querySelector('ol')?.getAttribute('aria-label')).toBe('Startup of user-card');
    expect(fixture.appHost.querySelectorAll('startup-line')).toHaveLength(1);
    expect(fixture.appHost.querySelector('.pane .hook-name')?.textContent).toBe('attaching');
    await fixture.stop(true);
  });

  it('gives all bars one colour', () => {
    const css = readFileSync('src/panel/startup-line.css', 'utf8');
    expect(css.match(/--startup-color:[^;]+/g)).toEqual(['--startup-color: var(--wf-component)']);
  });

  it('is disabled with the reason while a recording runs', async () => {
    const f = await render(null, 'Stop the running recording first.');
    const button = f.button('Measure startup');
    expect([button.getAttribute('aria-disabled'), button.title]).toEqual(['true', 'Stop the running recording first.']);
    button.click();
    expect(f.app.measure).not.toHaveBeenCalled();
    await f.stop(true);
  });
});
