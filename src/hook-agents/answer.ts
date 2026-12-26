/** A list, or undefined when it is empty, which leaves it out of the answer */
export const filled = <T>(list: T[]) => (list.length ? list : undefined);

/** What a hook call answers; undefined when it fails, so one source never breaks the rest */
export function answer<T>(read: () => any): T | undefined {
  try {
    const value = read();
    return value?.error ? undefined : value;
  } catch {
    return undefined;
  }
}
