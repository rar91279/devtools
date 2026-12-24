import { bindable } from 'aurelia';
import type { SourceSite } from '../shared/types';
import type { Fact } from './facts';

/** The body of a recorded entry's detail: facts, causes, what the owner puts in between, and the stack */
export class EntryDetail {
  @bindable facts: Fact[] = [];
  @bindable causes: string[] = [];
  @bindable stack = '';
  @bindable open: ((site: SourceSite) => void) | null = null;
  @bindable openInEditor: ((site: SourceSite) => void) | null = null;
}
