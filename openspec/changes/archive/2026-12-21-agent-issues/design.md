## Context

Read on HEAD `47100ab0`. `build/hook.js` 250,061 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

- `src/hook/agent-tools.ts`: seven tools; `AREAS` has no issues area; `deps.hooks` gives every hook call; `deps.tree()` returns the tree whose nodes carry `pendingSince` / `pending` (`pending.ts annotate`, Aurelia 2, only while activation tracking is on).
- Errors: `hooks.getErrors()` (always on, `ErrorEntry` with `message`, `componentId`, `componentName`).
- Warnings: Timeline rows with `layer: 'warnings'` (`count`, `componentId`), only while recording (Q7).
- Slow interactions: `ProfileSnapshotV3.interactions` (`SlowInteraction`: `type`, `target`, `duration`, `componentId`, `componentName`), returned by `stopProfiling`; the profiler clears its copy at the next start.
- Unheard publishes: `hooks.getMessageLog()` entries (`delivered: []`, `framework`), only while the Messaging log records.
- Leaks: `leakCheck.finish` returns a `LeakReport` (`leaked: { name, count, reasons }[]`); the hook keeps nothing after it.
- Prototype of items 1-3 on HEAD (reverted): `hook.js` 250,061 to 251,952.

## Verify first

1. Activation tracking: when is `pending.setOn(true)` (install.ts:560)? If it is on only while a panel tab asks, stuck activations are listed only then: say so in `off` ("stuck activations need the Components tab open" or what the code says) instead of turning tracking on from the tool.
2. Slow interactions: does the profiler keep the last stopped profile's `interactions` until the next start (profiler.ts `interactions`)? If a getter for it costs fewer bytes than keeping the agent's own last stop result, read the profiler's copy, so a panel recording counts too; else keep the agent's last stop result and say "the last agent Profiler recording" in the description.
3. Unheard: the Messaging tab's 0-subscriber warning predicate; use the same one (framework messages and signals excluded as the tab does).
4. Leaks: where `finish` returns, keep `{ name, count, reason }` of each leaked row; cleared by `startLeakCheck` and page navigation. Strings only, no references.
5. Measure `build/hook.js`: at most +1,100.

## Decisions

**D1 A tool, not an area.** `aurelia_issues` is the agent's first call; its own name and a description that says "start here" find it faster than an area inside `aurelia_read`. No input.

**D2 Rank.** By kind, in this order: error, stuck activation, slow interaction, leak, warning, unheard publish. Within a kind: errors newest first, stuck activations oldest first, slow interactions longest first, leaks and warnings by count. Errors of one message are not merged (the Errors list does not merge them either).

**D3 Entry shape.** `{ kind, text, componentId?, componentName?, ms?, count? }`: `text` is the error message, the warning text, the interaction (`click button.save`), the message name, the leaked component name, or "Activating since N ms" — plain words only, no stacks (the agent reads them through `aurelia_read errors`). Cap 50 with `truncated: true`; masked through `mask`.

**D4 `off`.** An array of short sentences for each source that is not collecting; absent when all collect. Example: "Warnings: start a Timeline recording with the Warnings layer."

**D5 Leak rows.** `leaks.ts` keeps `lastLeaks` (strings and numbers) from the last `finish`; `hooks.getLastLeaks()` returns it. Aurelia 1 and 2 (the leak check runs on both).

## Not done

- Running a Check for leaks or a Profiler recording from the issues tool: the agent starts the Profiler with `aurelia_profiler`; the leak check needs the user's GC step in the panel.
- Turning on Timeline warnings or the Messaging log from this tool (Q7: warnings only while recording).
