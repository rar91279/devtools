import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../di';
import type { SearchResult } from '../sidebar-debug-host';
import { IHighlightService } from '../highlight-service';

const SEARCH_PAUSE_MS = 150;

export class ComponentSearch {
  @observable searchQuery = '';
  searchResults: SearchResult[] = [];
  isSearchOpen = false;
  activeSearchIndex = -1;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private searchSequence = 0;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  searchQueryChanged(): void {
    clearTimeout(this.searchTimer);
    if (this.searchQuery.trim()) this.searchTimer = setTimeout(() => void this.runSearch(), SEARCH_PAUSE_MS);
    else void this.runSearch();
  }

  detaching(): void {
    clearTimeout(this.searchTimer);
  }

  async runSearch(): Promise<void> {
    const query = this.searchQuery.trim().toLowerCase();
    const sequence = ++this.searchSequence;

    if (!query) {
      this.searchResults = [];
      this.isSearchOpen = false;
      this.activeSearchIndex = -1;
      return;
    }

    const results = await this.debugHost.searchComponents(query);
    if (sequence !== this.searchSequence) return;

    this.searchResults = results;
    this.isSearchOpen = true;
    this.activeSearchIndex = results.length ? 0 : -1;
  }

  openSearch(): void {
    if (this.searchQuery.trim() && this.searchResults.length) {
      this.isSearchOpen = true;
    }
  }

  closeSearch(): void {
    this.releaseActive();
    this.isSearchOpen = false;
  }

  onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.openSearch();
        this.moveSearchSelection(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveSearchSelection(-1);
        break;
      case 'Enter': {
        const result = this.searchResults[this.activeSearchIndex] ?? this.searchResults[0];
        if (result) {
          event.preventDefault();
          this.selectSearchResult(result);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        if (this.isSearchOpen) this.closeSearch();
        else this.clearSearch();
        break;
    }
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

  get activeOptionId(): string | null {
    const result = this.isListboxShown ? this.searchResults[this.activeSearchIndex] : undefined;
    return result ? optionId(result) : null;
  }

  optionId(result: SearchResult): string {
    return optionId(result);
  }

  setActiveSearchIndex(index: number): void {
    this.activeSearchIndex = index;
  }

  isActiveSearchResult(index: number): boolean {
    return this.activeSearchIndex === index;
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
    this.isSearchOpen = false;
    this.activeSearchIndex = -1;
  }
}

const optionId = (result: SearchResult) => `search-opt-${result.key}`;
