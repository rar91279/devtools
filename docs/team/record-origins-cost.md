# What Record origins costs

Round 94, item 12 (`record-origins-cost`). Measured only: the setting stays off by default, and the user decides.

**Status: complete. QA measured Chrome on 2026-12-24. The Chrome columns count; Bun runs JavaScriptCore, Chrome runs V8.**

## When a stack is taken

- **Publish:** only while the message log records. That starts when the Messaging tab is opened, or with a reload that records from page start, and stops with Pause. The framework's own messages (router, i18n) take a stack too; a message an exclude rule drops does not.
- **Dispatch:** from the moment the store is read, so once the Store tab is opened, the Performance panel track is on, or a reload records from page start. Pausing the Store log does not stop the stacks: the stack is taken in `dispatch`, before the log decides whether to keep the action. An action that is not an object takes none.
- **Off:** one flag check. A unit test in `tests/hook-origins.spec.ts` proves that no `Error` is created.
- Publish and Dispatch from the extension's own tabs never take a stack.

Each stack reads up to 30 frames and keeps up to 20.

## Time per call

- Each number is the time spent inside `publish` or `dispatch`, in microseconds. 1,000 µs are 1 ms.
- Median: of 15 runs of 1,000 calls each, off and on in turn. Slowest: the slowest single call of those 15,000.
- Small: one more subscriber, each call waits for the one before. Busy: 200 more subscribers, 1,000 calls in a row.
- Frames: how deep the app's own code is at the call.
- Aurelia 1's store queues actions, so its busy dispatch shows only the queueing; the stack is taken in that part.

| Version | Call | Page | Frames | Bun off | Bun on | Bun difference | Bun slowest off | Bun slowest on | Chrome off | Chrome on | Chrome difference | Chrome slowest off | Chrome slowest on |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Aurelia 2 | publish | small | 5 | 1.5 | 13.6 | 12.1 | 1448 | 1760 | 1.9 | 13.7 | 11.8 | 300 | 600 |
| Aurelia 2 | publish | small | 40 | 1.6 | 25.2 | 23.6 | 1615 | 2107 | 1.9 | 28.2 | 26.3 | 500 | 1000 |
| Aurelia 2 | publish | busy | 5 | 9.8 | 22.4 | 12.5 | 3044 | 1701 | 4.6 | 18.1 | 13.5 | 2100 | 1900 |
| Aurelia 2 | publish | busy | 40 | 7.5 | 31.1 | 23.6 | 2532 | 2634 | 5.2 | 32.8 | 27.6 | 1500 | 1800 |
| Aurelia 2 | dispatch | small | 5 | 5.6 | 18.3 | 12.8 | 58 | 1452 | 11.9 | 29.7 | 17.8 | 1900 | 1800 |
| Aurelia 2 | dispatch | small | 40 | 6.0 | 30.6 | 24.7 | 1234 | 1503 | 11.6 | 42.9 | 31.3 | 1100 | 1400 |
| Aurelia 2 | dispatch | busy | 5 | 8.7 | 20.0 | 11.3 | 1874 | 223 | 12.8 | 28.9 | 16.1 | 1300 | 1500 |
| Aurelia 2 | dispatch | busy | 40 | 7.9 | 31.5 | 23.6 | 1308 | 2595 | 13.4 | 45.3 | 31.9 | 1300 | 1800 |
| Aurelia 1 | publish | small | 5 | 1.8 | 14.2 | 12.4 | 1217 | 2748 | 1.9 | 14.2 | 12.3 | 200 | 500 |
| Aurelia 1 | publish | small | 40 | 1.8 | 25.7 | 23.9 | 1918 | 2352 | 1.9 | 28.2 | 26.3 | 500 | 700 |
| Aurelia 1 | publish | busy | 5 | 9.1 | 22.9 | 13.8 | 3184 | 3198 | 4.8 | 18.3 | 13.5 | 1600 | 1700 |
| Aurelia 1 | publish | busy | 40 | 9.3 | 35.3 | 26.0 | 3149 | 3331 | 5.1 | 32.5 | 27.4 | 2100 | 2000 |
| Aurelia 1 | dispatch | small | 5 | 2.9 | 15.9 | 13.0 | 1391 | 4470 | 5.1 | 24.6 | 19.5 | 1600 | 2100 |
| Aurelia 1 | dispatch | small | 40 | 2.9 | 30.0 | 27.2 | 1663 | 2168 | 5.6 | 39.9 | 34.3 | 7900 | 1600 |
| Aurelia 1 | dispatch | busy | 5 | 0.3 | 11.1 | 10.8 | 12 | 1467 | 0.6 | 13.9 | 13.3 | 100 | 1200 |
| Aurelia 1 | dispatch | busy | 40 | 0.3 | 21.8 | 21.5 | 19 | 2513 | 0.6 | 30.3 | 29.7 | 200 | 2400 |

