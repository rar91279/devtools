// For "nothing more arrived" checks: waits on the reads themselves instead of a fixed sleep.

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads every 100 ms and returns the value once it has not changed for `settle` ms; throws if it still changes after `timeout` ms */
export async function stable<T>(read: () => Promise<T>, { settle = 300, timeout = 5000 } = {}): Promise<T> {
  const start = Date.now();
  let value = await read();
  let json = JSON.stringify(value);
  let since = Date.now();
  while (Date.now() - since < settle) {
    if (Date.now() - start > timeout) throw new Error(`Still changing after ${timeout} ms: ${json}`);
    await pause(100);
    value = await read();
    const next = JSON.stringify(value);
    if (next !== json) {
      json = next;
      since = Date.now();
    }
  }
  return value;
}
