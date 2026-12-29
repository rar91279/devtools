import { describe, it, expect, mock } from 'bun:test';
import {
  componentLabel,
  createPerformanceTrack,
  eventLabel,
  messageLabel,
  routerLabel,
  storeLabel,
} from '@/hook/performance-track';

function perfSpy() {
  const calls: string[] = [];
  const perf = {
    measure: mock((name: string, _options?: any) => {
      calls.push(`measure:${name}`);
      return undefined as any;
    }),
    clearMeasures: mock((name?: string) => {
      calls.push(`clear:${name}`);
    }),
    now: mock(() => 42),
  };
  return { perf, calls };
}

describe('performance track emitter', () => {
  it('measures with numeric times and a devtools track entry detail', () => {
    const { perf } = perfSpy();
    const track = createPerformanceTrack({ perf });
    track.span('Events', 'click → increment()', 10, 12.5, {
      color: 'primary',
      tooltip: 'click on button.increment',
      properties: { target: 'button.increment', handler: 'increment()', component: 'counter' },
    });
    expect(perf.measure).toHaveBeenCalledTimes(1);
    expect(perf.measure.mock.calls[0]).toEqual([
      'click → increment()',
      {
        start: 10,
        end: 12.5,
        detail: {
          devtools: {
            dataType: 'track-entry',
            trackGroup: 'Aurelia',
            track: 'Events',
            color: 'primary',
            tooltipText: 'click on button.increment',
            properties: [
              ['target', 'button.increment'],
              ['handler', 'increment()'],
              ['component', 'counter'],
            ],
          },
        },
      },
    ]);
  });

  it('clears the measure right after creating it', () => {
    const { perf, calls } = perfSpy();
    createPerformanceTrack({ perf }).span('Messages', 'counter:changed', 5, 5, { color: 'tertiary-light', tooltip: 't', properties: {} });
    expect(calls).toEqual(['measure:counter:changed', 'clear:counter:changed']);
  });

  it('swallows a throwing measure', () => {
    const { perf } = perfSpy();
    perf.measure.mockImplementation(() => {
      throw new Error('boom');
    });
    const track = createPerformanceTrack({ perf });
    expect(() => track.span('Store', 'increment', 1, 2, { color: 'tertiary', tooltip: 't', properties: {} })).not.toThrow();
  });

  it('starts off and reads the injected clock', () => {
    const track = createPerformanceTrack({ perf: perfSpy().perf });
    expect(track.on).toBe(false);
    expect(track.now()).toBe(42);
  });
});

describe('performance track labels', () => {
  it('leads events with the type and cuts them to 60 characters', () => {
    expect(eventLabel('click', 'increment()')).toBe('click → increment()');
    const long = eventLabel('click', 'a'.repeat(100));
    expect(long).toHaveLength(60);
    expect(long.startsWith('click → aaa')).toBe(true);
  });

  it('names a dispatched action as the Timeline does, before the cut', () => {
    for (const handler of ["{'type':'increment'}", "dispatch({ type: 'increment' })", "{'product':item.product,'amount':1,'note':'a longer text','type':'increment'}"])
      expect(eventLabel('click', handler)).toBe('click → dispatch increment');
    expect(eventLabel('click', "{'type':kind}")).toBe("click → {'type':kind}");
    expect(eventLabel('click', `{'type':'${'a'.repeat(100)}'}`)).toHaveLength(60);
  });

  it('leads components with the name', () => {
    expect(componentLabel('counter', 'activate')).toBe('counter activate');
    expect(componentLabel('counter', 'deactivate')).toBe('counter deactivate');
  });

  it('labels routes with one leading slash and marks failures', () => {
    expect(routerLabel('about', false)).toBe('/about');
    expect(routerLabel('/about', false)).toBe('/about');
    expect(routerLabel('users/fail', true)).toBe('/users/fail ✕');
  });

  it('labels store actions by type', () => {
    expect(storeLabel({ type: 'increment', value: 5 })).toBe('increment');
    expect(storeLabel('reset')).toBe('reset');
    expect(storeLabel(function increment() {})).toBe('increment');
  });

  it('labels messages by channel or class name', () => {
    expect(messageLabel('counter:changed')).toBe('counter:changed');
    class UserSaved {}
    expect(messageLabel(new UserSaved())).toBe('UserSaved');
  });
});
