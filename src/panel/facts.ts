/** One row of a detail facts list (`dl.facts`) */
export interface Fact { term: string; value: string }

/** Facts as plain text: no JSON quotes, and no row whose value is undefined or null; callers pass `|| undefined` for their own optional fields */
export const facts = (entries: Record<string, unknown>): Fact[] =>
  Object.entries(entries).filter(([, value]) => value != null).map(([term, value]) => ({ term, value: typeof value === 'string' ? value : JSON.stringify(value) }));
