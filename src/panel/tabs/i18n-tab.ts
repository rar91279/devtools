import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { count, type StatusItem, type StatusSource } from '../status';
import { isHookCallError, type HookCallError, type I18nMissingAnswer } from '../../shared/types';

/** While recording and shown, the Missing view reads the page this often */
export const POLL_MS = 1000;

export interface I18nShell {
  activeTab: string;
  settingsOpen?: boolean;
  i18nTab: I18nTab | null;
  onPageNavigated(listener: () => void): () => void;
}

/** The i18n tab's Missing view; its page code is the on-demand build/hook-plugins.js */
export class I18nTab implements StatusSource {
  locale = '';
  locales: string[] = [];
  missing: I18nMissingAnswer | null = null;
  error: string | null = null;

  private shell: I18nShell | null = null;
  private active = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopNavigation: (() => void) | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();

  activate(shell: I18nShell): void {
    this.shell = shell;
    shell.i18nTab = this;
  }

  attaching(): void {
    this.stopNavigation = this.shell?.onPageNavigated(() => {
      if (this.active) void this.load();
    }) ?? null;
    if (this.shell?.activeTab === 'i18n' && !this.shell.settingsOpen) this.onTabActive(true);
  }

  detaching(): void {
    this.stopNavigation?.();
    this.active = false;
    this.poll(false);
    if (this.shell?.i18nTab === this) this.shell.i18nTab = null;
  }

  onTabActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (active) void this.load();
    else this.poll(false);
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

  get recordTitle(): string {
    return this.recording ? 'Stop recording and leave the translations as they were' : 'Record keys the page asks for that are missing or answered by a fallback locale';
  }

  get emptyText(): string {
    return this.recording ? 'Recording. No missing or fallen-back keys yet.' : 'Not recording. Record, then use the page or Re-translate page.';
  }

  get moreText(): string {
    const more = this.missing?.more ?? 0;
    if (!more) return '';
    return this.missing?.moreCapped ? `and at least ${more} more` : `and ${more} more`;
  }

  get statusItems(): StatusItem[] {
    if (!this.missing) return [];
    const recorded = this.missing.rows.length + this.missing.more;
    return [`${count(recorded, 'key')} recorded`, this.recording ? 'recording' : 'not recording'];
  }

  async load(): Promise<void> {
    const locales = await this.debugHost.i18nLocales();
    if (this.failed(locales)) return;
    this.locale = locales.locale;
    this.locales = locales.locales;
    this.apply(await this.debugHost.i18nMissing());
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
    this.locale = locale;
  }

  private failed<T>(result: T | HookCallError): result is HookCallError {
    this.error = isHookCallError(result) ? result.error : null;
    return this.error !== null;
  }

  private apply(answer: I18nMissingAnswer | HookCallError): void {
    if (this.failed(answer)) return this.poll(false);
    this.missing = answer;
    this.poll(answer.recording && this.active);
  }

  private poll(on: boolean): void {
    if (on === !!this.timer) return;
    if (this.timer) clearInterval(this.timer);
    this.timer = on ? setInterval(() => void this.debugHost.i18nMissing().then((answer) => this.apply(answer)), POLL_MS) : null;
  }
}
