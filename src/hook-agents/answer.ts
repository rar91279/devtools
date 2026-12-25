/** What a hook call answers; undefined when it fails, so one source never breaks the rest */
export function answer<T>(read: () => any): T | undefined {
  try {
    const value = read();
    return value?.error ? undefined : value;
  } catch {
    return undefined;
  }
}
