import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

const CALLS = 20000;
const RUNS = 15;
const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.CAUSES_BENCH)('update causes bench (CAUSES_BENCH=1)', () => {
  it('times one event dispatch and one binding write', async () => {
    const hooks: any = install({}).hooks;
    const fixture = createFixture('<button class="save" click.trigger="save()">${count}</button>', class { count = 0; save() {} }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const controller = (fixture.appHost as any).$au['au:resource:custom-element'];
    (fixture.appHost as any).$aurelia = { root: { controller }, container: fixture.container };
    const listener = controller.bindings.find((b: any) => typeof b.handleEvent === 'function');
    const write = controller.bindings.find((b: any) => typeof b.updateTarget === 'function');
    const event = { type: 'click' };
    const time = (call: (i: number) => void) => {
      const once = () => {
        const start = performance.now();
        for (let i = 0; i < CALLS; i++) call(i);
        return ((performance.now() - start) * 1000) / CALLS;
      };
      once();
      return `${median(Array.from({ length: RUNS }, once)).toFixed(3)} µs`;
    };
    const report = (name: string) => console.log(`CAUSES_BENCH ${name}: event ${time(() => listener.handleEvent(event))}, write ${time((i) => write.updateTarget(i))}`);

    // patches are installed for good, so "off" is measured with them in place
    hooks.enableUpdateHighlight(true, false);
    hooks.configureTimeline({ recording: true });
    hooks.configureTimeline({ recording: false });
    hooks.enableUpdateHighlight(false);
    report('nothing records');
    hooks.enableUpdateHighlight(true, false);
    report('Track updates on');
    hooks.configureTimeline({ recording: true });
    report('Track updates on, Timeline on');
    hooks.enableUpdateHighlight(false);
    report('Timeline on');
    hooks.configureTimeline({ recording: false });
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window as any }));
    report('DevTools closed');
    expect(hooks.getUpdateCounts()).toEqual({});
    await fixture.stop(true);
  }, 120000);
});
