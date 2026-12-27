## Context
Real build at c9ec6d83: hook.js 259,976, hook-plugins.js 19,027, hook-agents.js 29,980, prehook.js 3,714. Bars: 260,000, 20,000, 30,000, 4,096.

Scratch builds with esbuild (hook 255,943 there, plugins 18,612, agents 29,671); only the differences count:

| Step | hook.js | hook-plugins.js |
|---|---|---|
| `record` with `watchProperty` out | -922 | +989, 16 bytes over the bar |
| `namesSecret`, `previewHolds`, `elementLabel` through `pluginKit()` | +166 | -226 |
| Both | -756 | +763, 210 left |
| `valueAt` out | -532 | +625, does not fit beside `record` |
| One minified style sheet for the picker's and the updates' labels | -430 | 0 |
| `getUpdateFlashes` out | -174 | 0 |

Not measured, seen as equal code in the built file: the empty DI row (119 bytes, twice), the `JUMP_TO_STATE` message (three times), the lookup of `au:resource:custom-element` beside `hostedV2`, "Path must be a non-empty string" and "Component is detached" (two and three times). Estimate: 250 to 350 together.

What the round needs, from prototypes: open dialogs 550, Hide values gap 124, writer behind a binding 209, handler and result in Updates 350. Together 1,233.

## Verify first
- Repeat the table with the real build after each step; write "before -> after" into the commit.
- The style sheet: does each rule of a label still win after the merge, also with forced colours? Compare computed styles in the unit tests, not only the text.
- The claim on a recording (`own`) is state of `hook.js`. Check that the moved `record` changes the same object, and that a stop from the panel still ends it.

## Decisions
- Order: the style sheet, the merges, then the kit with `record`. Goal: 1,400 bytes free in hook.js, at least 150 in hook-plugins.js (Validation in item 12 needs some) and 100 in hook-agents.js (`namesSecret` and `HIDDEN` through `parts`).
- `valueAt` stays in hook.js. It is the reserve, and it needs about 420 more bytes in hook-plugins.js first.
- `getUpdateFlashes` stays: it is a public method and tests read it.
- The check of "Let AI agents change the app", Hide values and the claim stay in hook.js.
- If the goal is missed, say what was tried. The room is spent in the order open dialogs, writer behind a binding, Updates; what does not fit goes to the backlog.

## Risks
- `aurelia_timeline` start, stop and status become answers that wait for the script. Rows do this already since round 97.
- A page can hold the hook of an older build: `installPlugins` must keep refusing a kit without the new helpers.

## Results
Real build, bytes after each step:

| Step | hook.js | hook-plugins.js | hook-agents.js |
|---|---|---|---|
| Before (ba359d62) | 259,976 | 19,027 | 29,980 |
| One style sheet for the labels | 259,415 | 19,027 | 29,980 |
| Repeated code merged | 257,275 | 19,027 | 29,980 |
| Kit and `parts` hand over the helpers, `record` moved | 256,519 | 19,760 | 29,902 |
| Left | 3,481 | 240 | 98 |

`prehook.js` stays at 3,714 (382 left). The goal of 1,400 bytes in hook.js and 150 in hook-plugins.js is met; hook-agents.js has 98 instead of 100.

Verify first:
- Style sheet: the shared rules stand behind the own rules of each label, so forced colours win over the picker's grey tag and the updates' strong outline. `tests/hook-label-styles.spec.ts` was green on the old rules first and compares computed styles, with and without forced colours.
- Claim: the moved `agentRecord` gets the object `own` of hook.js itself, and starts and stops through the hook's `configureTimeline`, so a stop or a start from the panel ends the claim as before (unit tests).

The merges gave more than the estimate of 250 to 350: 2,140 bytes. The list of names an expression reads now follows the table of expression parts that hook.js held already, and one loop does the search for the repeat context of a node, which stood there four times. Neither was in the plan.

Left out: `HIDDEN` does not go through `parts`, because the text itself is shorter than the way to it. `valueAt` stays as the reserve, and `getUpdateFlashes` stays.

`aurelia_timeline` start, stop and status are answers that wait for the script now. When it does not come within 5 s, they say that the extension did not answer and nothing records.
