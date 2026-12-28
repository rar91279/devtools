import { describe, it, expect } from 'bun:test';
import { activityAt, activityOf, activityText, calledMethod, calledMethodOf, aureliaTime, childrenOf, spanAt, longestActivity, longestUnranked, mostTimeIn, onlyInteractionOf, stillWaiting, untilLastRow, waitedFor, ownTime, rankComponents, sortRanked, rowName, rowType, frameScriptText, frameSpans, interactionScriptText, MAX_EVENTS, updatedIn, rulerTicks, spansMatching, waterfallRows } from '@/shared/profile';
import type { Activity, InteractionScript, SlowInteraction, WaterfallKind, WaterfallSpan } from '@/shared/types';

const over = (spans: WaterfallSpan[]) => ({ start: Math.min(...spans.map((span) => span.start)), end: Math.max(...spans.map((span) => span.end)), spans });
const rankLists = (lists: WaterfallSpan[][], byName: boolean) => rankComponents(lists.map(over), byName);
const rankActivity = (spans: WaterfallSpan[]) => rankLists([spans], false);
const groupRanked = (spans: WaterfallSpan[]) => rankLists([spans], true);

let ids = 0;
const s = (kind: WaterfallKind, start: number, end: number, parent: number | null = null, extra: Partial<WaterfallSpan> = {}): WaterfallSpan => ({
  id: ++ids,
  parent,
  kind,
  label: kind,
  start,
  end,
  ...extra,
});

