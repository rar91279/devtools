# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1 and M2 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.

## 2. Hook

- [ ] 2.1 Unit first (D1): 100 publishes before a pull emit one `message-logged`; after `getMessageLog` the next publish emits again; nothing is emitted while recording is off.
- [ ] 2.2 Implement D1; `HookEventKind` gains `message-logged`; `install.ts` passes `stream.emit`.

## 3. Panel

- [ ] 3.1 Unit first (D2, fake timers): an idle visible Messages view makes no `getMessageLog` eval in 5 s; one notice makes one pull; a notice during a pull makes one more pull after it; activation, navigation, Clear and Resume pull once; hidden or paused, a notice makes no pull; Subscribers re-reads the snapshot once when a pull brings new messages.
- [ ] 3.2 Implement D2 and `DevtoolsShell.onMessagesLogged`; remove `MESSAGE_POLL_MS` and the timer.

## 4. Close

- [ ] 4.1 Measure after: M1 and M2 on the item's last commit; numbers here next to 1.1.
- [ ] 4.2 E2E: `messaging-panel`, `messaging-devtools` green (the counter's messages appear within 1 s of a click); Aurelia 1 messaging specs three times; full unit suite.
- [ ] 4.3 Sync specs `messaging-tab`, `message-bus-inspection`; `openspec validate messages-pull-on-event --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
