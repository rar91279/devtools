import { describe, it, expect, beforeEach } from 'bun:test';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';

describe('background action updates', () => {
  beforeEach(async () => {
    ChromeTest.reset();
    await importFresh('@/background/background.ts');
  });

  it('updates icon/title/popup when aurelia is detected (v2)', () => {
    ChromeTest.triggerRuntimeMessage(
      { aureliaDetected: true, version: 2 },
      { tab: { id: 42 } }
    );

    expect(chrome.action.setIcon).toHaveBeenCalledWith({
      tabId: 42,
      path: { 16: '../images/16.png', 48: '../images/48.png', 128: '../images/128.png' }
    });
    expect(chrome.action.setTitle).toHaveBeenCalledWith({ title: 'Aurelia 2 Devtools', tabId: 42 });
    expect(chrome.action.setPopup).toHaveBeenCalledWith({ tabId: 42, popup: 'popups/enabled-v2.html' });
  });

  it('tells the inspected tab when its DevTools page port closes', () => {
    const port = { name: 'au-devtools-page:42', onDisconnect: ChromeTest.mkEvent() };
    ChromeTest.triggerConnect(port);
    expect((chrome as any).tabs.sendMessage).not.toHaveBeenCalled();
    port.onDisconnect._trigger();
    expect((chrome as any).tabs.sendMessage).toHaveBeenCalledWith(42, { type: 'au-devtools:devtools-closed' }, expect.any(Function));
  });

  it('ignores other ports', () => {
    const port = { name: 'content-connection', onDisconnect: ChromeTest.mkEvent() };
    ChromeTest.triggerConnect(port);
    port.onDisconnect._trigger();
    expect((chrome as any).tabs.sendMessage).not.toHaveBeenCalled();
  });

  it('does nothing when no sender.tab or not detected', () => {
    ChromeTest.triggerRuntimeMessage({ aureliaDetected: false, version: 2 }, {});
    expect(chrome.action.setIcon).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
  });
});

describe('detected popups', () => {
  it('point Aurelia 1 users to the Aurelia panel as well as the Elements pane', async () => {
    const html = await Bun.file(`${import.meta.dir}/../src/popups/enabled-v1.html`).text();
    expect(html).toContain('Aurelia panel');
    expect(html).toContain('Elements');
  });

  for (const name of ['enabled-v1', 'enabled-v2', 'missing']) {
    it(`${name} declares its language and colour scheme`, async () => {
      const html = await Bun.file(`${import.meta.dir}/../src/popups/${name}.html`).text();
      expect(html).toContain('<html lang="en">');
      expect(html).toContain('<meta name="color-scheme" content="light dark">');
      if (name !== 'missing') expect(html).toContain('Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel.');
    });
  }

  it('missing lists the two next steps under its heading', async () => {
    const html = await Bun.file(`${import.meta.dir}/../src/popups/missing.html`).text();
    expect(html).toContain('Aurelia not detected');
    expect(html).toContain('Opened the page before installing the extension? Reload the page.');
    expect(html).toContain('Production build? Some builds remove what DevTools needs to find the app.');
  });
});
