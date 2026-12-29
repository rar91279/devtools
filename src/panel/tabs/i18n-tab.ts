import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { formatNumber, plural } from '../../shared/notation';
import { matchesText, type StatusItem, type StatusSource } from '../status';
import { detailKeydown, focusRow, listKeydown, LoadAtRest } from '../../sidebar/list-keys';
import { TableColumns } from '../table-columns';
import type { PendingText } from '../../sidebar/components/search-row';
import { TypingPause } from '../../sidebar/typing-pause';
import { INVALID_REGEX, regexPrefKey, textMatcher, type TextMatcher } from '../../sidebar/text-match';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import type { TabDefinition } from '../../sidebar/components/tab-bar';
import { isHookCallError, type HookCallError, type I18nMissingAnswer, type I18nSnapshot, type I18nUse } from '../../shared/types';
import { clearTitle, noMatch } from '../../shared/sentences';

/** While recording and shown, the Missing view reads the page this often */
export const POLL_MS = 1000;

export const PREF_I18N_FRAMEWORK = 'au-devtools.i18nFramework';

export interface I18nShell {
  activeTab: string;
  settingsOpen?: boolean;
  i18nTab: I18nTab | null;
  onPageNavigated(listener: () => void): () => void;
  setRecording?(tabId: string, recording: boolean): void;
}

export type I18nView = 'keys' | 'missing' | 'config';

export interface I18nCell { lng: string; col: string; text: string; untranslated: boolean; active: boolean }
export interface I18nRow { id: string; key: string; ns: string; cells: I18nCell[]; untranslatedIn: string }

// locale ids are prefixed so a locale named "key" or "ns" cannot clash with the fixed columns
const localeColumn = (lng: string): string => `lng-${lng}`;
/** Below this width i18n-tab.css shows "Untranslated in" instead of the other locales */
const NARROW_PX = 520;
const keysColumnsFor = (loaded: string[], showNs: boolean, isNarrow: () => boolean): TableColumns => new TableColumns('i18n-keys', 'key', [
  { id: 'key', label: 'Key' },
  ...(showNs ? [{ id: 'ns', label: 'Namespace' }] : []),
  ...loaded.map((lng) => ({ id: localeColumn(lng), label: lng })),
  { id: 'untranslated', label: 'Untranslated in', canShow: isNarrow },
]);

const VIEWS: TabDefinition[] = [
  { id: 'keys', label: 'Keys', title: 'Every key in the loaded locales, with its value per locale' },
  { id: 'missing', label: 'Missing', title: 'Keys the page asks for that are missing or answered by a fallback locale, while recording' },
  { id: 'config', label: 'Config', title: 'The i18n options the page runs with' },
];

/** The i18n tab: Keys, Missing and Config; its page code is the on-demand build/hook-plugins.js */
export class I18nTab implements StatusSource {
  readonly formatNumber = formatNumber;
  locale = '';
  locales: string[] = [];
  @observable missing: I18nMissingAnswer | null = null;
  error: string | null = null;
  readonly views = VIEWS;
  view: I18nView = 'keys';
  snapshot: I18nSnapshot | null = null;
  rows: I18nRow[] = [];
  @observable filterText = '';
  @observable filter = '';
  @observable ns = '';
  @observable untranslatedOnly = false;
  @observable framework = readPref(PREF_I18N_FRAMEWORK, parseBoolean, false);
  regex = readPref(regexPrefKey('i18n'), parseBoolean, false);
  selectedId: string | null = null;
  uses: I18nUse[] | null = null;
  revealNote = '';
  usesOpen = true;
  readonly missingColumns = new TableColumns('i18n-missing', 'key', [
    { id: 'key', label: 'Key' },
    { id: 'ns', label: 'Namespace' },
    { id: 'locale', label: 'Locale' },
    { id: 'kind', label: 'Kind' },
    { id: 'count', label: 'Count' },
  ]);
  keysView: HTMLElement | null = null;
  private readonly isNarrow = () => (this.keysView?.clientWidth ?? 0) < NARROW_PX;
  keysColumns = keysColumnsFor([], false, this.isNarrow);
  keysList: HTMLElement | null = null;
  filterInput: HTMLInputElement | null = null;
  keyDetail: HTMLElement | null = null;
  private readonly loads = new LoadAtRest();

