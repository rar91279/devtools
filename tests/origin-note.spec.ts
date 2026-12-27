import { describe, it, expect } from 'bun:test';
import { causeParent, originBodyShown, originView } from '@/panel/tabs/origin-note';

describe('causeParent', () => {
  it('names the parent cause, and nothing without one', () => {
    expect(causeParent({ parent: 'click button' })).toBe(' ← click button');
    expect(causeParent({})).toBe('');
    expect(causeParent()).toBe('');
  });
});

describe('originView', () => {
  it('names the section for a stack and says in one header line why there is none', () => {
    expect(originView({ stack: 'at a (http://x/a.ts:1:1)' }, true, 'store')).toMatchObject({ header: 'Dispatched from', offerRecord: false, hasBody: true });
    expect(originView({ origin: 'messaging-tab' }, false, 'messaging')).toEqual({ stack: '', header: 'Published from the Messaging tab', offerRecord: false, hasBody: false });
    expect(originView({ origin: 'agent' }, true, 'store')).toEqual({ stack: '', header: 'Dispatched from an AI agent', offerRecord: false, hasBody: false });
    expect(originView({ origin: 'agent' }, false, 'messaging').header).toBe('Published from an AI agent');
    expect(originView({}, false, 'store')).toEqual({ stack: '', header: '', offerRecord: true, hasBody: false });
    expect(originView({}, true, 'store', true)).toEqual({ stack: '', header: 'Origin not recorded · Dispatch again to record it', offerRecord: false, hasBody: false });
    expect(originView({}, true, 'messaging')).toEqual({ stack: '', header: 'Origin not recorded', offerRecord: false, hasBody: false });
  });
});

describe('originBodyShown', () => {
  it('follows the toggle, and shows a cause always while the section has only its button', () => {
    const cause = { rowId: 'tl-1', label: 'click' };
    const noStack = originView({ cause }, true, 'store');
    expect([noStack.header, originBodyShown(noStack, true), originBodyShown(noStack, false)]).toEqual(['Origin not recorded', true, false]);
    expect(originBodyShown(originView({ cause }, false, 'store'), false)).toBe(true);
    expect(originBodyShown(originView({}, true, 'store'), true)).toBe(false);
  });
});