Bun 1.4.2, Windows 11, 2026-12-24, second of two runs; the medians of the two runs differ by about 2 µs at most. The slowest calls are mostly 1 to 4 ms with the setting off too, so they do not measure the setting; garbage collection is the likely reason.

Headless Chrome, alone on the same machine, first of two runs. The differences of the two runs are at most 3 µs apart, except one: Aurelia 2, dispatch, busy, 40 frames took 41 µs in the second run instead of 32. Chrome's timer counts in steps of 100 µs, so its slowest calls are rounded.

What Chrome shows:

- A stack adds 12 to 20 µs from 5 frames and 26 to 41 µs from 40 frames. Every median difference stays under the budget of 50 µs.
- 1,000 messages in one go take 12 to 28 ms longer, 1,000 actions 13 to 41 ms.
- The slowest calls are 0.5 to 3.6 ms with the setting on and up to 8.6 ms with it off, so they do not measure the setting.

What Bun shows:

- A stack adds 11 to 14 µs from 5 frames and 22 to 27 µs from 40 frames. Both versions, both calls and both pages are alike: the depth decides, not the page.
- 1,000 messages in one go take 11 to 27 ms longer. That is up to one or two dropped frames; a click that sends five messages does not notice.
- The budget in `architecture.md` 15.3 is 50 µs per call. Bun stays under it.

## Memory of full logs

500 messages and 500 actions, each with a stack of 20 frames, one byte per character. The frames have a dev-server URL of about 80 characters.

| | Off | On, Bun | On, Chrome | Heap in Chrome, on minus off |
|---|---|---|---|---|
| Messages, characters | 0 | 1,049,500 | 1,049,500 | |
| Actions, characters | 0 | 1,047,401 | 1,047,401 (Aurelia 1: 1,026,443) | |
| Both logs | | | | 2.0 MB on both versions |

That is about 2,100 characters per record and 2 MB for both logs, just over the 2 KB per record in the budget. The panel reads the same text from the page, so it holds a second copy. The logs are capped, so it does not grow further; each further store has its own log.

## Recommendation

QA recommends **on**. The rule set before the measurement was: on when, in Chrome, every median difference stays under 50 µs and the heap grows by less than 3 MB. The largest difference is 41 µs and the heap grows by 2.0 MB. Not measured: a call deeper than 40 frames and a slow computer. The default stays off until the user decides.

What the user would notice if it were on:

- "Dispatched from" and "Published from" are filled for every record, without turning anything on first.
- An app that sends thousands of messages at once gets slower while DevTools is open and the tab has been used.
- If the default changes, the Store's stacks should also stop while its log is paused.

## Run it again

- Bun: `ORIGINS_BENCH=1 bun test tests/hook-origins-bench.spec.ts`. It uses the real event aggregators and stores from the fixtures' `node_modules`, so install the fixtures first.
- Chrome, alone on the machine, after `bun run build`: `ORIGINS_BENCH=1 bun x playwright test --config=e2e/playwright.config.ts origins-cost`. It prints the same table rows, the characters and the heap difference for both versions.
- Both run `e2e/helpers/origins-bench.ts`. The Bun run sets `Error.stackTraceLimit` to 30 itself, because Bun ignores the hook's own change of it once the code is warm and then keeps 10 frames. Node, which runs V8 like Chrome, does not.
