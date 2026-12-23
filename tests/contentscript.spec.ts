import { describe, it, expect, afterAll, type Mock } from 'bun:test';
import { importFresh } from './helpers';
import { ChromeTest } from './setup';

describe('contentscript utilities', () => {
  afterAll(() => ChromeTest.reset());

  describe('event forwarding', () => {
    it('does not forward the removed interaction, property-change and tree-change events', async () => {
      await importFresh('@/contentscript/contentscript.ts');
      const sendMessageSpy = chrome.runtime.sendMessage as Mock<any>;
      sendMessageSpy.mockClear();

      window.dispatchEvent(new CustomEvent('aurelia-devtools:interaction', { detail: { id: 'evt-1' } }));
      window.dispatchEvent(new CustomEvent('aurelia-devtools:property-change', { detail: { changes: [] } }));
      window.dispatchEvent(new CustomEvent('aurelia-devtools:tree-change', { detail: {} }));

      expect(sendMessageSpy).not.toHaveBeenCalled();
    });
  });
});
