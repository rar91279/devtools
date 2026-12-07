import { describe, it, expect, beforeEach, afterEach, spyOn } from 'bun:test';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';

describe('detector.ts', () => {
  beforeEach(() => {
    ChromeTest.reset();
    document.body.innerHTML = '';
    // Clear globals set by detector
    // @ts-ignore
    delete (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__;
    // @ts-ignore
    delete (window as any).__AURELIA_DEVTOOLS_VERSION__;
    // @ts-ignore
    delete (window as any).__AURELIA_DEVTOOLS_DETECTION_STATE__;
    // @ts-ignore
    delete (window as any).__AURELIA_DEVTOOLS_DISABLED__;
    // @ts-ignore
    delete (window as any).__AURELIA_DEVTOOLS_DISABLE__;
    // @ts-ignore
    delete (window as any).AURELIA_DEVTOOLS_DISABLE;
    delete (window as any).Aurelia;
  });

  function postPrehook(type: string, extra: Record<string, unknown> = {}) {
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-prehook', type, ...extra }, source: window as any }));
  }

  it('sends one aureliaDetected for a pre-hook detected message', async () => {
    await importDetector();
    postPrehook('ready');
    postPrehook('detected', { version: 2 });
    postPrehook('detected', { version: 2 });
    expect(chrome.runtime.sendMessage).toHaveBeenCalledTimes(1);
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ aureliaDetected: true, version: 2 }, expect.any(Function));
  });

  it('ignores detected messages from other sources', async () => {
    await importDetector();
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'someone-else', type: 'detected', version: 2 }, source: window as any }));
    expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('skips the au-started fallback after a pre-hook ready message', async () => {
    await importDetector();
    postPrehook('ready');
    window.dispatchEvent(new Event('au-started'));
    expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('skips the au-started fallback after a pre-hook disabled message', async () => {
    await importDetector();
    postPrehook('disabled');
    window.dispatchEvent(new Event('au-started'));
    await new Promise(r => setTimeout(r, 1));
    expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('uses the au-started fallback once without any pre-hook message', async () => {
    await importDetector();
    window.dispatchEvent(new Event('au-started'));
    window.dispatchEvent(new Event('au-started'));
    expect(chrome.runtime.sendMessage).toHaveBeenCalledTimes(1);
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ aureliaDetected: true, version: 2 }, expect.any(Function));
  });

  // Each fresh import adds window listeners; remove them so earlier imports do not react to later events
  const added: Array<Parameters<typeof window.addEventListener>> = [];
  afterEach(() => {
    for (const args of added.splice(0)) window.removeEventListener(...args);
  });

  async function importDetector() {
    const original = window.addEventListener.bind(window);
    const spy = spyOn(window, 'addEventListener').mockImplementation((...args: any[]) => {
      added.push(args as any);
      return original(...(args as Parameters<typeof window.addEventListener>));
    });
    try {
      await importFresh('@/detector/detector.ts');
    } finally {
      spy.mockRestore();
    }
  }

  it('sets version 1 on aurelia-composed', async () => {
    await importDetector();
    window.dispatchEvent(new Event('aurelia-composed'));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(1);
    expect('__AURELIA_DEVTOOLS_VERSION__' in window).toBe(false);
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ aureliaDetected: true, version: 1 }, expect.any(Function));
  });

  it('sets version 2 on au-started', async () => {
    await importDetector();
    window.dispatchEvent(new Event('au-started'));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(2);
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ aureliaDetected: true, version: 2 }, expect.any(Function));
  });

  it('probeAfterLoad detects v1 via DOM', async () => {
    document.body.innerHTML = '<div aurelia-app></div>';
    await importDetector();
    // Let setTimeout(0) in detector run
    await new Promise(r => setTimeout(r, 1));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(1);
  });

  it('probeAfterLoad detects v2 via window.Aurelia', async () => {
    (window as any).Aurelia = {};
    await importDetector();
    await new Promise(r => setTimeout(r, 1));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(2);
  });

  it('deep scan detects v2 via $au', async () => {
    const el = document.createElement('div') as any;
    (el as any).$au = { 'au:resource:custom-element': {} };
    document.body.appendChild(el);
    await importDetector();
    await new Promise(r => setTimeout(r, 1));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(2);
  });

  it('deep scan detects v1 via .au controller', async () => {
    const el = document.createElement('div') as any;
    (el as any).au = { controller: { behavior: {} } };
    document.body.appendChild(el);
    await importDetector();
    await new Promise(r => setTimeout(r, 1));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(1);
  });

  it('honors global opt-out flag', async () => {
    (window as any).__AURELIA_DEVTOOLS_DISABLED__ = true;
    await importDetector();
    window.dispatchEvent(new Event('au-started'));
    await new Promise(r => setTimeout(r, 1));
    expect((window as any).__AURELIA_DEVTOOLS_DETECTION_STATE__).toBe('disabled');
    expect((window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBeNull();
    expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
  });

  it('does not throw when chrome is missing', async () => {
    ChromeTest.removeChrome();
    await expect(importDetector()).resolves.toBeUndefined();
    // Trigger event
    expect(() => window.dispatchEvent(new Event('au-started'))).not.toThrow();
  });
});
