import { describe, it, expect, jest, afterEach } from 'bun:test';
import { createFixture, setPlatform } from '@aurelia/testing';
import { BrowserPlatform } from '@aurelia/platform-browser';
import { tasksSettled } from '@aurelia/runtime';
import { MarkedText } from '@/sidebar/components/marked-text';
import { textMatcher } from '@/sidebar/text-match';
import { TYPING_PAUSE_MS, TypingPause } from '@/sidebar/typing-pause';

setPlatform(new BrowserPlatform(window as any));

describe('marked-text', () => {
  it('marks the matched part and follows the text and the filter', async () => {
    const { appHost, component, startPromise, stop } = createFixture('<span marked-text="text.bind: name; by.bind: by"></span>', class { name = 'user <b>card</b>'; by = textMatcher('CARD', false); }, [MarkedText]);
    await startPromise;
    const span = appHost.querySelector('span')!;
    expect([span.textContent, span.querySelector('mark')!.textContent, span.querySelector('b') === null]).toEqual(['user <b>card</b>', 'card', true]);
    component.by = textMatcher('^us.r', true);
    await tasksSettled();
    expect(span.querySelector('mark')!.textContent).toBe('user');
    component.name = 'other';
    await tasksSettled();
    expect(span.innerHTML).toBe('other');
    component.by = textMatcher('', false);
    await tasksSettled();
    expect(span.innerHTML).toBe('other');
    await stop(true);
  });
});

describe('TypingPause', () => {
  afterEach(() => void jest.useRealTimers());

  it('applies the last text after the pause, a cleared one at once, and nothing after cancel', () => {
    jest.useFakeTimers();
    const seen: string[] = [];
    const typing = new TypingPause((text) => seen.push(text));
    typing.run('a');
    typing.run(' ab ');
    jest.advanceTimersByTime(TYPING_PAUSE_MS - 1);
    expect(seen).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(seen).toEqual(['ab']);
    typing.run('abc');
    typing.run('');
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(seen).toEqual(['ab', '']);
    typing.run('x');
    typing.cancel();
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(seen).toEqual(['ab', '']);
    expect(typing.flush()).toBe(false);
    typing.run(' y ');
    expect([typing.flush(), typing.flush()]).toEqual([true, false]);
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(seen).toEqual(['ab', '', 'y']);
  });
});
