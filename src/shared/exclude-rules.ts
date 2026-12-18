import type { ExcludeRule, TimelineLayer } from './types';

export const MAX_EXCLUDE_RULES = 50;

const LAYERS = new Set<TimelineLayer>(['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins']);

const isRule = (rule: any): rule is ExcludeRule =>
  rule?.on === 'event'
    ? LAYERS.has(rule.layer) && typeof rule.title === 'string'
    : (rule?.on === 'component' || rule?.on === 'message') && typeof rule.name === 'string';

/** Valid rules only, at most 50; anything else gives no rules. */
export const parseExcludeRules = (value: unknown): ExcludeRule[] => (Array.isArray(value) ? value.filter(isRule).slice(0, MAX_EXCLUDE_RULES) : []);

export const eventRuleKey = (layer: string, title: string): string => `${layer}\u0000${title}`;

export const excludeRuleKey = (rule: ExcludeRule): string => (rule.on === 'event' ? `event:${eventRuleKey(rule.layer, rule.title)}` : `${rule.on}:${rule.name}`);

export const excludeRuleName = (rule: ExcludeRule): string => (rule.on === 'event' ? rule.title : rule.name);
