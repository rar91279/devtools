export interface OriginsTarget {
  hook: any;
  ea: any;
  dispatch: () => unknown;
  /** One more store subscriber; returns how to remove it */
  listen: () => () => void;
}

export interface OriginsCase {
  call: 'publish' | 'dispatch';
  frames: 5 | 40;
  page: 'small' | 'busy';
}

/** Microseconds spent inside the call: the median of the runs, and the slowest single call of all runs. */
export interface OriginsTimes { median: number; slowest: number }

export interface OriginsLogs { messages: number; actions: number; messageChars: number; actionChars: number }

export interface OriginsBench {
  time(test: OriginsCase): Promise<{ off: OriginsTimes; on: OriginsTimes }>;
  /** Fills both 500-entry logs with one setting and counts the characters of the kept stacks */
  fill(on: boolean): Promise<OriginsLogs>;
}

export const ORIGINS_CASES: OriginsCase[] = (['publish', 'dispatch'] as const).flatMap((call) =>
  (['small', 'busy'] as const).flatMap((page) => ([5, 40] as const).map((frames) => ({ call, page, frames }))));

/** Runs in the inspected page too, so it uses nothing from this module. */
export function createOriginsBench({ hook, ea, dispatch, listen }: OriginsTarget): OriginsBench {
  const RUNS = 15;
  const CALLS = 1000;
  const BUSY_SUBSCRIBERS = 200;
  const CHANNEL = 'bench:origins';
  // Frames need a URL to be kept, as an app's frames have one
  const nest: (depth: number, run: () => unknown) => unknown = (0, eval)(
    `(function updateOrderTotal(depth, run) { return depth ? updateOrderTotal(depth - 1, run) : run(); })
//# sourceURL=http://localhost:4173/src/components/order-list/order-list.ts?t=1766550000000`);
  const calls = {
    publish: () => void ea.publish(CHANNEL, { id: 1 }),
    dispatch,
  };

  async function run({ call, frames, page }: OriginsCase): Promise<{ mean: number; slowest: number }> {
    const pending: unknown[] = [];
    let slowest = 0;
    let total = 0;
    for (let i = 0; i < CALLS; i++) {
      const start = performance.now();
      const result = nest(frames - 1, calls[call]);
      const spent = performance.now() - start;
      total += spent;
      slowest = Math.max(slowest, spent);
      if (page === 'busy') pending.push(result);
      else await result;
    }
    await Promise.all(pending);
    return { mean: (total / CALLS) * 1000, slowest: slowest * 1000 };
  }

  function subscribe(count: number): () => void {
    const undo = Array.from({ length: count }, () => {
      const subscription = ea.subscribe(CHANNEL, () => undefined);
      const unlisten = listen();
      return () => {
        subscription.dispose();
        unlisten();
      };
    });
    return () => undo.forEach((remove) => remove());
  }

  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const summary = (runs: { mean: number; slowest: number }[]): OriginsTimes => ({
    median: median(runs.map((r) => r.mean)),
    slowest: Math.max(...runs.map((r) => r.slowest)),
  });
  const chars = (rows: { stack?: string }[]) => rows.reduce((sum, row) => sum + (row.stack?.length ?? 0), 0);

  hook.configureMessageLog({ recording: true });
  hook.getStoreSnapshot();

  return {
    async time(test) {
      const unsubscribe = subscribe(test.page === 'busy' ? BUSY_SUBSCRIBERS : 1);
      const off: { mean: number; slowest: number }[] = [];
      const on: { mean: number; slowest: number }[] = [];
      try {
        // Full logs and warm code first: a log that still grows makes each later call dearer
        for (const value of [true, false]) {
          hook.setOriginCapture(value);
          await run({ ...test, page: 'busy' });
        }
        for (let i = 0; i < RUNS; i++) {
          const order = i % 2 ? [true, false] : [false, true];
          for (const value of order) {
            hook.setOriginCapture(value);
            (value ? on : off).push(await run(test));
          }
        }
      } finally {
        hook.setOriginCapture(false);
        unsubscribe();
      }
      return { off: summary(off), on: summary(on) };
    },
    async fill(on) {
      hook.setOriginCapture(on);
      await run({ call: 'publish', frames: 40, page: 'busy' });
      await run({ call: 'dispatch', frames: 40, page: 'busy' });
      hook.setOriginCapture(false);
      const { entries } = hook.getMessageLog();
      const { actions } = hook.getStoreSnapshot();
      return { messages: entries.length, actions: actions.length, messageChars: chars(entries), actionChars: chars(actions) };
    },
  };
}

export const originsRow = (version: number, { call, page, frames }: OriginsCase, { off, on }: { off: OriginsTimes; on: OriginsTimes }): string =>
  `| ${[`Aurelia ${version}`, call, page, frames, off.median.toFixed(1), on.median.toFixed(1), (on.median - off.median).toFixed(1), off.slowest.toFixed(0), on.slowest.toFixed(0)].join(' | ')} |`;

export const ORIGINS_HEAD = '| Version | Call | Page | Frames | Off, median µs | On, median µs | Difference µs | Off, slowest µs | On, slowest µs |';
