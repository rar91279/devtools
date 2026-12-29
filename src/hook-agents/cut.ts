import type { AgentToolDeps, AreaAnswer } from '../hook/agent-tools';
import type { MessageLogEntry } from '../shared/types';
import { keysOf, toText } from '../hook/natives';

export type Hide = Parameters<AreaAnswer>[2];

export const MAX_TEXT = 20_000;
export const MAX_SHORT = 500;
const MAX_KEYS = 100;

/** A plain copy of a page value with Hide values applied; past max characters its JSON cut to a text, with the first keys beside it */
export function cut(value: unknown, hide: Hide, max: number): { value?: unknown; truncated?: true; keys?: string[] } {
  const shown = hide(value);
  const text = toText(shown) ?? '';
  if (text.length <= max) return { value: shown };
  return { value: text.slice(0, max), truncated: true, keys: typeof shown === 'object' ? keysOf(shown!).slice(0, MAX_KEYS) : undefined };
}

/** Whether Hide values matches a name, which then hides the value that stands beside it */
export const hides = (name: string, hide: Hide) => !!name && hide({ [name]: 0 })[name] !== 0;

/** The app code a message or an action came from, or the tab of the extension that sent it */
export const fromOf = ({ parts }: AgentToolDeps, { origin, stack }: Pick<MessageLogEntry, 'origin' | 'stack'>) => origin ?? parts.appFrame(stack)?.raw.slice(3);