describe('names of slow events', () => {
  const script = (name: string, extra: Partial<InteractionScript> = {}): InteractionScript => ({ name, url: '', charPosition: -1, duration: 301, ...extra });
  const ONCLICK = script('BUTTON.onclick');
  // the click came in at `start`, its first listener ran 4 ms later
  const click = (start: number, extra: Partial<SlowInteraction> = {}): SlowInteraction => ({ type: 'click', target: 'button "Slow click"', start, duration: 312, inputDelay: 4, processing: 301, presentation: 7, ...extra });
  const act = (start: number, end: number, text = 'click → increment()', extra: Partial<Activity> = {}): Activity => ({ index: 0, start, end, trigger: { kind: 'event', text }, spans: [], ...extra });
  const frame = (start: number, duration = 305) => ({ start, duration, blocking: 250, script: ONCLICK });

  it('names the handler of the event that opened the activity', () => {
    expect(interactionScriptText(ONCLICK, click(100), act(104.3, 405, 'click → slowClick()'))).toBe('click → slowClick()');
    expect(interactionScriptText(ONCLICK, click(100), act(103.9, 405, 'click → slowClick()'))).toBe('click → slowClick()');
    expect(interactionScriptText(script('busyScript'), click(100), act(104, 405))).toBe('busyScript');
  });

  it('names no handler when another event or listener may have run', () => {
    const none = (s: InteractionScript, i: SlowInteraction, a?: Activity) => expect(interactionScriptText(s, i, a)).toBeNull();
    for (const gap of [1, 30, 60, 90]) none(ONCLICK, click(100 + gap), act(104, 500));
    none(ONCLICK, click(100), act(406, 407));
    none(ONCLICK, click(100), undefined);
    none(ONCLICK, click(100), act(104, 405, 'Navigation to /', { trigger: { kind: 'navigation', text: 'Navigation to /' } }));
    none(ONCLICK, click(100), act(104, 405, 'change → pick()'));
    // Chrome gives no file for a handler Aurelia binds, so one with a file is the page's own listener
    none(script('BUTTON.onclick', { url: 'http://x/app.js' }), click(100), act(104, 405));
  });

  it('names the script of a frame by the slow interaction it handled', () => {
    const first = act(100, 465);
    expect(frameScriptText(ONCLICK, frame(162), [click(160)], first)).toBe('click on button "Slow click"');
    expect(frameScriptText(script('busyScript'), frame(162), [click(160)], first)).toBe('busyScript');
    expect(frameScriptText(ONCLICK, frame(162), [], first)).toBe('BUTTON.onclick');
    expect(frameScriptText(ONCLICK, frame(600), [click(160)], first)).toBe('BUTTON.onclick');
    expect(frameScriptText(script('INPUT.oninput'), frame(162), [click(160, { type: 'keydown' })], first)).toBe('INPUT.oninput');
  });

  it('names the script of a frame by its handler when the event that opened the activity caused it', () => {
    expect(frameScriptText(ONCLICK, frame(102), [click(100)], act(104.3, 405, 'click → slowClick()'))).toBe('click → slowClick()');
  });

  describe('with the recorded handlers', () => {
    const INCREMENT = 'click → increment()';
    const SLOW = 'click → slowClick()';
    const timed = (start: number, extra: Partial<InteractionScript> = {}) => ({ ...ONCLICK, start, ...extra });
    const names = (scriptAt: InteractionScript, events: Activity['events'], ...interactions: SlowInteraction[]) => {
      const activity = act(104, 900, INCREMENT, { events, frames: [{ ...frame(102), script: scriptAt }] });
      return [frameSpans(activity, interactions)[0].label, frameScriptText(scriptAt, activity.frames![0], interactions, activity), interactionScriptText(scriptAt, click(100), activity)];
    };
    const both = [{ start: 104, text: INCREMENT }, { start: 164, text: SLOW }];

    it('names the handler that started inside the script, also for the second of two clicks', () => {
      expect(names(timed(163.9), both, click(160))).toEqual([`Long frame · ${SLOW}`, SLOW, SLOW]);
      expect(names(timed(164), both)).toEqual([`Long frame · ${SLOW}`, SLOW, SLOW]);
    });

    it('tells two clicks of one animation frame apart', () => {
      expect(names(timed(104.2), [{ start: 104.1, text: INCREMENT }, { start: 104.3, text: SLOW }], click(100))[2]).toBe(SLOW);
    });

    it('leaves out the handler that starts as the script ends, such as one of a clickable row', () => {
      const row = { start: 405.1, text: 'click → openRow()' };
      expect(names(timed(104.1), [{ start: 104.1, text: SLOW }, row], click(100))[2]).toBe(SLOW);
    });

    it('names the handler of an event that Chrome does not measure itself', () => {
      const input = timed(104, { name: 'INPUT.oninput' });
      expect(names(input, [{ start: 104.1, text: 'input → search()' }], click(100, { type: 'keydown' }))[0]).toBe('Long frame · input → search()');
    });

    const unnamed = ['Long frame', 'click on button "Slow click"', null];
    it('names none of two handlers in one script', () => {
      expect(names(timed(104), both, click(100))).toEqual(unnamed);
    });

    it('names none when no recorded handler started inside the script', () => {
      expect(names(timed(500), both, click(100))).toEqual(unnamed);
    });

    it('names none for the page\'s own listener or for a script of another event', () => {
      expect(names(timed(164, { url: 'http://x/app.js' }), both, click(100))[2]).toBeNull();
      expect(names(timed(164), [{ start: 164, text: 'submit → save()' }], click(100))).toEqual(unnamed);
    });

    it('names none where a full list may miss a handler', () => {
      const full = Array.from({ length: MAX_EVENTS }, (_, i) => ({ start: 104 + i, text: INCREMENT }));
      expect(names(timed(203), full, click(100))).toEqual(unnamed);
      expect(names(timed(110, { duration: 0.5 }), full, click(100))[2]).toBe(INCREMENT);
    });
  });

  it('draws one row per long frame, with the handler in its name only when it is certain', () => {
    const labels = (activity: Activity, ...interactions: SlowInteraction[]) => frameSpans(activity, interactions).map((f) => f.label);
    const opened = (frames: Activity['frames']) => act(104, 405, 'click → slowClick()', { frames });
    expect(frameSpans(opened([frame(102), { start: 500, duration: 60, blocking: 10 }]), [click(100)])).toMatchObject([
      { id: -1, kind: 'frame', label: 'Long frame · click → slowClick()', start: 102, end: 407 },
      { id: -2, kind: 'frame', label: 'Long frame', start: 500, end: 560 },
    ]);
    expect(labels(opened([frame(102)]))).toEqual(['Long frame']);
    expect(labels(opened([{ ...frame(102), script: script('busyScript', { url: 'http://x/app.js' }) }]), click(100))).toEqual(['Long frame']);
    expect(labels(act(100, 465, undefined, { frames: [frame(162)] }), click(160))).toEqual(['Long frame']);
    expect(labels(act(104, 405))).toEqual([]);
  });

  it('takes the interaction that worked longest when a frame handled two', () => {
    const quick = click(100, { target: 'button "+"', processing: 0.3 });
    expect(frameScriptText(ONCLICK, frame(102), [quick, click(110)], act(104, 405))).toBe('click on button "Slow click"');
  });

  it('reads the method of a plain call and of nothing else', () => {
    const methods = ['slowClick()', 'slowClick($event, "a)")', 'a.b()', 'x = a()', 'a() || b()', "a('(') + b(')')", 'a(b())', '() => a()', 'a', 'a(someVeryLongArgum', 'a(b()'].map((call) => calledMethod(`click → ${call}`)?.member ?? null);
    expect(methods).toEqual(['slowClick', 'slowClick', null, null, null, null, 'a', null, null, null, null]);
    expect(calledMethod('click → slowClick(1)')).toEqual({ member: 'slowClick', call: 'slowClick(1)' });
    expect(calledMethod('BUTTON.onclick')).toBeNull();
  });

  it('names the method with its component, and nothing without one', () => {
    expect(calledMethodOf('click → save(1)', { componentId: 'aui-1', componentName: 'app' })).toEqual({ componentId: 'aui-1', componentName: 'app', member: 'save', text: 'save(1) of app' });
    expect([calledMethodOf('click → save()', null), calledMethodOf('click → save()', { componentName: 'app' }), calledMethodOf(null, { componentId: 'aui-1', componentName: 'app' })]).toEqual([null, null, null]);
  });

  it('gives a long frame the one slow interaction it overlaps', () => {
    const first = click(100);
    expect(onlyInteractionOf(frame(102), [first, click(900)])).toBe(first);
    expect(onlyInteractionOf(frame(102), [first, click(300)])).toBeNull();
    expect(onlyInteractionOf(frame(102), [])).toBeNull();
  });

  describe('what Ranked leaves out', () => {
    const slow = act(104, 405, 'click → slowClick()', { frames: [frame(102)] });
    const update = (start: number, end: number) => s('update', start, end, null, { name: 'counter', componentId: 'aui-4', count: 1 });

    it('names the longest handler with its own time and its activity', () => {
      const quick = act(0, 40, 'click → increment()', { frames: [{ start: 0, duration: 60, blocking: 10 }] });
      expect(longestUnranked([quick, slow], [click(100)], 0.4)).toEqual({ name: 'click → slowClick()', ms: 301, activity: 1, frame: -1 });
      expect(longestUnranked([quick], [], 0.4)).toEqual({ name: 'Long frame', ms: 60, activity: 0, frame: -1 });
    });

    it('names a frame of two activities by the one that knows its handler', () => {
      const other = act(300, 420, 'Updates', { frames: [frame(102)] });
      expect(longestUnranked([other, slow], [click(100)], 0.4)).toMatchObject({ name: 'click → slowClick()', ms: 301, activity: 1 });
    });

    it('is null when nothing lasted longer than the first row', () => {
      expect(longestUnranked([slow], [click(100)], 301)).toBeNull();
      expect(longestUnranked([act(0, 40)], [], 0)).toBeNull();
    });

    it('is null when the components did the work of the frame', () => {
      const busy = { ...slow, spans: Array.from({ length: 10 }, (_, i) => update(105 + i * 29, 134 + i * 29)) };
      expect(longestUnranked([busy], [click(100)], 29)).toBeNull();
      expect(longestUnranked([{ ...slow, spans: [update(104, 134)] }], [click(100)], 30)).toMatchObject({ ms: 301 });
    });
  });

  it('adds "and more" to an activity in which a later event caused a long frame', () => {
    const text = (activity: Activity, ...interactions: SlowInteraction[]) => activityText(activity, false, interactions);
    const twice = act(100, 465, undefined, { frames: [frame(162)] });
    expect(text(twice, click(160))).toBe('click → increment() and more');
    expect(text(twice)).toBe('click → increment()');
    expect(text(act(100, 465), click(160))).toBe('click → increment()');
    expect(text(act(164, 465, undefined, { frames: [frame(162)] }), click(160))).toBe('click → increment()');
    expect(text(act(100, 163, undefined, { frames: [frame(162)] }), click(160))).toBe('click → increment()');
    expect(text(act(100, 465, 'Updates', { trigger: { kind: 'updates', text: 'Updates' }, frames: [frame(162)] }), click(160))).toBe('Updates');
  });

  it('does not add "and more" for a quick click that waited in the first one\'s frame', () => {
    const waited = click(120, { inputDelay: 285, processing: 0.3 });
    expect(activityText(act(104, 406, undefined, { frames: [frame(103)] }), false, [click(100), waited])).toBe('click → increment()');
  });

  it('finds the activity at the interaction\'s start, else the first one that began in it', () => {
    const list = [act(0, 99), act(150, 170), act(300, 310), act(900, 901)];
    expect([click(90), click(160), click(180), click(500)].map((i) => activityOf(list, i))).toEqual([0, 1, 2, -1]);
  });

  it('finds the activity a click opened while an older one still waited', () => {
    const list = [act(0, 2000), act(504, 900), act(1000, 1010)];
    expect([click(500), click(950), click(1500)].map((i) => activityOf(list, i))).toEqual([1, 0, 0]);
  });

  it('finds the activity that began in the interaction, not an older one that only waited for a request', () => {
    const waiting = untilLastRow(act(0, 100, undefined, { spans: [s('request', 5, 9000)] }));
    const slow = click(1000, { inputDelay: 2 });
    expect(activityOf([waiting, act(1010, 1300)], slow)).toBe(1);
    expect(activityOf([waiting, act(1500, 1600)], slow)).toBe(-1);
  });

  it('does not add "and more" for a click after the last event of an activity that only waited on', () => {
    const waiting = untilLastRow(act(0, 100, undefined, { spans: [s('request', 5, 9000)], frames: [frame(90, 400)] }));
    expect(activityText(waiting, false, [click(250)])).toBe('click → increment()');
  });

  it('counts only the updates and activations from the interaction\'s start on', () => {
    const spans = [s('update', 100, 101, null, { name: 'counter' }), s('update', 170, 171, null, { name: 'app' }), s('activate', 172, 173, null, { name: 'row' }), s('activate', 174, 175, null, { name: 'row' }), s('hook', 172, 173, null, { name: 'late' })];
    expect(updatedIn({ spans }, click(160))).toEqual(['app', 'row (2 times)']);
    expect(updatedIn(undefined, click(160))).toEqual([]);
  });
});

