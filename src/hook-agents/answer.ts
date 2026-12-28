/** A list, or undefined when it is empty, which leaves it out of the answer */
export const filled = <T>(list: T[]) => (list.length ? list : undefined);

/** The first entries of a list, then how many more there are, in the shape of an entry */
export const first = <T>(list: T[], max = 100, more = (text: string): unknown => text) => (list.length > max ? [...list.slice(0, max), more(`and ${list.length - max} more`) as T] : list);

/** How many entries of the list are beyond the first `max`; undefined when none is */
export const moreThan = (max: number, list: unknown[]) => Math.max(0, list.length - max) || undefined;

/** What a hook call answers; undefined when it fails, so one source never breaks the rest */
export function answer<T>(read: () => any): T | undefined {
  try {
    const value = read();
    return value?.error ? undefined : value;
  } catch {
    return undefined;
  }
}
