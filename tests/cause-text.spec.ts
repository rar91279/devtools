import { describe, it, expect } from 'bun:test';
import { causeText, rowCause, shortEvent } from '@/shared/cause-text';

const clicked = (handler: string, more: object = {}) => ({ label: 'click button.apply', event: `click → ${handler}`, componentId: 'aui-7', componentName: 'voucher-box', ...more });
const words = (cause: Parameters<typeof causeText>[0], selected?: string) => {
  const { lead, joint, component, tail } = causeText(cause, selected);
  return lead + joint + component + tail;
};

describe('causeText', () => {
  it('names the component of the handler, and leaves it out when it is the selected one', () => {
    expect(causeText(clicked('apply()'))).toEqual({ lead: 'click', joint: ' → ', component: 'voucher-box', tail: '.apply()', method: { componentId: 'aui-7', componentName: 'voucher-box', member: 'apply', text: 'apply() of voucher-box' } });
    expect(causeText(clicked('apply()'), 'aui-7')).toMatchObject({ lead: 'click → apply()', joint: '', component: '', tail: '', method: { member: 'apply' } });
  });

  it('keeps the arguments, and opens no call that was cut', () => {
    expect(words(clicked('apply(code, $event)'))).toBe('click → voucher-box.apply(code, $event)');
    expect(words(clicked('apply(code, amou'))).toBe('click → voucher-box.apply(code, amou');
    expect(causeText(clicked('apply(code, amou')).method).toBeNull();
  });

  it('names the action a template dispatches', () => {
    for (const handler of ["{type: 'removeLine'}", `{ type: "removeLine", id: line.id }`, "{'type':'removeLine','id':l", "{'id':line.id,'type':'removeLine'}"]) {
      expect(words(clicked(handler))).toBe('click → dispatch removeLine in voucher-box');
      expect(causeText(clicked(handler)).method).toBeNull();
    }
    expect(words(clicked("{'type':kind}"))).toBe("click → {'type':kind} in voucher-box");
    expect(causeText(clicked("dispatch({ type: 'removeLine' })"))).toMatchObject({ lead: 'click → dispatch removeLine', component: 'voucher-box', method: { member: 'dispatch' } });
    expect(words(clicked("{type: 'removeLine'}"), 'aui-7')).toBe('click → dispatch removeLine');
  });

  it('reads the short name of the hook, which opens no method', () => {
    expect(causeText(clicked('dispatch removeLine'))).toEqual({ lead: 'click → dispatch removeLine', joint: ' in ', component: 'voucher-box', tail: '', method: null });
  });

  it('names a handler that is no call of the component with its component', () => {
    expect(words(clicked('open = !open'))).toBe('click → open = !open in voucher-box');
    expect(words(clicked('cart.clear()'))).toBe('click → cart.clear() in voucher-box');
  });

  it('keeps the words of an older hook, and the element without a readable handler', () => {
    expect(causeText({ label: 'click button.apply', event: 'click → apply()' })).toEqual({ lead: 'click → apply()', joint: '', component: '', tail: '', method: null });
    expect(words({ label: 'click button.apply' })).toBe('click button.apply');
    expect(words({ label: 'publish saved', parent: 'click button.apply' })).toBe('publish saved');
  });
});

describe('shortEvent', () => {
  it('gives a name of an older hook the words of today', () => {
    expect(["click → {'type':'addLine','name':'Pen", 'click → dispatch addLine', 'click → save()', 'app activate'].map(shortEvent)).toEqual(['click → dispatch addLine', 'click → dispatch addLine', 'click → save()', 'app activate']);
  });
});

describe('rowCause', () => {
  const cause = { rowId: 'tl-4', label: 'click button.save', parent: 'publish a' };
  const row = { title: 'click', componentId: 'aui-7', componentName: 'counter', detail: { target: 'button.save', handler: 'save()' } };

  it('takes the handler and its component from the causing row', () => {
    expect(rowCause(cause, row)).toEqual({ ...cause, event: 'click → save()', componentId: 'aui-7', componentName: 'counter' });
    expect(words(rowCause(cause, row))).toBe('click → counter.save()');
  });

  it('keeps the label without a row or a readable handler', () => {
    expect(rowCause(cause, undefined)).toBe(cause);
    expect(rowCause(cause, { ...row, detail: { target: 'button.save' } })).toBe(cause);
    expect(rowCause(cause, { title: 'publish a' })).toBe(cause);
  });
});
