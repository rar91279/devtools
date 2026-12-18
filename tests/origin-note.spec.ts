import { describe, it, expect } from 'bun:test';
import { causeParent, originView } from '@/panel/tabs/origin-note';

describe('causeParent', () => {
  it('names the parent cause, and nothing without one', () => {
    expect(causeParent({ parent: 'click button' })).toBe(' ← click button');
    expect(causeParent({})).toBe('');
    expect(causeParent()).toBe('');
  });
});

describe('originView', () => {
  it('names the section for a stack and says in one header line why there is none', () => {
    expect(originView({ stack: 'at a (http://x/a.ts:1:1)' }, true, 'store')).toMatchObject({ header: 'Dispatched from', offerRecord: false });
    expect(originView({ origin: 'messaging-tab' }, false, 'messaging')).toEqual({ stack: '', header: 'Published from the Messaging tab', offerRecord: false });
    expect(originView({}, false, 'store')).toEqual({ stack: '', header: 'Origin not recorded', offerRecord: true });
    expect(originView({}, true, 'store', true)).toEqual({ stack: '', header: 'Origin not recorded · Dispatch again to record it', offerRecord: false });
    expect(originView({}, true, 'messaging')).toEqual({ stack: '', header: 'Origin not recorded · recorded before the setting was on', offerRecord: false });
  });
});
