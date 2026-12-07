## Why

Aurelia's development builds print warnings (`[DEV:aurelia] …` and `AUR` codes in Aurelia 2, `WARN [logger]` through aurelia-logging in Aurelia 1) only to the Console, where they scroll away among other output. Ember, Svelte and React devtools show framework warnings with counts. Round 15 draft item 5.

Roadmap feature id: `aurelia-warnings` (roadmap "Next: round 15", item 5; architecture §21 R15-5).
Dependencies: none.

## What Changes

- While DevTools is open, the hook collects Aurelia warnings printed with `console.warn`, after the page's own `console.warn` ran.
- The Timeline gets a fifth layer, "Warnings": one row per distinct warning with its count, the message and the stack with Sources and Editor links.
- The Console output is unchanged; `console.warn` is the page's own again after opt-out.

Aurelia 1: the same, matching aurelia-logging's `WARN [` prefix.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Warnings layer rows", "Console stays the page's"; MODIFIED "Aurelia 1 supports Event bus, Navigation and Errors".
- `timeline-tab-ui`: ADDED "Warnings chip and detail"; MODIFIED "Aurelia 1 chips", "Layer chips filter capture and view".

## Impact

New `src/hook/warnings.ts` and `tests/hook-warnings.spec.ts`; `src/hook/install.ts`, `src/hook/timeline.ts` (layer), `src/shared/types.ts` (`TimelineLayer`, `TimelineRow.count`), `src/shared/devtools-optout.ts` (restore), `src/panel/tabs/timeline-tab.ts|html`; v2 fixture "Warn twice" button (rebuild `dist` and `dist-prod`), v1 fixture "Warn twice" button; `e2e/tests/timeline*.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Timeline tab"; Antora `timeline.adoc`.
