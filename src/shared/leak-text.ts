import { formatNumber } from './notation';
import type { LeakReason, LeakedComponent, MemoryCounts } from './types';

/** What to do before each step; the panel's button and an agent's next call follow it */
export const STEP_TEXT: Record<1 | 2 | 3, string> = {
  1: 'Go to the page you want to start from, for example Home.',
  2: "Now open the view you want to check and come back to where you started. This first round trip fills Aurelia's caches, so it does not count.",
  3: 'Do the same round trip once more.',
};
export const NO_LEAKS = 'No leaks found. Everything the second round trip removed was freed.';
/** The result when no component leaked */
export const noLeaksText = (growth: string[]): string => (growth.length ? 'No leaked component found, but these counts grew.' : NO_LEAKS);
export const KEPT_TEXT = 'These are expected: cached if views and reused route components.';
export const noReasonText = (className = 'its class name'): string =>
  `No reason the extension can see. In Chrome's Memory panel, take a heap snapshot, type ${className} into the Class filter, select a row and read Retainers: the first entry that is not Aurelia's keeps it.`;

type CountKey = 'components' | 'views' | 'bindings' | 'messageSubscribers' | 'signalSubscribers' | 'domNodes' | 'listeners';

export const COUNT_ROWS: Array<{ key: CountKey; label: string }> = [
  { key: 'components', label: 'Components' },
  { key: 'views', label: 'Views' },
  { key: 'bindings', label: 'Bindings' },
  { key: 'messageSubscribers', label: 'Message subscribers' },
  { key: 'signalSubscribers', label: 'Signal subscribers' },
  { key: 'domNodes', label: 'DOM nodes' },
  { key: 'listeners', label: 'Window and document listeners' },
];

const added = (hook: string | undefined, verb = 'added'): string => (hook ? ` (${verb} in ${hook}())` : '');

export function reasonText(reason: LeakReason): string {
  switch (reason.kind) {
    case 'listener':
      return `Still listening on ${reason.target} for "${reason.type}"${added(reason.hook)}`;
    case 'message':
      return `Message subscription to "${reason.channel}" was not disposed${added(reason.hook)}`;
    case 'interval':
      return `Interval still running${added(reason.hook, 'started')}`;
    case 'signal':
      return `Still listening to signal "${reason.name}"${added(reason.hook)}`;
    case 'selected':
      return 'Selected in the Elements panel ($0). Select another element to free it.';
    case 'bindings':
      return `${formatNumber(reason.count)} bindings are still bound`;
    case 'path':
      return `Still referenced from ${reason.path}`;
  }
}

const EXPLAINED_BY: Partial<Record<LeakReason['kind'], string>> = { listener: 'listeners', message: 'messageSubscribers', signal: 'signalSubscribers', bindings: 'bindings' };

/** Each grown count, except one a shown leak reason already explains */
export function growthLines(before: MemoryCounts | null, after: MemoryCounts | null, leaked: LeakedComponent[] = []): string[] {
  if (!before || !after) return [];
  const explained = new Set(leaked.flatMap((row) => row.reasons.map((reason) => EXPLAINED_BY[reason.kind])));
  if (leaked.length) explained.add('components');
  return COUNT_ROWS.filter(({ key }) => !explained.has(key) && before[key] != null && after[key] != null && after[key]! > before[key]!).map(
    ({ key, label }) => `${label}: ${formatNumber(before[key]!)} → ${formatNumber(after[key]!)} on the second round trip.`,
  );
}

export const LEAK_PROFILING_TITLE = 'Stop recording in the Profiler first: it keeps removed components in memory';
