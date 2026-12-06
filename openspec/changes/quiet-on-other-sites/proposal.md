## Why

The pre-hook runs on every site and frame. Checked against the code (2026-12-06): on a page without Aurelia it leaves an `Object.prototype.eventLookup` setter (`trapEventAggregators` in `src/hook/subscribe-recorder.ts`) and a getter/setter `__REDUX_DEVTOOLS_EXTENSION__` that returns a `Proxy` shim, for the life of the page. Both are removed only when the page opts out. That breaks our own spec ("Pre-hook is inert on non-Aurelia pages ... SHALL NOT patch prototypes") and is the kind of side effect that makes users blame an extension for breaking unrelated sites (a common complaint about Angular, Redux and React DevTools, `tool-comparison-round-14.md`).

Roadmap feature id: `quiet-on-other-sites` (roadmap "Next: round 14", item 2; architecture §20 R14-2).
Dependencies: none.

## What Changes

- 3 seconds after the page's `load` event, when no Aurelia app was detected and no event aggregator was seen, the pre-hook removes the `eventLookup` setter and gives `__REDUX_DEVTOOLS_EXTENSION__` back as it was (keeping a real extension that was assigned meanwhile). Its event listeners and the hook object stay, so an app that starts later is still detected.
- The built pre-hook stays at most 3940 bytes (today's size): the new code is paid for by removing the pre-hook's duplicate `__AURELIA_DEVTOOLS_VERSION__` write, the opt-out helper's default parameters and the second 200 constant.
- The user guide gets a "What the extension does on other pages" section (permissions, what runs on non-Aurelia pages, nothing is sent anywhere).

Aurelia 1: same behaviour (`aurelia-composed` counts as detected; `aurelia-event-aggregator` instances count as seen).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `page-prehook`: MODIFIED "Pre-hook is inert on non-Aurelia pages"; ADDED "Pre-hook stands down on pages without Aurelia".

## Impact

`src/prehook/prehook.ts`, `src/shared/devtools-optout.ts` (parameters required), `src/sidebar/sidebar-debug-host.ts` (version fallback reads `__AURELIA_DEVTOOLS_DETECTED_VERSION__`), `tests/prehook.spec.ts` (size limit 3940), `e2e/tests/prehook.spec.ts` (`non-aurelia.html`), `openspec/specs/page-prehook`, user guide, Antora `troubleshooting.adoc`.
