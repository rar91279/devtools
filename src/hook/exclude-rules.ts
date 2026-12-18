import type { TimelineRow } from '../shared/types';
import { eventRuleKey, parseExcludeRules } from '../shared/exclude-rules';

export type ExcludeRules = ReturnType<typeof createExcludeRules>;

export function createExcludeRules() {
  let events = new Set<string>();
  let components = new Set<string>();
  let messages = new Set<string>();
  return {
    set(value: unknown): true {
      const rules = parseExcludeRules(value);
      events = new Set(rules.flatMap((r) => (r.on === 'event' ? [eventRuleKey(r.layer, r.title)] : [])));
      components = new Set(rules.flatMap((r) => (r.on === 'component' ? [r.name] : [])));
      messages = new Set(rules.flatMap((r) => (r.on === 'message' ? [r.name] : [])));
      return true;
    },
    timeline(row: Pick<TimelineRow, 'layer' | 'title' | 'componentName'>): boolean {
      if (events.size + components.size === 0) return false;
      return events.has(eventRuleKey(row.layer, row.title)) || (row.componentName !== undefined && components.has(row.componentName));
    },
    message: (name: string): boolean => messages.size > 0 && messages.has(name),
  };
}
