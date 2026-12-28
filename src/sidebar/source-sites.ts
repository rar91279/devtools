import { ProxyObservable } from '@aurelia/runtime';
import { fileOf, siteKey, type ShownSite } from '../shared/stack';
import type { SourceSite } from '../shared/types';
import { hasNoSourceMap, originalUrlOf, type Located } from './source-locator';

/** The line only where it is one of the file named: the original, or a script without a source map */
export function shownSite(site: SourceSite, located: Located | null): ShownSite {
  if (located && 'file' in located) {
    const url = originalUrlOf(located);
    return { url, file: fileOf(url), line: located.line };
  }
  return { url: site.url, file: fileOf(site.url), line: located && hasNoSourceMap(located) ? site.line : null };
}

/** What the UI shows of places in code, through the lookup that opens them. A getter that reads a site runs again when its answer arrives. */
export class SourceSites {
  /** Replaced and never changed, which is what tells the getters */
  private answers = new Map<string, ShownSite>();
  private asked = new Set<string>();
  private queue: SourceSite[] = [];

  constructor(private readonly locate: (site: SourceSite) => Promise<Located>) {}

  /** Another page: its files can differ under the same URLs */
  clear(): void {
    this.answers = new Map();
    this.asked = new Set();
    this.queue = [];
  }

  /** The answer, or null while there is none */
  known(site: SourceSite): ShownSite | null {
    return ProxyObservable.unwrap(this.answers).get(siteKey(site)) ?? null;
  }

  /** Looks the site up, once per page; for sites on the screen only */
  ask(site: SourceSite): void {
    ProxyObservable.unwrap(this).enqueue(ProxyObservable.unwrap(site));
  }

  /** What to show now: the file alone until the answer is there */
  shown(site: SourceSite): ShownSite {
    this.ask(site);
    return this.known(site) ?? shownSite(site, null);
  }

  private enqueue(site: SourceSite): void {
    const { asked, queue } = this;
    const key = siteKey(site);
    if (asked.has(key)) return;
    asked.add(key);
    if (queue.push(site) > 1) return;
    queueMicrotask(() => {
      if (asked !== this.asked) return;
      this.queue = [];
      const files = new Map<string, SourceSite[]>();
      for (const entry of queue) files.set(entry.url, [...(files.get(entry.url) ?? []), entry]);
      for (const sites of files.values()) void this.lookUp(sites, asked);
    });
  }

  /** The sites of one file, one after the other, so its source map is loaded once */
  private async lookUp(sites: SourceSite[], asked: Set<string>): Promise<void> {
    const answers = new Map<string, ShownSite>();
    for (const site of sites) answers.set(siteKey(site), shownSite(site, await this.locate(site).catch(() => null)));
    if (asked === this.asked) this.answers = new Map([...this.answers, ...answers]);
  }
}
