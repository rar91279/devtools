import { afterEach, beforeEach, describe, expect, it, jest, mock } from 'bun:test';
import './setup';
import { createWatchKeeper, REFRESH_MS, RETRY_MS, type FrameTree } from '@/devtools/watch-keeper';
import { RESTORE_MS } from '@/shared/selection-path';
import type { ComponentNode } from '@/shared/types';

const node = (componentId: string, name: string, children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
const page = (document: number, ...children: ComponentNode[]): FrameTree => ({ document, apps: [node(`d${document}-app`, 'app', children)] });
const LOG = { log: true, break: false };
const BOTH = { log: true, break: true };
const OFF = { log: false, break: false };
const FRAME = 'http://localhost/frame.html';

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const pass = async (ms: number) => {
  for (let done = 0; done < ms; done += 50) {
    jest.advanceTimersByTime(50);
    await flush();
  }
};

describe('watch keeper', () => {
  let trees: Record<string, FrameTree | null | undefined>;
  let origin: string | null;
  let setWatch: ReturnType<typeof mock>;
  let installIn: ReturnType<typeof mock>;
  let onRestored: ReturnType<typeof mock>;
  let readTree: ReturnType<typeof mock>;
  let keeper: ReturnType<typeof createWatchKeeper>;

  beforeEach(() => {
    jest.useFakeTimers();
    trees = { '': page(1, node('old', 'counter')) };
    origin = 'http://localhost';
    setWatch = mock(async (_frame: unknown, _id: unknown, _path: unknown, state: unknown) => state);
    installIn = mock();
    onRestored = mock();
    readTree = mock(async (frame: string | null) => trees[frame ?? '']);
    keeper = createWatchKeeper({ readTree: readTree as any, setWatch: setWatch as any, installIn, onRestored, readOrigin: async () => origin });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const watch = (componentId = 'old', path: string | string[] = 'value', state = BOTH, frameURL: string | null = null) => keeper.report({ frameURL, componentId, path, state });
  const reload = async (next: FrameTree | null | undefined) => {
    trees[''] = next;
    keeper.reloaded();
    await flush();
  };

  it('sets log and pause again once on the component at the same path', async () => {
    await watch();
    await reload(page(2, node('new', 'counter')));
    await pass(RESTORE_MS);
    expect(setWatch.mock.calls).toEqual([[null, 'new', 'value', BOTH]]);
    expect(onRestored.mock.calls).toEqual([[null, 'new']]);
  });

  describe('of services', () => {
    const LAZY = { error: 'not-instantiated' };

    it('sets a watch of the root container again once the service exists', async () => {
      await watch('service#root:0#SessionStore', 'user', LOG);
      setWatch.mockResolvedValue(LAZY);
      await reload(page(2));
      await pass(2000);
      expect(onRestored).not.toHaveBeenCalled();
      setWatch.mockImplementation(async (_frame: unknown, _id: unknown, _path: unknown, state: unknown) => state);
      await pass(1000);
      const calls = setWatch.mock.calls.length;
      expect(setWatch.mock.calls.at(-1)).toEqual([null, 'service#root:0#SessionStore', 'user', LOG]);
      await pass(RESTORE_MS);
      expect(setWatch).toHaveBeenCalledTimes(calls);
      expect(onRestored).toHaveBeenCalledTimes(1);
      await reload(page(3));
      expect(onRestored).toHaveBeenCalledTimes(2);
    });

    it('drops a watch of a service that is created after 5 seconds', async () => {
      await watch('service#root:0#SessionStore', 'user', LOG);
      setWatch.mockResolvedValue(LAZY);
      await reload(page(2));
      await pass(RESTORE_MS);
      const calls = setWatch.mock.calls.length;
      setWatch.mockResolvedValue(LOG);
      await pass(RESTORE_MS);
      expect(setWatch).toHaveBeenCalledTimes(calls);
      await reload(page(3));
      expect(setWatch).toHaveBeenCalledTimes(calls);
    });

    it('finds the container of a component by its path, and keeps a # in the name', async () => {
      await watch('service#old#Store#2', ['user', 'name'], LOG);
      await reload(page(2, node('new', 'counter')));
      expect(setWatch.mock.calls).toEqual([[null, 'service#new#Store#2', ['user', 'name'], LOG]]);
      expect(onRestored.mock.calls).toEqual([[null, 'service#new#Store#2']]);
    });

    it('forgets a watch when the owner of the container goes, and not when another component does', async () => {
      await watch('service#old#Store', 'user', LOG);
      await watch('service#root:0#Store', 'user', LOG);
      keeper.treeChanged(null, ['old']);
      await reload(page(2, node('new', 'counter')));
      expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['service#root:0#Store']);
    });

    it('keeps the same property of two services, two containers and a component apart', async () => {
      const ids = ['service#root:0#A', 'service#root:0#B', 'service#root:1#A', 'service#old#A', 'old'];
      for (const id of ids) await watch(id, 'user', LOG);
      await watch('service#root:0#B', 'user', OFF);
      await reload(page(2, node('new', 'counter')));
      expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['service#root:0#A', 'service#root:1#A', 'service#new#A', 'new']);
    });

    it('replaces a watch that is still looked for', async () => {
      await watch('service#root:0#A', 'user', LOG);
      await watch('service#root:0#B', 'user', LOG);
      setWatch.mockResolvedValue(LAZY);
      await reload(page(2));
      await watch('service#root:0#A', 'user', BOTH);
      setWatch.mockClear();
      await pass(1000);
      expect(new Set(setWatch.mock.calls.map((call) => call[1]))).toEqual(new Set(['service#root:0#B']));
    });
  });

  it('comes back after every further reload', async () => {
    await watch('old', ['user', 'name'], LOG);
    await reload(page(2, node('b', 'counter')));
    await pass(RESTORE_MS);
    await reload(page(3, node('c', 'counter')));
    expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['b', 'c']);
    expect(setWatch.mock.calls[1]).toEqual([null, 'c', ['user', 'name'], LOG]);
  });

  it('waits for the hook, the component and its observer', async () => {
    await watch();
    await reload(null);
    await pass(300);
    trees[''] = page(2);
    await pass(300);
    expect(setWatch).not.toHaveBeenCalled();
    setWatch.mockResolvedValueOnce({ error: 'value is not observed yet' });
    trees[''] = page(2, node('new', 'counter'));
    await pass(RETRY_MS);
    expect(onRestored).not.toHaveBeenCalled();
    await pass(800);
    expect(setWatch).toHaveBeenCalledTimes(2);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(installIn).not.toHaveBeenCalled();
  });

  it('drops a component that is not there within 5 seconds, also for a later tree and reload', async () => {
    await watch();
    await reload(page(2));
    await pass(RESTORE_MS);
    trees[''] = page(2, node('late', 'counter'));
    await pass(RESTORE_MS);
    await reload(page(3, node('new', 'counter')));
    await pass(RESTORE_MS);
    expect(setWatch).not.toHaveBeenCalled();
  });

  it('waits longer after each miss, up to one second', async () => {
    await watch();
    readTree.mockClear();
    const start = Date.now();
    const reads: number[] = [];
    readTree.mockImplementation(async () => {
      reads.push(Date.now() - start);
      return page(2);
    });
    await reload(page(2));
    await pass(RESTORE_MS + REFRESH_MS);
    expect(reads).toEqual([0, 100, 300, 700, 1500, 2500, 3500, 4500]);
  });

  it('forgets a component that was removed before the reload', async () => {
    await watch();
    keeper.treeChanged(null, ['old']);
    await reload(page(2, node('new', 'counter')));
    await pass(RESTORE_MS);
    expect(setWatch).not.toHaveBeenCalled();
  });

  it('forgets a component that went while nothing was streamed', async () => {
    await watch();
    trees[''] = page(1);
    await keeper.refresh();
    await reload(page(2, node('new', 'counter')));
    expect(setWatch).not.toHaveBeenCalled();
  });

  it('forgets a watch that was turned off or stopped by a replaced parent, and keeps the others', async () => {
    await watch('old', 'value');
    await watch('old', 'label', LOG);
    await watch('old', ['user', 'name']);
    await watch('old', 'value', OFF);
    keeper.stopped(null, { componentId: 'old', path: ['user', 'name'], segment: 'user' });
    await reload(page(2, node('new', 'counter')));
    expect(setWatch.mock.calls).toEqual([[null, 'new', 'label', LOG]]);
  });

  it('follows the position among same-name siblings, with one tree read per second', async () => {
    await watch();
    readTree.mockClear();
    trees[''] = page(1, node('first', 'counter'), node('old', 'counter'));
    keeper.treeChanged(null, []);
    keeper.treeChanged(null, []);
    await pass(REFRESH_MS);
    expect(readTree).toHaveBeenCalledTimes(1);
    await reload(page(2, node('n1', 'counter'), node('n2', 'counter')));
    expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['n2']);
  });

  it('keeps a watch over a refresh whose tree read fails', async () => {
    await watch();
    trees[''] = { document: 1 };
    await keeper.refresh();
    await reload(page(2, node('new', 'counter')));
    expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['new']);
  });

  it('keeps a watch reported while the tree read fails, and learns its path a second later', async () => {
    const readable = trees[''];
    trees[''] = { document: 1 };
    await watch();
    trees[''] = readable;
    await pass(REFRESH_MS);
    await reload(page(2, node('new', 'counter')));
    expect(setWatch.mock.calls).toEqual([[null, 'new', 'value', BOTH]]);
  });

  it('keeps the known path when a watch changes while the tree read fails', async () => {
    await watch();
    trees[''] = { document: 1 };
    await watch('old', 'value', LOG);
    await reload(page(2, node('new', 'counter')));
    expect(setWatch.mock.calls).toEqual([[null, 'new', 'value', LOG]]);
  });

  it('reads no tree on tree changes without a watch', async () => {
    keeper.treeChanged(null, []);
    await keeper.refresh();
    await pass(REFRESH_MS);
    expect(readTree).not.toHaveBeenCalled();
  });

  it('keeps the watch when a refresh already reads the next document', async () => {
    await watch();
    trees[''] = page(2);
    await keeper.refresh();
    await reload(page(2, node('new', 'counter')));
    expect(setWatch).toHaveBeenCalledTimes(1);
  });

  it('ends all watches on another origin, also after going back', async () => {
    await watch();
    origin = 'http://other';
    await reload(page(2, node('x', 'counter')));
    await pass(RESTORE_MS);
    origin = 'http://localhost';
    await reload(page(3, node('new', 'counter')));
    await pass(RESTORE_MS);
    expect(setWatch).not.toHaveBeenCalled();
  });

  it('sets nothing while the origin is unknown', async () => {
    await watch();
    origin = null;
    await reload(page(2, node('new', 'counter')));
    await pass(300);
    expect(setWatch).not.toHaveBeenCalled();
    origin = 'http://localhost';
    await pass(RETRY_MS);
    expect(setWatch).toHaveBeenCalledTimes(1);
  });

  it('lets a choice made on the new page win over the kept one', async () => {
    await watch();
    setWatch.mockResolvedValue({ error: 'value is not observed yet' });
    await reload(page(2, node('new', 'counter')));
    await watch('new', 'value', OFF);
    setWatch.mockClear();
    await pass(RESTORE_MS);
    expect(setWatch).not.toHaveBeenCalled();
  });

  it('keeps a watch the page accepted after the deadline', async () => {
    await watch();
    let accept: (state: unknown) => void = () => undefined;
    setWatch.mockImplementationOnce(() => new Promise((resolve) => (accept = resolve)));
    await reload(page(2, node('b', 'counter')));
    await pass(RESTORE_MS);
    accept(BOTH);
    await flush();
    await reload(page(3, node('c', 'counter')));
    expect(setWatch.mock.calls.map((call) => call[1])).toEqual(['b', 'c']);
  });

  it('installs the hook once in an iframe with a watch', async () => {
    trees[FRAME] = page(1, node('old', 'counter'));
    await watch('old', 'value', LOG, FRAME);
    trees[FRAME] = undefined;
    await reload(page(2));
    await pass(200);
    expect(installIn).not.toHaveBeenCalled();
    trees[FRAME] = null;
    await pass(300);
    expect(installIn.mock.calls).toEqual([[FRAME]]);
    trees[FRAME] = page(2, node('new', 'counter'));
    await pass(400);
    expect(setWatch.mock.calls).toEqual([[FRAME, 'new', 'value', LOG]]);
  });

  it('drops the watches of an iframe that loaded alone', async () => {
    trees[FRAME] = page(1, node('old', 'counter'));
    await watch('old', 'value', LOG, FRAME);
    trees[FRAME] = page(2, node('old', 'counter'));
    keeper.treeChanged(FRAME, []);
    await pass(REFRESH_MS);
    await reload(page(2));
    await pass(300);
    expect(setWatch).not.toHaveBeenCalled();
  });
});
