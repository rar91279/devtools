import { textMatcher } from '../../sidebar/text-match';
import type { GraphNode } from './graph-model';

/** With more boxes than this the graph shows its search by itself */
export const FIND_FROM = 20;

/** The boxes with the text in their full name or binding. Never by value: it changes while the user types, and a hidden one must not be findable */
export function findBoxes(boxes: readonly GraphNode[], text: string): string[] {
  if (!text.trim()) return [];
  const matcher = textMatcher(text);
  return boxes.filter(({ kind, name, binding }) => kind !== 'more' && (matcher.test(name) || matcher.test(binding))).map(({ id }) => id);
}
