import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../di';
import type { SearchResult } from '../sidebar-debug-host';
import { IHighlightService } from '../highlight-service';
import { matchesText } from '../text-match';
import type { SearchRow } from './search-row';
import { TypingPause } from '../typing-pause';
import { noMatch } from '../../shared/sentences';

export class ComponentSearch {
  @observable searchQuery = '';
  searchResults: SearchResult[] = [];
  isSearchOpen = false;
  activeSearchIndex = -1;
  searchRow: SearchRow | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private searchSequence = 0;
  private readonly typing = new TypingPause((text) => {
    if (!text) this.releaseActive();
    void this.runSearch();
  });
  private resultsQuery = '';

  searchQueryChanged(): void {
    this.typing.run(this.searchQuery);
  }

  detaching(): void {
    this.typing.cancel();
  }

  async runSearch(): Promise<void> {
    const query = this.searchQuery.trim();
    const sequence = ++this.searchSequence;

    if (!query) {
      this.searchResults = [];
      this.resultsQuery = '';
      this.isSearchOpen = false;
      this.activeSearchIndex = -1;
      return;
    }

    const results = await this.debugHost.searchComponents(query);
    if (sequence !== this.searchSequence) return;

    this.searchResults = results;
    this.resultsQuery = query;
    this.isSearchOpen = true;
    this.activeSearchIndex = results.length ? 0 : -1;
  }

  onFocusin(event: FocusEvent): void {
    if (event.target instanceof HTMLInputElement) this.openSearch();
  }

  onFocusout(event: FocusEvent): void {
    if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) this.closeSearch();
  }

  openSearch(): void {
    this.typing.cancel();
    if (this.searchQuery.trim()) void this.runSearch();
  }

  closeSearch(): void {
    this.typing.cancel();
    this.searchSequence++;
    this.releaseActive();
    this.isSearchOpen = false;
  }

  /** The keys of the drop-down; the search row handles the rest */
  onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (this.isSearchOpen) this.moveSearchSelection(1);
        else this.openSearch();
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveSearchSelection(-1);
        break;
      case 'Enter':
        if (!this.searchQuery.trim()) break;
        event.preventDefault();
        void this.selectActiveResult();
        break;
    }
  }

  private async selectActiveResult(): Promise<void> {
    const query = this.searchQuery.trim();
    if (query !== this.resultsQuery) {
      this.typing.cancel();
      await this.runSearch();
      if (query !== this.resultsQuery || query !== this.searchQuery.trim()) return;
    }
    const result = this.searchResults[this.activeSearchIndex] ?? this.searchResults[0];
    if (result) this.selectSearchResult(result);
  }

  private moveSearchSelection(delta: number): void {
    const count = this.searchResults.length;
    if (!count) return;
    this.activeSearchIndex = (this.activeSearchIndex + delta + count) % count;
    this.highlighter.focus(this.searchResults[this.activeSearchIndex].key);
  }

  private releaseActive(): void {
    const key = this.searchResults[this.activeSearchIndex]?.key;
    if (key) this.highlighter.release(key);
  }

  get isListboxShown(): boolean {
    return this.isSearchOpen && this.searchResults.length > 0;
  }

  get noMatchText(): string {
    return this.isSearchOpen && this.resultsQuery && !this.searchResults.length ? noMatch('components', this.resultsQuery) : '';
  }

  get matchText(): string {
    return this.resultsQuery ? matchesText(this.searchResults.length) : '';
  }

  get activeOptionId(): string | null {
    const result = this.isListboxShown ? this.searchResults[this.activeSearchIndex] : undefined;
    return result ? optionId(result) : null;
  }

  get combobox(): { expanded: boolean; active: string | null } {
    return { expanded: this.isListboxShown, active: this.activeOptionId };
  }

  optionId(result: SearchResult): string {
    return optionId(result);
  }

  setActiveSearchIndex(index: number): void {
    this.activeSearchIndex = index;
  }

  selectSearchResult(result: SearchResult, event?: Event): void {
    event?.preventDefault();
    this.debugHost.selectComponentByKey(result.key);
    this.clearSearch();
  }

  clearSearch(): void {
    this.releaseActive();
    this.searchSequence++;
    this.searchQuery = '';
    this.searchResults = [];
    this.resultsQuery = '';
    this.isSearchOpen = false;
    this.activeSearchIndex = -1;
  }
}

const optionId = (result: SearchResult) => `search-opt-${result.key}`;