describe('waterfallRows', () => {
  const nav = s('navigation', 0, 400, null, { label: '/users/1' });
  const act = s('activate', 10, 390, nav.id, { componentId: 'aui-2', name: 'user-detail' });
  const hook = s('hook', 12, 224, act.id, { label: 'loading', componentId: 'aui-2', name: 'user-detail', waiting: 208 });
  const req = s('request', 13, 200, hook.id, { label: 'GET /users/1.json' });
  const compile = s('compile', 11, 12, act.id, { label: 'user-detail template compiled', name: 'user-detail' });
  const spans = [req, hook, nav, compile, act];

  it('nests rows by parent in start order with levels and child counts', () => {
    expect(waterfallRows(spans, {}).map((r) => [r.span.id, r.level, r.children])).toEqual([
      [nav.id, 1, 1],
      [act.id, 2, 2],
      [compile.id, 3, 0],
      [hook.id, 3, 1],
      [req.id, 4, 0],
    ]);
  });

  it('moves the children of a hidden type up to the nearest shown ancestor', () => {
    expect(waterfallRows(spans, { hook: true, component: true }).map((r) => [r.span.id, r.level])).toEqual([
      [nav.id, 1],
      [compile.id, 2],
      [req.id, 2],
    ]);
  });

  it('names rows per kind', () => {
    const update = s('update', 0, 1, null, { name: 'counter', count: 3, label: 'updates' });
    expect([nav, act, hook, req, compile, update, s('render', 0, 1, null, { name: 'x' }), s('router-hook', 0, 1, null, { label: 'canLoad' })].map((span) => rowName(span))).toEqual([
      'Navigation to /users/1',
      'user-detail activate',
      'user-detail loading()',
      'GET /users/1.json',
      'user-detail template compiled',
      'counter: 3 updates',
      'x rendered',
      'canLoad()',
    ]);
    expect([s('compile', 0, 1, null), s('render', 0, 1, null)].map((span) => rowName(span))).toEqual(['template compiled', 'rendered']);
    expect([act, s('deactivate', 0, 1, null, { name: 'old-card' })].map((span) => rowName(span, true))).toEqual(['user-detail attach', 'old-card detach']);
    expect(rowType('deactivate')).toBe('component');
    expect(rowType('render')).toBe('template');
  });

  it('runs one match pass per span list and filter', () => {
    const spans = [nav, act, hook];
    const test = (text: string) => text.includes('load');
    const first = spansMatching(spans, test);
    expect(first.matches).toBe(1);
    expect(spansMatching(spans, test)).toBe(first);
    expect(spansMatching([...spans], test)).not.toBe(first);
    expect(spansMatching(spans, (text) => text.includes('load'))).not.toBe(first);
  });
});

