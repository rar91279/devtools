import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { DetectionStatus } from '@/sidebar/detection-status';

const snapshot = (extra: Record<string, unknown>) =>
  ({ state: null, version: null, hasPreHook: false, earlyEvents: { count: 0, dropped: 0 }, ...extra }) as any;

describe('DetectionStatus', () => {
  let status: DetectionStatus;

  beforeEach(() => {
    jest.useFakeTimers();
    status = new DetectionStatus();
  });

  afterEach(() => {
    status.stop();
    jest.useRealTimers();
  });

  it('maps the page state', () => {
    status.update(snapshot({ state: 'detected', version: 1 }));
    expect(status.state).toBe('detected');
    expect(status.version).toBe(1);
    expect(status.isDetected).toBe(true);

    status.update(snapshot({ state: 'disabled', version: 2 }));
    expect(status.state).toBe('disabled');
    expect(status.version).toBeNull();

    status.update(snapshot({ state: null }));
    expect(status.state).toBe('checking');
  });

  describe('Older inspector notice', () => {
    it('flags a detected page whose hook holds true or another stamp', () => {
      status.update(snapshot({ state: 'detected', version: 2, hookBuild: true }));
      expect(status.staleHook).toBe(true);
      status.update(snapshot({ state: 'detected', version: 1, hookBuild: 'older01' }));
      expect(status.staleHook).toBe(true);
    });

    it('Same build, no notice', () => {
      status.update(snapshot({ state: 'detected', version: 2, hookBuild: __HOOK_BUILD__ }));
      expect(status.staleHook).toBe(false);
      status.update(snapshot({ state: 'detected', version: 2, hookBuild: null }));
      expect(status.staleHook).toBe(false);
    });

    it('No notice while not detected', () => {
      status.update(snapshot({ state: 'not-found', hookBuild: true }));
      expect(status.staleHook).toBe(false);
      status.update(snapshot({ state: 'detected', version: 2, hookBuild: true }));
      status.invalidated = true;
      expect(status.staleHook).toBe(false);
    });
  });

  it('picks exactly one notice by precedence', () => {
    status.checkingDelayElapsed = true;
    status.update(snapshot({ state: 'disabled', hasPreHook: false }));
    expect(status.notice).toBe('disabled');

    status.update(snapshot({ state: 'detected', version: 2, hasPreHook: false }));
    expect(status.notice).toBeNull();

    status.update(snapshot({ state: 'not-found', hasPreHook: false }));
    expect(status.notice).toBe('not-found-reload');

    status.update(snapshot({ state: 'not-found', hasPreHook: true }));
    expect(status.notice).toBe('not-found');

    status.update(snapshot({ state: null }));
    jest.advanceTimersByTime(300);
    expect(status.notice).toBe('detecting');

    status.invalidated = true;
    expect(status.notice).toBe('invalidated');
    expect(status.isDetected).toBe(false);
  });

  it('shows the detecting notice only after 300ms', () => {
    status.start();
    jest.advanceTimersByTime(299);
    expect(status.notice).toBeNull();
    jest.advanceTimersByTime(1);
    expect(status.notice).toBe('detecting');
  });

  it('never shows the detecting notice when detection is fast', () => {
    status.start();
    jest.advanceTimersByTime(100);
    status.update(snapshot({ state: 'detected', version: 2 }));
    jest.advanceTimersByTime(400);
    expect(status.notice).toBeNull();
    expect(status.checkingDelayElapsed).toBe(false);
  });

  it('restarts the 300ms delay every time the state goes back to checking', () => {
    status.start();
    for (let navigation = 0; navigation < 3; navigation++) {
      status.update(snapshot({ state: navigation % 2 ? 'not-found' : 'detected', version: 2 }));
      jest.advanceTimersByTime(1000);
      status.update(snapshot({ state: null }));
      jest.advanceTimersByTime(299);
      expect(status.notice).toBeNull();
      jest.advanceTimersByTime(1);
      expect(status.notice).toBe('detecting');
    }
  });

  it('does not restart the delay while the state stays checking', () => {
    status.start();
    jest.advanceTimersByTime(300);
    status.update(snapshot({ state: null }));
    expect(status.notice).toBe('detecting');
  });

  it('stop() clears the delay timer', () => {
    status.start();
    status.stop();
    jest.advanceTimersByTime(1000);
    expect(status.checkingDelayElapsed).toBe(false);
    expect(status.notice).toBeNull();
  });
});
