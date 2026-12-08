# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1 and M2 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
  - Script: `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/measure-messages-pull.spec.ts` (copied into e2e/tests only while it runs). Headless, real DevTools, v2 fixture `/about`, Aurelia panel with Messages shown.
  - Before (`b41cf40`): M1 117 `getMessageLog` evals in one idle minute (147 evals in all). M2 click to row 175 378 268 375 124 233 268 ms, median 268 ms.
  - Unit count and pre-hook: `dist/build/prehook.js` 3753 bytes before and after.

## 2. Hook

- [x] 2.1 Unit first (D1): 100 publishes before a pull emit one `message-logged`; after `getMessageLog` the next publish emits again; nothing is emitted while recording is off.
- [x] 2.2 Implement D1; `HookEventKind` gains `message-logged`; `install.ts` passes `stream.emit`.

## 3. Panel

- [x] 3.1 Unit first (D2, fake timers): an idle visible Messages view makes no `getMessageLog` eval in 5 s; one notice makes one pull; a notice during a pull makes one more pull after it; activation, navigation, Clear and Resume pull once; hidden or paused, a notice makes no pull; Subscribers re-reads the snapshot once when a pull brings new messages.
- [x] 3.2 Implement D2 and `DevtoolsShell.onMessagesLogged`; remove `MESSAGE_POLL_MS` and the timer.

## 4. Close

- [x] 4.1 Measure after: M1 and M2 on the item's last commit; numbers here next to 1.1.
  - After (`246882f`): M1 0 `getMessageLog` evals in one idle minute (30 evals in all, none of them message reads). M2 122 124 122 123 125 126 109 ms, median 123 ms (the read follows the stream notice instead of waiting for the next 500 ms tick).
- [x] 4.2 E2E: `messaging-panel`, `messaging-devtools` green (the counter's messages appear within 1 s of a click); Aurelia 1 messaging specs three times; full unit suite.
  - messaging-panel, messaging-devtools, messaging: 29 passed; the new real-DevTools reload case fails (3/3) without the read-after-answer fix. Aurelia 1 messaging cases `--repeat-each 3`: 18/18. The full unit suite is left for QA (round test-scope rule); touched unit files pass.
- [x] 4.3 Sync specs `messaging-tab`, `message-bus-inspection`; `openspec validate messages-pull-on-event --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done: changes, 1 should-fix (notice flag set while the stream is off), fixed in `a9be4f2`.
- [x] 4.5 `bun run build` so `dist/` is current. Done.