describe('own and Aurelia time', () => {
  it('leaves out waiting, child activations, and for Aurelia time also hooks, compile and render', () => {
    const act = s('activate', 0, 20, null, { waiting: 6 });
    const hook = s('hook', 1, 3, act.id);
    const child = s('activate', 4, 8, act.id);
    const req = s('request', 2, 30, act.id);
    const all = [act, hook, child, req];
    const kids = childrenOf(all);
    expect(ownTime(act, kids)).toBe(14 - 4);
    expect(aureliaTime(act, kids)).toBe(14 - 4 - 2);
  });

  it('does not count a request a hook started as the hook working', () => {
    const hook = s('hook', 0, 212, null, { waiting: 208 });
    const req = s('request', 1, 200, hook.id);
    expect(ownTime(hook, childrenOf([hook, req]))).toBe(4);
  });

  it('never goes below zero', () => {
    const act = s('activate', 0, 2, null, { waiting: 5 });
    expect(ownTime(act, childrenOf([act]))).toBe(0);
  });

  it('leaves out the own updates of the row and of the hooks its own time keeps', () => {
    const act = s('activate', 0, 10, null, { ownUpdates: 1 });
    const hook = s('hook', 1, 5, act.id, { ownUpdates: 2 });
    const all = [act, hook];
    const kids = childrenOf(all);
    expect(ownTime(act, kids)).toBe(10 - 1 - 2);
    expect(aureliaTime(act, kids)).toBe(10 - 4 - 1);
    expect(ownTime(hook, kids)).toBe(4 - 2);
  });
});

describe('rankActivity', () => {
  it('sorts by own time plus update time and counts waiting and requests per component', () => {
    const app = s('activate', 0, 10, null, { componentId: 'aui-1', name: 'app' });
    const card = s('activate', 1, 6, app.id, { componentId: 'aui-2', name: 'user-card' });
    const cardHook = s('hook', 1, 9, card.id, { componentId: 'aui-2', name: 'user-card', label: 'binding', waiting: 4 });
    const compile = s('compile', 0, 1, app.id, { name: 'user-card', label: 'user-card template compiled' });
    const req = s('request', 2, 9, cardHook.id, { request: { method: 'GET', url: 'x', via: 'fetch', endsAt: 'headers', by: { spanId: cardHook.id, how: 'in' } } });
    const update = s('update', 9, 11, null, { componentId: 'aui-2', name: 'user-card', count: 2 });
    const ranked = rankActivity([app, card, cardHook, compile, req, update]);
    expect(ranked.map((r) => [r.name, r.own, r.update, r.waiting, r.requests])).toEqual([
      // the update of user-card began in the last 1 ms of app
      ['user-card', 0 + 4 + 1, 2, 4, 1],
      ['app', 9 - 5 - 1, 0, 0, 0],
    ]);
    expect(ranked[0].componentId).toBe('aui-2');
  });

  it('counts updates inside a component activation once, in its updates', () => {
    const act = s('activate', 0, 12, null, { componentId: 'aui-2', name: 'profile-card', ownUpdates: 5 });
    const update = s('update', 2, 7, null, { componentId: 'aui-2', name: 'profile-card', count: 3 });
    const [row] = rankActivity([act, update]);
    expect([row.own, row.update, row.own + row.update]).toEqual([7, 5, 12]);
  });

  it('counts a profile saved without own updates by the place of its rows', () => {
    const act = s('activate', 0, 12, null, { componentId: 'aui-2', name: 'profile-card' });
    for (const count of [1, 3]) {
      const update = s('update', 2, 7, null, { componentId: 'aui-2', name: 'profile-card', count });
      for (const end of [12, 100]) expect(rankComponents([{ start: 0, end, spans: [act, update] }], false).map((r) => [r.own, r.update])).toEqual([[7, 5]]);
    }
  });

  describe('gives each moment to one component', () => {
    const app = (start: number, end: number, count = 1) => s('update', start, end, null, { componentId: 'aui-1', name: 'app', count });
    const totals = (spans: WaterfallSpan[], start = 0, end = over(spans).end) => rankComponents([{ start, end, spans }], false).map((r) => [r.name, r.total]);
    const sum = (spans: WaterfallSpan[], start: number, end: number) => rankComponents([{ start, end, spans }], false).reduce((all, r) => all + r.total, 0);

    it('puts slow children before the parent whose update they ran in', () => {
      const tags = Array.from({ length: 30 }, (_, i) => s('activate', 4 + i * 5, 4 + i * 5 + 149 / 30, null, { componentId: `aui-t${i}`, name: 'price-tag' }));
      const ranked = groupRanked([app(0, 157), ...tags]);
      expect(ranked.map((r) => [r.name, Math.round(r.total), r.approximate])).toEqual([['price-tag', 149, undefined], ['app', 8, undefined]]);
    });

    it('leaves nested children out once', () => {
      const child = s('activate', 10, 110, null, { componentId: 'aui-2', name: 'child' });
      const grandchild = s('activate', 20, 80, child.id, { componentId: 'aui-3', name: 'grandchild' });
      expect(totals([app(0, 120), child, grandchild])).toEqual([['grandchild', 60], ['child', 40], ['app', 20]]);
    });

    it('leaves the update of a child that ran in the update of its parent out of the parent', () => {
      expect(totals([app(0, 10), s('update', 0, 4, null, { componentId: 'aui-2', name: 'child', count: 1 })])).toEqual([['app', 6], ['child', 4]]);
    });

    it('marks joined updates around child rows as approximate and never goes below zero', () => {
      const child = s('activate', 1, 60, null, { componentId: 'aui-2', name: 'child' });
      const items = rankActivity([app(0, 50, 3), child]);
      expect(items.map((r) => [r.name, r.total, r.approximate])).toEqual([['child', 59, undefined], ['app', 1, true]]);
      expect(rankActivity([app(0, 50, 3)])[0].approximate).toBeUndefined();
    });

    it('does not take a child out of its parent twice when it ran in an update inside the parent', () => {
      const act = s('activate', 0, 12, null, { componentId: 'aui-1', name: 'app', ownUpdates: 5 });
      const child = s('activate', 3, 6, act.id, { componentId: 'aui-2', name: 'child' });
      for (const end of [12, 100]) {
        const row = rankComponents([{ start: 0, end, spans: [act, app(2, 7), child] }], false).find((r) => r.name === 'app')!;
        expect([row.own, row.update]).toEqual([7, 2]);
      }
    });

    it('counts a row of the same component inside its update once', () => {
      const inside = s('deactivate', 4, 6, null, { componentId: 'aui-1', name: 'app' });
      for (const count of [1, 3]) expect(totals([app(0, 10, count), inside], 0, 100)).toEqual([['app', 10]]);
    });

    it('counts joined updates that ran after the activation they began in', () => {
      const act = s('activate', 0, 12, null, { componentId: 'aui-1', name: 'app', ownUpdates: 5 });
      for (const end of [70, 200]) expect(rankComponents([{ start: 0, end, spans: [act, app(2, 37, 8)] }], false).map((r) => [r.own, r.update])).toEqual([[7, 35]]);
    });

    it('counts joined updates that began before the activation they ran in', () => {
      const act = s('activate', 10, 30, null, { componentId: 'aui-1', name: 'app', ownUpdates: 13 });
      for (const end of [30, 200]) expect(rankComponents([{ start: 0, end, spans: [act, app(0, 15, 8)] }], false).map((r) => [r.own, r.update])).toEqual([[12, 10]]);
    });

    it('never adds up to more than the activity', () => {
      // Aurelia 1 binds all siblings, then attaches them, so their rows overlap
      const siblings = Array.from({ length: 10 }, (_, i) => s('activate', 1 + i, 20 + i, null, { componentId: `aui-v${i}`, name: 'row' }));
      expect(sum(siblings, 0, 30)).toBe(28);
      const act = s('activate', 0, 12, null, { componentId: 'aui-1', name: 'app', ownUpdates: 5 });
      const child = s('activate', 40, 70, null, { componentId: 'aui-2', name: 'child' });
      expect(sum([act, app(2, 37, 8), child], 0, 70)).toBe(70);
      expect(sum([app(0, 90, 40)], 0, 70)).toBe(70);
    });
  });
});


