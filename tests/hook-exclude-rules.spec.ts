import { describe, it, expect } from 'bun:test';
import { createExcludeRules } from '@/hook/exclude-rules';
import type { ExcludeRule } from '@/shared/types';
import { MAX_EXCLUDE_RULES, parseExcludeRules, parsePanelExcludeRules } from '@/shared/exclude-rules';

const row = (layer: any, title: string, componentName?: string) => ({ layer, title, componentName });

describe('exclude rules', () => {
  it('drops malformed entries', () => {
    expect(parseExcludeRules([{ on: 'event', layer: 'events' }, { on: 'component', name: 'clock' }, 'x', { on: 'event', layer: 'nope', title: 'a' }, { on: 'message', name: 3 }, null])).toEqual([{ on: 'component', name: 'clock' }]);
    expect(parseExcludeRules('x')).toEqual([]);
  });

  it('keeps a rule for store rows in the panel only', () => {
    const rules = [{ on: 'event', layer: 'store', title: 'tick' }, { on: 'message', name: 'm' }];
    expect(parsePanelExcludeRules([...rules, { on: 'event', layer: 'store' }, { on: 'event', layer: 'nope', title: 'a' }])).toEqual(rules as ExcludeRule[]);
    expect(parseExcludeRules(rules)).toEqual([{ on: 'message', name: 'm' }]);
    expect(parsePanelExcludeRules('x')).toEqual([]);
  });

  it('keeps at most 50 rules', () => {
    const rules = Array.from({ length: 60 }, (_, i) => ({ on: 'message', name: `m${i}` }));
    expect(parseExcludeRules(rules)).toHaveLength(MAX_EXCLUDE_RULES);
  });

  it('matches nothing without rules', () => {
    const rules = createExcludeRules();
    expect(rules.timeline(row('events', 'input', 'clock'))).toBe(false);
    expect(rules.message('tick')).toBe(false);
  });

  it('matches event, component and message rules exactly', () => {
    const rules = createExcludeRules();
    rules.set([{ on: 'event', layer: 'events', title: 'input' }, { on: 'component', name: 'clock' }, { on: 'message', name: 'tick' }]);
    expect(rules.timeline(row('events', 'input'))).toBe(true);
    expect(rules.timeline(row('event-bus', 'input'))).toBe(false);
    expect(rules.timeline(row('events', 'Input'))).toBe(false);
    expect(rules.timeline(row('navigation', 'activate', 'clock'))).toBe(true);
    expect(rules.timeline(row('events', 'click', 'counter'))).toBe(false);
    expect(rules.message('tick')).toBe(true);
    expect(rules.message('tock')).toBe(false);
  });

  it('applies only the valid rules of a malformed list', () => {
    const rules = createExcludeRules();
    expect(rules.set([{ on: 'event', layer: 'events' }, { on: 'component', name: 'clock' }, 'x'])).toBe(true);
    expect(rules.timeline(row('events', 'input'))).toBe(false);
    expect(rules.timeline(row('events', 'input', 'clock'))).toBe(true);
    rules.set([]);
    expect(rules.timeline(row('events', 'input', 'clock'))).toBe(false);
  });
});
