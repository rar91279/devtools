import { describe, it, expect, mock } from 'bun:test';
import { followContentHeight } from '@/devtools/pane-height';

type Callback = (entries: { contentRect: { height: number } }[]) => void;

function setup() {
  const observers: { callback: Callback; targets: unknown[] }[] = [];
  class FakeObserver {
    targets: unknown[] = [];
    constructor(callback: Callback) {
      observers.push({ callback, targets: this.targets });
    }
    observe(target: unknown) {
      this.targets.push(target);
    }
  }
  const root = { ownerDocument: { defaultView: { ResizeObserver: FakeObserver } } };
  const pane = { setHeight: mock((_height: string) => undefined) };
  const report = (height: number) => observers[0].callback([{ contentRect: { height } }]);
  return { root, pane, observers, report };
}

describe('followContentHeight', () => {
  it('observes the root with its own window ResizeObserver, once per root', () => {
    const { root, pane, observers } = setup();
    followContentHeight(pane, root as unknown as Element);
    followContentHeight(pane, root as unknown as Element);
    expect(observers).toHaveLength(1);
    expect(observers[0].targets[0] === root).toBe(true);
  });

  it('keeps a short pane at 200 px and caps a tall one at the DevTools window height', () => {
    const { root, pane, report } = setup();
    followContentHeight(pane, root as unknown as Element);
    report(80);
    report(640.4);
    expect(pane.setHeight.mock.calls.map(([height]) => height)).toEqual(['min(200px, 100vh)', 'min(641px, 100vh)']);
  });

  it('skips repeated heights and changes below 4 px, so it never loops', () => {
    const { root, pane, report } = setup();
    followContentHeight(pane, root as unknown as Element);
    report(80);
    report(150);
    report(300);
    report(300);
    report(302);
    expect(pane.setHeight).toHaveBeenCalledTimes(2);
  });
});