describe('groupRanked', () => {
  const card = (id: string, start: number, end: number, extra: Partial<WaterfallSpan> = {}) => s('activate', start, end, null, { componentId: id, name: 'user-card', ...extra });

  it('sums own, update and requests per name, counts instances and sorts by own plus update', () => {
    const a = card('aui-1', 0, 3);
    const b = card('aui-2', 10, 15);
    const reqA = s('request', 1, 2, a.id, { request: { method: 'GET', url: 'a', via: 'fetch', endsAt: 'headers', by: { spanId: a.id, how: 'in' } } });
    const reqB = s('request', 11, 12, b.id, { request: { method: 'GET', url: 'b', via: 'fetch', endsAt: 'headers', by: { spanId: b.id, how: 'in' } } });
    const reqB2 = s('request', 12, 13, b.id, { request: { method: 'GET', url: 'c', via: 'fetch', endsAt: 'headers', by: { spanId: b.id, how: 'in' } } });
    const list = s('activate', 20, 40, null, { componentId: 'aui-3', name: 'user-list' });
    const update = s('update', 40, 41, null, { componentId: 'aui-1', name: 'user-card', count: 1 });
    const grouped = groupRanked([a, b, reqA, reqB, reqB2, list, update]);
    expect(grouped.map((r) => [r.name, r.count, r.own, r.update, r.requests])).toEqual([
      ['user-list', 1, 20, 0, 0],
      ['user-card', 2, 8, 1, 3],
    ]);
    expect(grouped[1].componentId).toBeUndefined();
  });

  it('counts overlapping waits of different instances once', () => {
    const a = card('aui-1', 0, 10, { waiting: 10 });
    const b = card('aui-2', 5, 15, { waiting: 10 });
    expect(groupRanked([a, b])[0].waiting).toBe(15);
    expect(rankActivity([a, b]).map((r) => [r.waiting, r.count])).toEqual([
      [10, 1],
      [10, 1],
    ]);
  });
});

