## Why

A Warning row in the Timeline says what Aurelia printed and where in the code, but not which component it came from; the guide says so ("Which component caused the warning is not shown"). Every other component row (events, watched changes, lifecycle) already carries `componentId` and `componentName`, so the panel shows the Component column, the Component section with its link and "Exclude <name>" for them. Round 60 freed hook bytes (`build/hook.js` 246,667 of 249,800), so this hook-side row can now be built.

Feature id: `warning-owners` (roadmap round 61 item 1; backlog Post-RC1 parity gap 8, "Warnings attributed to components"). Dependencies: none.

## What Changes

- The hook knows the component running at the moment of a warning: the custom element whose lifecycle wrapper is on the stack (Aurelia 2 `activate`/`deactivate`, Aurelia 1 `bind`/`attached`/`detached`/`unbind`), else the owner of the recorded event handler that is running. A Warning row gets that component's `componentId` and `componentName`.
- The panel needs no new UI: Warning rows with a component show it like other component rows (Component column, Component section, link, hover highlight, Exclude).
- Not built: a per-component warning badge in the Components tree. Warnings exist only while the Timeline records, and the Timeline's Component column and filter already group them; a badge needs its own count channel (like `getErrorCounts`). Recorded in the backlog.

Aurelia 1: the same, through the Aurelia 1 lifecycle wrapper and the shared event wrapper.

## Capabilities

### Modified Capabilities
- `timeline-recording`: Warning rows name the component running when the warning was printed.

## Impact

- `src/hook/timeline.ts` (current component during the lifecycle and event wrappers, `recordWarning`), `src/hook/v1-timeline.ts` (Aurelia 1 lifecycle wrapper), unit tests in `tests/hook-timeline*.spec.ts`, the Timeline e2e on both fixtures.
- Hook bytes: about 250; the build bar stays 249,800.
- `docs/user-guide.md` (Warnings), `docs/antora/modules/ROOT/pages/timeline.adoc`.
- No new dependency, permission, manifest change or pre-hook change.
