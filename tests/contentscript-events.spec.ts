import { describe, it, expect, beforeAll, beforeEach, spyOn } from 'bun:test';
import { importFresh } from './helpers';
import './setup';

const listeners: Record<string, (event: any) => void> = {};

const batch = { source: 'aurelia-devtools-hook', v: 1, events: [{ kind: 'tree-changed', seq: 1, t: 0, payload: {} }], dropped: 0 };

describe('contentscript hook batch forwarder', () => {
  beforeAll(async () => {
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      listeners[type] = fn;
    }) as any);
    await importFresh('@/contentscript/contentscript.ts');
    add.mockRestore();
  });

  beforeEach(() => {
    (chrome.runtime.sendMessage as any).mockClear();
  });

  const sent = () => (chrome.runtime.sendMessage as any).mock.calls.map((c: any[]) => c[0]);

  it('forwards a hook batch from the same window unchanged', () => {
    listeners.message({ source: window, data: batch });

    expect(sent()).toEqual([{ type: 'au-devtools:events', batch }]);
    expect(sent()[0].batch).toBe(batch);
  });

  it.each([
    ['a wrong source', { source: window, data: { ...batch, source: 'other' } }],
    ['a wrong v', { source: window, data: { ...batch, v: 2 } }],
    ['a missing events array', { source: window, data: { ...batch, events: undefined } }],
    ['another window', { source: {}, data: batch }],
    ['no data', { source: window, data: null }],
  ])('ignores %s', (_label, event) => {
    listeners.message(event);

    expect(sent()).toEqual([]);
  });

  it('relays the DevTools-closed message to the page', async () => {
    const { ChromeTest } = await import('./setup');
    const post = spyOn(window, 'postMessage').mockImplementation((() => undefined) as any);
    ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:devtools-closed' }, {});
    ChromeTest.triggerRuntimeMessage({ type: 'something-else' }, {});
    // runtime listeners of content scripts other files imported (the pre-hook bridge) post too
    const ours = (post.mock.calls as any[]).filter(([message]) => message?.source === 'aurelia-devtools-content');
    expect(ours).toEqual([[{ source: 'aurelia-devtools-content', type: 'devtools-closed' }, '*']]);
    post.mockRestore();
  });

  it('has no aurelia-devtools CustomEvent forwarders', () => {
    expect(listeners['aurelia-devtools:tree-change']).toBeUndefined();
    expect(listeners['aurelia-devtools:property-change']).toBeUndefined();
  });
});