describe('rankComponents over several activities', () => {
  const counter = (start: number, ms: number, id = 'aui-4', extra: Partial<WaterfallSpan> = {}) => s('update', start, start + ms, null, { componentId: id, name: 'counter', count: 2, ...extra });

  it('adds up the activities and counts each instance once', () => {
    const lists = [[counter(10, 3)], [counter(50, 4)], [counter(80, 1, 'aui-5')]];
    expect(rankLists(lists, true).map((r) => [r.name, r.count, r.total, r.updates, r.average, r.start])).toEqual([['counter', 2, 8, 6, 8 / 6, 10]]);
    expect(rankLists(lists, false).map((r) => [r.componentId, r.count, r.total])).toEqual([['aui-4', 1, 7], ['aui-5', 1, 1]]);
  });

  it('keeps activities apart whose span ids are the same', () => {
    const first = { ...s('activate', 0, 10, null, { componentId: 'aui-1', name: 'app' }), id: 1 };
    const kid = { ...s('activate', 2, 6, 1, { componentId: 'aui-2', name: 'card' }), id: 2 };
    const other = { ...s('activate', 20, 25, null, { componentId: 'aui-1', name: 'app' }), id: 1 };
    expect(rankLists([[first, kid], [other]], true).map((r) => [r.name, r.own])).toEqual([['app', 11], ['card', 4]]);
  });

  it('gives a row without an id to the instance another activity knows', () => {
    const compile = s('compile', 0, 1, null, { name: 'counter' });
    expect(rankLists([[compile], [counter(10, 3)]], true).map((r) => [r.count, r.total])).toEqual([[1, 4]]);
  });

  it('has no average without updates', () => {
    expect(rankActivity([s('activate', 0, 2, null, { componentId: 'aui-1', name: 'app' })])[0].average).toBe(0);
  });

  it('sorts by any column, ties by name', () => {
    const lists = [[counter(0, 3), s('activate', 5, 8, null, { componentId: 'aui-1', name: 'app' })]];
    const items = rankLists(lists, true);
    const names = (column: Parameters<typeof sortRanked>[1], descending: boolean) => sortRanked(items, column, descending).map((r) => r.name);
    expect([names('total', true), names('updates', true), names('updates', false), names('name', false), names('name', true), names('start', false)]).toEqual([
      ['app', 'counter'], ['counter', 'app'], ['app', 'counter'], ['app', 'counter'], ['counter', 'app'], ['counter', 'app'],
    ]);
  });

  it('ranks 500 activities with 20,000 spans without a noticeable wait', () => {
    const lists = Array.from({ length: 500 }, (_, a) => {
      const root = s('activate', a * 100, a * 100 + 50, null, { componentId: `aui-${a}`, name: 'page' });
      return [root, ...Array.from({ length: 39 }, (_, i) => s(i % 2 ? 'update' : 'hook', a * 100 + i, a * 100 + i + 1, root.id, { componentId: `aui-${a}-${i}`, name: `row-${i}`, label: 'bound', count: 1, waiting: 0.5 }))];
    });
    rankLists(lists, true);
    const times = [0, 1, 2].map(() => {
      const from = performance.now();
      rankLists(lists, false);
      return performance.now() - from;
    });
    console.info(`rank 20,000 spans: ${Math.min(...times).toFixed(1)} ms`);
    expect(Math.min(...times)).toBeLessThan(200);
  });
});

describe('activity helpers', () => {
  const holding = (start: number, end: number, ...spans: WaterfallSpan[]): Activity => ({ index: 0, start, end, trigger: { kind: 'updates', text: 'Updates' }, spans });
  const worked = (start: number, ...work: Array<[number, number]>) => holding(start, Math.max(...work.map(([, end]) => end)), ...work.map(([from, to]) => s('hook', from, to)));
  const longest = (...activities: Activity[]) => longestActivity({ activities, stoppedAt: 10_000 });

  it('picks the longest activity', () => {
    expect(longest(worked(0, [0, 9]), worked(1000, [1000, 1412]), worked(2000, [2000, 2030]))).toBe(1);
    expect(longest()).toBe(-1);
  });

  it('counts an activity as long as its longest frame, and of two in one frame the one that took longer', () => {
    const act = (start: number, ms: number, frame?: number): Activity => ({ ...worked(start, [start, start + ms]), ...(frame ? { frames: [{ start, duration: frame, blocking: 0 }] } : {}) });
    expect(longest(act(0, 40), act(100, 0.5, 302))).toBe(1);
    expect(longest(act(0, 412), act(500, 0.5, 302))).toBe(0);
    expect(longest(act(0, 0.5, 302), act(10, 290, 302))).toBe(1);
  });

  it('picks the click that worked 301 ms, not the timer that waited 987 ms', () => {
    const timer = holding(0, 989, s('hook', 0, 989, null, { waiting: 987 }));
    expect(longest(timer, worked(2000, [2000, 2301]))).toBe(1);
    expect(longest(worked(2000, [2000, 2301]), timer)).toBe(0);
  });

  it('counts work inside a wait, but no navigation or request', () => {
    const page = holding(0, 900, s('navigation', 0, 900), s('request', 10, 890), s('activate', 0, 900, null, { waiting: 880 }), s('hook', 890, 900));
    expect(longest(page, worked(2000, [2000, 2029]))).toBe(0);
    expect(longest(page, worked(2000, [2000, 2031]))).toBe(1);
  });

  it('lets waiting decide between activities that worked as long', () => {
    expect(longest(worked(0, [0, 2]), holding(100, 902, s('hook', 100, 902, null, { waiting: 800 })))).toBe(1);
    expect(longest(holding(100, 902, s('hook', 100, 902, null, { waiting: 800 })), worked(1000, [1000, 1002]))).toBe(0);
  });

  it('does not take an Aurelia 1 activation that never ended for work', () => {
    const bound = holding(0, 9000, s('activate', 0, 9000), s('hook', 0, 5));
    expect(longestActivity({ activities: [bound, worked(500, [500, 540])], stoppedAt: 9000 })).toBe(1);
  });

  it('ends an activity where its last row ends, never earlier than it ended', () => {
    expect(untilLastRow(holding(0, 987, s('hook', 0, 987), s('request', 5, 1601))).end).toBe(1601);
    expect(untilLastRow(holding(0, 987, s('hook', 0, 40))).end).toBe(987);
    expect(untilLastRow(holding(0, 987)).end).toBe(987);
  });

  it('keeps the last event of an activity whose end it moves, also the second time', () => {
    const moved = untilLastRow(holding(0, 987, s('request', 5, 1601)));
    expect(moved.lastEvent).toBe(987);
    expect(untilLastRow(moved)).toEqual(moved);
    expect(untilLastRow(holding(0, 987, s('hook', 0, 987))).lastEvent).toBeUndefined();
  });

  it('tells a row that still waited at Stop from one that had finished or was running', () => {
    const open = (span: WaterfallSpan) => stillWaiting(span, 1000);
    expect([s('hook', 0, 1000, null, { waiting: 900 }), s('request', 0, 1000), s('navigation', 0, 1000), s('hook', 0, 1200, null, { waiting: 1100 })].map(open)).toEqual([true, true, true, true]);
    expect([s('hook', 0, 999, null, { waiting: 900 }), s('request', 0, 999), s('navigation', 0, 999)].map(open)).toEqual([false, false, false]);
    // running when a limit stopped the recording; one of them returned a promise after that
    expect([s('hook', 0, 1000), s('activate', 0, 1300), s('hook', 0, 1000, null, { waiting: -20 }), s('hook', 0, 1300, null, { waiting: 200 })].map(open)).toEqual([false, false, false, false]);
    expect(stillWaiting(s('hook', 0, 1000, null, { waiting: 900 }), undefined as unknown as number)).toBe(false);
  });

  it('puts ruler ticks at round values that get finer when zoomed', () => {
    expect(rulerTicks(400, 1)).toEqual([0, 100, 200, 300, 400]);
    expect(rulerTicks(400, 2)).toEqual([0, 50, 100, 150, 200, 250, 300, 350, 400]);
    expect(rulerTicks(0, 1)).toEqual([0]);
  });
});

