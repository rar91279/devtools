import { hostedV2, listFrom } from './natives';
import type { AppSummary, PreHook } from '../shared/types';

export interface AppRecord {
  aurelia: any;
  container: any;
  host: Element | null;
  version: 1 | 2;
}

// The single page-side source of app roots: pre-hook apps first, DOM scans as fallback
/** The root controllers of the page's Aurelia 2 apps */
export const v2RootsOf = (records: AppRecord[]): any[] => records.filter((record) => record.version === 2).map((record) => record.aurelia?.root?.controller).filter(Boolean);

export function getAppRecords(w: any, pre?: Partial<PreHook> | null): AppRecord[] {
  const live = (pre?.apps ?? []).filter((app) => !app.stopped);
  const records: AppRecord[] = live.map((app) => ({
    aurelia: app.aurelia,
    container: (app.aurelia as any)?.container ?? null,
    host: app.host,
    version: 2,
  }));
  if (live.length && pre?.version !== 1) return records;

  const elements = listFrom(w.document.querySelectorAll('*')) as any[];
  if (!live.length) {
    // shortcut: a root from hydrate() or enhance() (no $aurelia, no au-started) shows only when no app started, upgrade when a page mixes both
    // (an open dialog is a parentless root too, so a started app rules them all out)
    const started = elements.some((el) => el.$aurelia);
    for (const el of elements) {
      let c;
      if (el.$aurelia) records.push({ aurelia: el.$aurelia, container: el.$aurelia.container ?? null, host: el, version: 2 });
      else if (!started && (c = hostedV2(el)) && !c.parent && c.host === el) records.push({ aurelia: { root: { controller: c, host: el }, container: c.container }, container: c.container, host: el, version: 2 });
    }
  }
  const v1Hosts = elements.filter((el) => el.aurelia?.root);
  for (const el of v1Hosts) {
    records.push({ aurelia: el.aurelia, container: el.aurelia.container ?? null, host: el, version: 1 });
  }
  if (!v1Hosts.length && pre?.version === 1) {
    records.push({ aurelia: null, container: null, host: null, version: 1 });
  }
  return records;
}

export function getApps(w: any, pre?: Partial<PreHook> | null, more?: (record: AppRecord) => Partial<AppSummary>): AppSummary[] {
  return getAppRecords(w, pre).map((record) => ({
    ...more?.(record),
    version: record.version,
    host: record.host?.tagName.toLowerCase() ?? '',
    startedAt: pre?.apps?.find((app) => app.aurelia === record.aurelia)?.startedAt ?? 0,
  }));
}
