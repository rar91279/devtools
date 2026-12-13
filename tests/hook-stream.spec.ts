import { describe, it, expect, beforeEach, afterEach, jest, mock } from 'bun:test';
import { createStream } from '@/hook/stream';
import type { HookBatchMessage } from '@/shared/types';

function makeStream(cap?: number) {
  const post = mock((_batch: HookBatchMessage) => undefined);
  const stream = createStream({ post, now: () => 1, setTimeout, clearTimeout, cap });
  return { post, stream, batches: () => post.mock.calls.map(([b]) => b) };
}

describe('hook stream', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('posts one batch 100 ms after the first emit', () => {
    const { post, stream, batches } = makeStream();
    stream.setStreaming(true);
    stream.emit('tree-changed', { a: 1 });

    jest.advanceTimersByTime(99);
    expect(post).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);

    expect(batches()).toEqual([{
      source: 'aurelia-devtools-hook',
      v: 1,
      events: [{ kind: 'tree-changed', seq: 1, t: 1, payload: { a: 1 } }],
      dropped: 0,
    }]);
  });

  it('flushes without waiting for the timer when 50 events are queued', () => {
    const { stream, batches } = makeStream();
    stream.setStreaming(true);
    for (let i = 0; i < 50; i++) stream.emit('timeline', i);
    jest.advanceTimersByTime(0);

    expect(batches()).toHaveLength(1);
    expect(batches()[0].events).toHaveLength(50);
  });

  it('increases seq by one per event and never resets it', () => {
    const { stream, batches } = makeStream();
    stream.setStreaming(true);
    stream.emit('timeline', 1);
    stream.emit('timeline', 2);
    jest.advanceTimersByTime(100);
    stream.setStreaming(false);
    stream.setStreaming(true);
    stream.emit('timeline', 3);
    jest.advanceTimersByTime(100);

    expect(batches().flatMap((b) => b.events.map((e) => e.seq))).toEqual([1, 2, 3]);
  });

  it('drops the oldest of 501 events emitted before a flush can run', () => {
    const { stream, batches } = makeStream();
    stream.setStreaming(true);
    for (let i = 0; i < 501; i++) stream.emit('timeline', i);
    jest.advanceTimersByTime(1000);

    const all = batches();
    expect(all[0].dropped).toBe(1);
    expect(all[0].events[0].payload).toBe(1);
    expect(all.every((b) => b.events.length <= 50)).toBe(true);
    expect(all.slice(1).every((b) => b.dropped === 0)).toBe(true);
    expect(all.reduce((n, b) => n + b.events.length, 0)).toBe(500);
  });

  it('counts drops when the queue overflows before a flush', () => {
    const { stream, batches } = makeStream(3);
    stream.setStreaming(true);
    for (let i = 0; i < 4; i++) stream.emit('timeline', i);
    jest.advanceTimersByTime(100);
    stream.emit('timeline', 9);
    jest.advanceTimersByTime(100);

    const [first, second] = batches();
    expect(first.events.map((e) => e.payload)).toEqual([1, 2, 3]);
    expect(first.dropped).toBe(1);
    expect(second.dropped).toBe(0);
  });

  it('neither queues nor posts while off', () => {
    const { post, stream } = makeStream();
    stream.emit('timeline', 1);
    stream.setStreaming(true);
    jest.advanceTimersByTime(1000);

    expect(post).not.toHaveBeenCalled();
    expect(stream.isStreaming()).toBe(true);
  });

  it('clears the queue and the timer when turned off', () => {
    const { post, stream } = makeStream();
    stream.setStreaming(true);
    stream.emit('timeline', 1);
    stream.setStreaming(false);
    jest.advanceTimersByTime(1000);
    stream.setStreaming(true);
    jest.advanceTimersByTime(1000);

    expect(post).not.toHaveBeenCalled();
  });

  it('keeps an explicit event time', () => {
    const { stream, batches } = makeStream();
    stream.setStreaming(true);
    stream.emit('navigation', { a: 1 }, 42);
    jest.advanceTimersByTime(100);
    expect(batches()[0].events[0]).toMatchObject({ kind: 'navigation', t: 42 });
  });

  it('keeps flushing and reports the lost batch as dropped when a post throws', () => {
    const { post, stream, batches } = makeStream();
    post.mockImplementationOnce(() => {
      throw new Error('DataCloneError');
    });
    stream.setStreaming(true);
    for (let i = 0; i < 53; i++) stream.emit('timeline', i);
    jest.advanceTimersByTime(0);
    jest.advanceTimersByTime(100);

    expect(post).toHaveBeenCalledTimes(2);
    expect(batches()[1].events.map((e) => e.payload)).toEqual([50, 51, 52]);
    expect(batches()[1].dropped).toBe(50);
  });
});