  private readonly typing = new TypingPause((text) => (this.filter = text));
  private reading: Promise<unknown> | null = null;
  /** The page filters the keys, so the list shows the text only once its answer is in */
  readonly pending: PendingText = {
    flush: () => {
      this.typing.flush();
      return this.reading ?? false;
    },
  };
  private keysLocales = '';
  private keysRead = 0;
  private page = 0;
  private usesRead = 0;

  private shell: I18nShell | null = null;
  private active = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private localeTimer: ReturnType<typeof setTimeout> | null = null;
  private stopNavigation: (() => void) | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();

  activate(shell: I18nShell): void {
    this.shell = shell;
    shell.i18nTab = this;
  }

  attaching(): void {
    this.stopNavigation = this.shell?.onPageNavigated(() => {
      // the new page has no recorder; the panel reads the tab again when the page answers
      if (this.missing?.recording) this.missing = { ...this.missing, recording: false };
      this.poll(false);
      this.keysRead++;
      this.page++;
    }) ?? null;
    if (this.shell?.activeTab === 'i18n' && !this.shell.settingsOpen) this.onTabActive(true);
  }

  detaching(): void {
    this.typing.cancel();
    this.stopNavigation?.();
    this.active = false;
    this.poll(false);
    if (this.localeTimer) clearTimeout(this.localeTimer);
    if (this.recording) this.shell?.setRecording?.('i18n', false);
    if (this.shell?.i18nTab === this) this.shell.i18nTab = null;
    // an answer that comes later marks nothing in the panel
    this.shell = null;
  }

  onTabActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (active) void this.load();
    else this.poll(false);
  }

  missingChanged(now: I18nMissingAnswer | null, before: I18nMissingAnswer | null): void {
    if (!!now?.recording !== !!before?.recording) this.shell?.setRecording?.('i18n', !!now?.recording);
  }

  get recording(): boolean {
    return !!this.missing?.recording;
  }

  get hasRows(): boolean {
    return !!this.missing?.rows.length;
  }

  get loading(): boolean {
    return !this.error && !this.missing;
  }

  get showEmpty(): boolean {
    return !this.error && !!this.missing && !this.hasRows;
  }

  get showRows(): boolean {
    return !this.error && this.hasRows;
  }

  get clearTitle(): string {
    return clearTitle(this.hasRows, 'Clear the recorded keys');
  }

  get recordTitle(): string {
    return this.recording ? 'Stop recording and leave the translations as they were (Ctrl+E)' : 'Record keys the page asks for that are missing or answered by a fallback locale (Ctrl+E)';
  }

  get emptyText(): string {
    return this.recording ? 'Recording. No missing or fallen-back keys yet.' : 'Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.';
  }

  get moreText(): string {
    const more = this.missing?.more ?? 0;
    if (!more) return '';
    return this.missing?.moreCapped ? `and at least ${formatNumber(more)} more` : `and ${formatNumber(more)} more`;
  }

  readonly statusRefresh = { things: 'i18n data', run: this.refresh };

  get statusItems(): StatusItem[] {
    if (this.view === 'missing') {
      if (!this.missing) return [];
      const recorded = this.missing.rows.length + this.missing.more;
      return [`${plural(recorded, 'key')} recorded`, this.recording ? 'recording' : 'not recording'];
    }
    const snapshot = this.snapshot;
    if (!snapshot) return [];
    const items: StatusItem[] = [plural(snapshot.total, 'key'), plural(snapshot.loaded.length, 'locale')];
    if (snapshot.untranslated) items.push(`${formatNumber(snapshot.untranslated)} untranslated in ${snapshot.locale}`);
    if (snapshot.missing) items.push(`${formatNumber(snapshot.missing)} missing everywhere`);
    if (this.view === 'keys' && this.filtered && !this.filter.trim()) items.push(`${formatNumber(snapshot.matched)} shown`);
    if (this.view === 'keys' && snapshot.matched > snapshot.keys.length) items.push(`and ${formatNumber(snapshot.matched - snapshot.keys.length)} more`);
    return items;
  }

  get matchText(): string {
    const snapshot = this.snapshot;
    return snapshot && this.filter.trim() && !this.matcher.invalid ? matchesText(snapshot.matched) : '';
  }

  get matcher(): TextMatcher {
    return textMatcher(this.filter, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  get frameworkTitle(): string {
    return `Show the ${plural(this.snapshot?.library ?? 0, 'key')} of aurelia-i18n`;
  }

  get showNsPicker(): boolean {
    return this.view === 'keys' && this.showNs;
  }

  get showNs(): boolean {
    return (this.snapshot?.namespaces.length ?? 0) > 1;
  }

  /** The row that takes Tab: the selected one, else the first */
  get tabStopId(): string | null {
    return this.selected?.id ?? this.rows[0]?.id ?? null;
  }

  get filtered(): boolean {
    return !!this.filter.trim() || !!this.ns || this.untranslatedOnly;
  }

  get showKeys(): boolean {
    return !this.error && !!this.rows.length;
  }

  get keysEmptyText(): string {
    const snapshot = this.snapshot;
    if (this.error || !snapshot || this.rows.length) return '';
    if (!snapshot.total) return 'No translations loaded yet.';
    return this.filter.trim() ? noMatch('keys', this.filter.trim()) : 'No keys match the filters.';
  }

  get showClearFilter(): boolean {
    return !!this.filter.trim() && !!this.snapshot?.total;
  }

  clearFilter(): void {
    this.filterText = this.filter = '';
    this.filterInput?.focus();
  }

  /** The loaded locales whose column is not hidden; reads `keysColumns.hidden` itself so the header and cells follow it */
  get shownLocales(): string[] {
    const hidden = this.keysColumns.hidden;
    return this.snapshot?.loaded.filter((lng) => !hidden[localeColumn(lng)]) ?? [];
  }

  get selected(): I18nRow | null {
    return this.rows.find((row) => row.id === this.selectedId) ?? null;
  }

  /** Which locale answers the selected key for the active locale, following the resolved chain; empty when it has its own text */
  get answeredBy(): string {
    const row = this.selected;
    const snapshot = this.snapshot;
    if (!row || !snapshot) return '';
    const chain = snapshot.chain.length ? snapshot.chain : [snapshot.locale];
    const by = chain.find((lng) => row.cells.some((cell) => cell.lng === lng && !cell.untranslated));
    if (!by) return `${snapshot.locale} shows the key`;
    return by === snapshot.locale ? '' : `${snapshot.locale} falls back to ${by}`;
  }

  async load(): Promise<void> {
    if (await this.loadKeys()) await this.readMissing();
  }

  /** Reads the catalog with the current filters; an older answer that arrives late is dropped */
  async loadKeys(): Promise<boolean> {
    const read = ++this.keysRead;
    const snapshot = await this.debugHost.i18nSnapshot({ filter: this.matcher.invalid ? '' : this.filter.trim(), regex: this.regex, ns: this.ns, untranslated: this.untranslatedOnly, app: !this.framework });
    if (read !== this.keysRead) return false;
    if (this.failed(snapshot)) return false;
    this.snapshot = snapshot;
    const locales = `${snapshot.loaded.join(' ')}|${this.showNs}`;
    if (locales !== this.keysLocales) {
      this.keysLocales = locales;
      this.keysColumns = keysColumnsFor(snapshot.loaded, this.showNs, this.isNarrow);
    }
    this.locale = snapshot.locale;
    this.locales = snapshot.locales;
    this.rows = snapshot.keys.map((key) => {
      const absent = Object.keys(key.values).length ? 'untranslated' : 'missing';
      const cells = snapshot.loaded.map((lng) => ({ lng, col: localeColumn(lng), text: key.values[lng] ?? absent, untranslated: !(lng in key.values), active: lng === snapshot.locale }));
      return { id: `${key.ns}\u0000${key.key}`, key: key.key, ns: key.ns, cells, untranslatedIn: cells.filter((cell) => cell.untranslated).map((cell) => cell.lng).join(', ') };
    });
    if (this.selectedId && !this.selected) this.select(null);
    return true;
  }

  filterTextChanged(): void {
    this.typing.run(this.filterText);
  }

  filterChanged(): void {
    if (!this.snapshot) return;
    const reading: Promise<unknown> = this.loadKeys().finally(() => {
      if (this.reading === reading) this.reading = null;
    });
    this.reading = reading;
  }

  nsChanged(): void {
    this.filterChanged();
  }

  untranslatedOnlyChanged(): void {
    this.filterChanged();
  }

  frameworkChanged(): void {
    writePref(PREF_I18N_FRAMEWORK, String(this.framework));
    this.filterChanged();
  }

  toggleFramework(): void {
    this.framework = !this.framework;
  }

  toggleUntranslated(): void {
    this.untranslatedOnly = !this.untranslatedOnly;
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('i18n'), String(this.regex));
    if (this.filter.trim()) this.filterChanged();
  }

  focusKeys(first: boolean): void {
    this.keysList?.querySelector<HTMLElement>(first ? '[role="option"]' : '[tabindex="0"]')?.focus();
  }

  onKeysKeydown(event: KeyboardEvent): boolean {
    const { rows } = this;
    return listKeydown(event, {
      count: rows.length,
      at: rows.findIndex((row) => row.id === this.tabStopId),
      select: (index, held) => {
        this.select(rows[index], held);
        focusRow(this.keysList, index);
      },
      detail: () => this.keyDetail,
    });
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => focusRow(this.keysList));
  }

  select(row: I18nRow | null, held = false): void {
    this.selectedId = row?.id ?? null;
    this.uses = null;
    this.revealNote = '';
    const read = ++this.usesRead;
    this.loads.run(() => row && read === this.usesRead && void this.loadUses(row, read), held);
  }

  private async loadUses(row: I18nRow, read: number): Promise<void> {
    const uses = await this.debugHost.i18nUses(row.key, row.ns);
    if (read !== this.usesRead) return;
    this.uses = isHookCallError(uses) ? [] : uses;
  }

  async reveal(use: I18nUse): Promise<void> {
    const result = await this.debugHost.revealI18nElement(use.n);
    this.revealNote = result === true ? '' : 'This element is no longer on the page. Refresh to read the uses again.';
  }

  async toggleRecord(): Promise<void> {
    this.apply(await this.debugHost.i18nRecord(!this.recording));
  }

  async clear(): Promise<void> {
    this.apply(await this.debugHost.i18nClear());
  }

  async retranslate(): Promise<void> {
    this.failed(await this.debugHost.i18nRetranslate());
  }

  async setLocale(locale: string): Promise<void> {
    if (this.failed(await this.debugHost.i18nSetLocale(locale))) return;
    await this.readUntil(locale, 5);
  }

  /** A lazily loading backend switches the language later, so the Keys view reads again until the page reports the chosen locale */
  private async readUntil(locale: string, retries: number): Promise<void> {
    if (this.localeTimer) clearTimeout(this.localeTimer);
    this.localeTimer = null;
    await this.loadKeys();
    this.locale = locale;
    if (this.snapshot && this.snapshot.locale !== locale && retries > 0) this.localeTimer = setTimeout(() => void this.readUntil(locale, retries - 1), POLL_MS);
  }

  private failed<T>(result: T | HookCallError): result is HookCallError {
    this.error = isHookCallError(result) ? result.error : null;
    return this.error !== null;
  }

  private async readMissing(): Promise<void> {
    const { page } = this;
    const answer = await this.debugHost.i18nMissing();
    if (page === this.page) this.apply(answer);
  }

  private apply(answer: I18nMissingAnswer | HookCallError): void {
    if (this.failed(answer)) return this.poll(false);
    this.missing = answer;
    this.poll(answer.recording && this.active);
  }

  private poll(on: boolean): void {
    if (on === !!this.timer) return;
    if (this.timer) clearInterval(this.timer);
    this.timer = on ? setInterval(() => void this.readMissing(), POLL_MS) : null;
  }
}
