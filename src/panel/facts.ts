/** One row of a detail facts list (`dl.facts`) */
export interface Fact { term: string; value: string }

const empty = (value: unknown): boolean => value === undefined || value === null || value === '' || value === 0 || value === 'none';

/** Facts as plain text: no JSON quotes, and no row whose value is empty, "none" or 0 */
export const facts = (entries: Record<string, unknown>): Fact[] =>
  Object.entries(entries).filter(([, value]) => !empty(value)).map(([term, value]) => ({ term, value: typeof value === 'string' ? value : JSON.stringify(value) }));
