import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { Announcer } from '@/sidebar/announcer';

describe('Announcer', () => {
  let announcer: Announcer;

  beforeEach(() => {
    jest.useFakeTimers();
    announcer = new Announcer();
  });

  afterEach(() => {
    announcer.dispose();
    jest.useRealTimers();
  });

  it('announces immediately', () => {
    announcer.announce('Theme set to dark');
    expect(announcer.message).toBe('Theme set to dark');
  });

  it('changes the text at most once per 2s for tree refreshes', () => {
    const seen: string[] = [];
    const record = () => seen[seen.length - 1] !== announcer.message && seen.push(announcer.message);

    announcer.announceThrottled('Component tree updated, 1 components');
    record();
    jest.advanceTimersByTime(500);
    announcer.announceThrottled('Component tree updated, 2 components');
    record();
    jest.advanceTimersByTime(500);
    announcer.announceThrottled('Component tree updated, 3 components');
    record();
    jest.advanceTimersByTime(900);
    record();
    expect(seen).toEqual(['Component tree updated, 1 components']);

    jest.advanceTimersByTime(100);
    expect(announcer.message).toBe('Component tree updated, 3 components');
  });

  it('keeps an immediate announcement for the throttle window', () => {
    announcer.announce('Aurelia 2 app detected');
    jest.advanceTimersByTime(1);
    announcer.announceThrottled('Component tree updated, 3 components');
    expect(announcer.message).toBe('Aurelia 2 app detected');

    jest.advanceTimersByTime(1998);
    expect(announcer.message).toBe('Aurelia 2 app detected');
    jest.advanceTimersByTime(1);
    expect(announcer.message).toBe('Component tree updated, 3 components');
  });

  it('dispose cancels a pending announcement', () => {
    announcer.announceThrottled('a');
    announcer.announceThrottled('b');
    announcer.dispose();
    jest.advanceTimersByTime(5000);
    expect(announcer.message).toBe('a');
  });
});