describe('activityAt and spanAt', () => {
  const act = (start: number, end: number): Activity => ({ index: 0, start, end, trigger: { kind: 'updates', text: 'Updates' }, spans: [] });
  const profile = { timeOrigin: 1_000_000, activities: [act(1000, 1412), act(2000, 2100)] };

  it('finds the activity holding a Timeline time, with a millisecond of slack for the end row', () => {
    expect([1_001_000, 1_001_200, 1_001_412.5, 1_002_050, 1_005_000].map((t) => activityAt(profile, t))).toEqual([0, 0, 0, 1, -1]);
    expect(activityAt(null, 1_001_000)).toBe(-1);
    const waited = { ...profile, activities: [{ ...profile.activities[0], end: 5000 }, profile.activities[1]] };
    expect([1_001_000, 1_002_050, 1_004_000].map((t) => activityAt(waited, t))).toEqual([0, 1, 0]);
  });

  it('picks the deepest row holding a time, or the nearest navigation for a navigation row', () => {
    const nav = s('navigation', 0, 300);
    const activation = s('activate', 10, 290, nav.id);
    const hook = s('hook', 20, 100, activation.id);
    const later = s('navigation', 350, 400);
    const spans = [nav, activation, hook, later];
    expect(spanAt(spans, 50)?.id).toBe(hook.id);
    expect(spanAt(spans, 200)?.id).toBe(activation.id);
    expect(spanAt(spans, 50, true)?.id).toBe(nav.id);
    expect(spanAt(spans, 410, true)?.id).toBe(later.id);
    expect(spanAt(spans, 500)).toBeUndefined();
  });
});

