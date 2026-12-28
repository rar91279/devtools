import { describe, it, expect } from 'bun:test';
import { causeParent, originBodyShown, originView, type OriginKind } from '@/panel/tabs/origin-note';
import type { SourceSite } from '@/shared/types';

const APP = { url: 'http://x/a.ts', line: 1, column: 1 };

/** With an app frame in every stack, unless `site` says otherwise */
const view = (record: Parameters<typeof originView>[0], recording: boolean, kind: OriginKind, turnedOnHere = false, site: SourceSite | null | undefined = APP) =>
  originView(record, { firstAppSite: () => site }, recording, kind, turnedOnHere);

describe('causeParent', () => {
  it('names the parent cause, and nothing without one', () => {
    expect(causeParent({ parent: 'click button' })).toBe(' ← click button');
    expect(causeParent({})).toBe('');
    expect(causeParent()).toBe('');
  });
});

describe('originView', () => {
  it('names the section for a stack and says in one header line why there is none', () => {
    expect(view({ stack: 'at a (http://x/a.ts:1:1)' }, true, 'store')).toMatchObject({ header: 'Dispatched from', offerRecord: false, hasBody: true });
    expect(view({ origin: 'messaging-tab' }, false, 'messaging')).toEqual({ stack: '', header: 'Published from the Messaging tab', offerRecord: false, hasBody: false });
    expect(view({ origin: 'agent' }, true, 'store')).toEqual({ stack: '', header: 'Dispatched from an AI agent', offerRecord: false, hasBody: false });
    expect(view({ origin: 'agent' }, false, 'messaging').header).toBe('Published from an AI agent');
    expect(view({}, false, 'store')).toEqual({ stack: '', header: '', offerRecord: true, hasBody: false });
    expect(view({}, true, 'store', true)).toEqual({ stack: '', header: 'Origin not recorded · Dispatch again to record it', offerRecord: false, hasBody: false });
    expect(view({}, true, 'messaging')).toEqual({ stack: '', header: 'Origin not recorded', offerRecord: false, hasBody: false });
  });
});

describe('originView with a stack and an event', () => {
  const stack = 'at a (http://x/a.ts:1:1)';
  const event = { cause: { event: 'click → add()' } };

  it('leaves the frames out while no app frame is known, and only next to an event', () => {
    for (const site of [null, undefined]) {
      const known = originView({ stack, ...event }, { firstAppSite: () => site }, true, 'store');
      expect(known).toEqual({ stack: '', header: 'Dispatched from', offerRecord: false, hasBody: true });
    }
    expect(view({ stack, ...event }, true, 'messaging').stack).toBe(stack);
    expect(view({ stack, cause: {} }, true, 'store', false, null).stack).toBe(stack);
    expect(view({ stack }, true, 'store', false, null).stack).toBe(stack);
  });
});

describe('originBodyShown', () => {
  it('follows the toggle, and shows a cause always while the section has only its button', () => {
    const cause = { rowId: 'tl-1', label: 'click' };
    const noStack = view({ cause }, true, 'store');
    expect([noStack.header, originBodyShown(noStack, true), originBodyShown(noStack, false)]).toEqual(['Dispatched from', true, false]);
    expect(originBodyShown(view({ cause }, false, 'store'), false)).toBe(true);
    expect(originBodyShown(view({}, true, 'store'), true)).toBe(false);
  });
});