describe('the step and the component that took the time', () => {
  const at = (id: string, name: string) => ({ componentId: id, name });
  const TAG = at('aui-2', 'price-tag');
  const stepOf = (spans: WaterfallSpan[], byName = false) => rankLists([spans], byName).find((r) => r.name === 'price-tag')!.step;

  it('is a method with at least half of the own time', () => {
    const activation = (hook: number, label = 'binding') => {
      const act = s('activate', 0, 100, null, TAG);
      return [act, s('hook', 0, hook, act.id, { ...TAG, label })];
    };
    expect(stepOf(activation(50))).toEqual({ method: 'binding', ms: 50, calls: 1 });
    expect(stepOf(activation(50, 'bind'))).toEqual({ method: 'bind', ms: 50, calls: 1 });
    expect(stepOf(activation(49))).toBeUndefined();
    const act = s('activate', 0, 100, null, TAG);
    expect(stepOf([act, s('compile', 0, 90, act.id, TAG)])).toBeUndefined();
  });

  it('adds up all calls and leaves out updates and waiting', () => {
    const calls = [0, 100].flatMap((start, i) => {
      const tag = at(`aui-${i + 2}`, 'price-tag');
      return [s('hook', start, start + 40, null, { ...tag, label: 'binding', waiting: 10, ownUpdates: 5 })];
    });
    expect(stepOf(calls, true)).toEqual({ method: 'binding', ms: 50, calls: 2 });
    expect(rankLists([calls], true)[0].ids).toEqual(['aui-2', 'aui-3']);
  });

  const frame = (start: number, duration: number) => ({ start, duration, blocking: 0 });
  const update = (start: number, end: number, count: number) => s('update', start, end, null, { ...TAG, count });

  it('counts only the time inside the frame', () => {
    const spans = [s('activate', 0, 60, null, at('aui-1', 'app')), s('activate', 60, 200, null, TAG)];
    expect(mostTimeIn(frame(0, 100), { start: 0, end: 200, spans }, true)).toEqual({ key: 'name:app', name: 'app', ms: 60, count: 1 });
    expect(mostTimeIn(frame(100, 100), { start: 0, end: 200, spans }, false)).toEqual({ key: 'aui-2', name: 'price-tag', ms: 100, count: 1 });
  });

  it('does not place joined updates in a frame that holds only a part of the activity', () => {
    const joined = { start: 0, end: 500, spans: [update(1, 90, 3)] };
    expect(mostTimeIn(frame(0, 100), joined, true)).toBeNull();
    expect(mostTimeIn(frame(0, 100), { ...joined, end: 95 }, true)?.ms).toBe(89);
    expect(mostTimeIn(frame(0, 100), { ...joined, spans: [update(1, 90, 1)] }, true)?.ms).toBe(89);
  });

  it('places joined updates in the frame of a slow click whose request ends after it', () => {
    const clicked = (lastUpdate: number) => untilLastRow({ index: 0, trigger: { kind: 'event', text: 'click → load()' }, start: 1000, end: lastUpdate, spans: [s('request', 1001, 1700), update(1010, 1290, 200)] });
    expect(mostTimeIn(frame(999, 300), clicked(1290), true)).toMatchObject({ name: 'price-tag', ms: 280 });
    expect(mostTimeIn(frame(999, 300), clicked(1500), true)).toBeNull();
  });

  // binding() works for 100 ms and sets state; the component goes on updating, and all updates are one row where the first began
  const slowBinding = (updates: number, ownUpdates: number | undefined = 0.5) => {
    const act = s('activate', 0, 102, null, { ...TAG, ownUpdates });
    return [act, s('hook', 0, 100, act.id, { ...TAG, label: 'binding', ownUpdates }), update(1, 1 + updates, 4)];
  };

  it('gives a method the time that joined updates of its component only seem to take', () => {
    for (const updates of [5, 40, 60]) {
      const row = rankComponents([{ start: 0, end: 300, spans: slowBinding(updates) }], false)[0];
      expect([updates, row.own, row.step]).toEqual([updates, 101, { method: 'binding', ms: 99.5, calls: 1 }]);
    }
  });

  it('keeps the place of joined updates when nothing says how much ran in the method', () => {
    const row = rankComponents([{ start: 0, end: 300, spans: slowBinding(40).map(({ ownUpdates: _ownUpdates, ...span }) => span) }], false)[0];
    expect([row.own, row.step?.ms]).toEqual([62, 60]);
  });

  it('names no method with more than the own time', () => {
    const row = rankComponents([{ start: 0, end: 102, spans: slowBinding(60) }], false)[0];
    expect(row.step!.ms).toBeLessThanOrEqual(row.own);
  });

  it('keeps the time of a slow method in a frame when its component goes on updating after it', () => {
    for (const updates of [5, 40, 60]) {
      const spans = slowBinding(updates);
      for (const byName of [true, false]) expect([updates, mostTimeIn(frame(0, 120), { start: 0, end: 300, spans }, byName)?.ms]).toEqual([updates, 102]);
    }
  });

  it('names the method that took at least half of the time in the frame', () => {
    const tag = (hook: number, label = 'binding', kind: WaterfallSpan['kind'] = 'hook') => {
      const act = s('activate', 0, 100, null, TAG);
      return { start: 0, end: 100, spans: [act, s(kind, 0, hook, act.id, { ...TAG, label })] };
    };
    const stepIn = (activity: ReturnType<typeof tag>, duration = 120) => mostTimeIn(frame(0, duration), activity, true)?.step;
    expect(stepIn(tag(50))).toEqual({ method: 'binding', ms: 50 });
    expect(stepIn(tag(49.9))).toBeUndefined();
    expect(stepIn(tag(90, 'template', 'compile'))).toBeUndefined();
    expect(stepIn(tag(100), 60)).toEqual({ method: 'binding', ms: 60 });
  });

  it('adds up a method over the instances of a component', () => {
    const spans = [0, 50].flatMap((start, i) => {
      const act = s('activate', start, start + 50, null, at(`aui-${i + 2}`, 'price-tag'));
      return [act, s('hook', start, start + 40, act.id, { ...at(`aui-${i + 2}`, 'price-tag'), label: 'binding' })];
    });
    expect(mostTimeIn(frame(0, 100), { start: 0, end: 100, spans }, true)).toEqual({ key: 'name:price-tag', name: 'price-tag', ms: 100, count: 2, step: { method: 'binding', ms: 80 } });
  });

  it('names a slow method in a frame however long joined updates of its component took', () => {
    for (const updates of [5, 40, 60]) {
      expect([updates, mostTimeIn(frame(0, 120), { start: 0, end: 300, spans: slowBinding(updates) }, true)?.step]).toEqual([updates, { method: 'binding', ms: 99.5 }]);
      expect([updates, mostTimeIn(frame(0, 120), { start: 0, end: 102, spans: slowBinding(updates) }, true)?.step]).toEqual([updates, { method: 'binding', ms: 99.5 }]);
    }
  });

  it('gives a component no time of another whose joined updates began in its method', () => {
    const other = s('update', 1, 41, null, { ...at('aui-3', 'other'), count: 4 });
    const [act, hook] = slowBinding(0);
    expect(mostTimeIn(frame(0, 120), { start: 0, end: 300, spans: [act, hook, other] }, true)).toMatchObject({ name: 'price-tag', ms: 62 });
  });
});

describe('waitedFor', () => {
  const hook = (waiting?: number) => s('router-hook', 0, 2000, null, { componentId: 'aui-1', name: 'user-detail', label: 'loading', ...(waiting ? { waiting } : {}) });
  const req = (owner: WaterfallSpan, start: number, end: number, how: 'in' | 'probably' = 'in', url = 'x') => s('request', start, end, owner.id, { label: `GET ${url}`, request: { method: 'GET', url, via: 'fetch', endsAt: 'response-end', by: { spanId: owner.id, how } } });

  it('lists the requests the span started that were open while it waited, longest overlap first', () => {
    const h = hook(1900);
    const short = req(h, 50, 500, 'in', 'short');
    const long = req(h, 10, 2000, 'in', 'long');
    expect(waitedFor(h, [h, short, long]).map((w) => [w.request.label, w.overlap])).toEqual([
      ['GET long', 1900],
      ['GET short', 400],
    ]);
  });

  it('skips requests that ended before the wait began, probably started ones and spans without waiting', () => {
    const h = hook(1000);
    expect(waitedFor(h, [h, req(h, 10, 900), req(h, 10, 2000, 'probably')])).toEqual([]);
    const busy = hook();
    expect(waitedFor(busy, [busy, req(busy, 10, 2000)])).toEqual([]);
  });

  it('counts the requests each component waited for in Ranked', () => {
    const h = hook(1000);
    expect(rankActivity([h, req(h, 10, 2000), req(h, 10, 900), req(h, 10, 2000, 'probably')]).map((r) => [r.requests, r.waitsFor])).toEqual([[3, 1]]);
  });
});
