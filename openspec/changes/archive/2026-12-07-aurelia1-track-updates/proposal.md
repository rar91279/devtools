## Why

"Which components re-render when I click?" is asked of every framework's devtools (angular #59057 14 👍, #61939, #68974; ember-inspector #1684; React users install React Scan for it). Aurelia 2 users have Track updates; on Aurelia 1 the Settings row is missing and Alt+U says "Track updates needs Aurelia 2". Critique complaint 3, proposal P3 of `docs/team/tool-critique-round-17.md`; also the Aurelia 1 parity item 5 of the former round 17 draft (architecture §22 R16-5).

Roadmap feature id: `aurelia1-track-updates` (roadmap "Next: round 17", item 6; architecture §23 R17-6).
Dependencies: round 16 `aurelia1-lookups-and-download` (v1 lookups in `src/hook/v1.ts`).

## What Changes

- Track updates works on Aurelia 1: outline flash, count badges, Clear counts, Alt+U, the Settings row, the inspector's Updates section and `getRecentUpdates`.
- The hook patches the Aurelia 1 binding prototypes found by shape (the prototype that owns `updateTarget`) and counts one update per call while the owner component is attached.
- "Track updates needs Aurelia 2" is removed.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-update-highlighting`: ADDED "Aurelia 1 update counting", "Aurelia 1 update owner"; MODIFIED "Update count hook contract", "Update highlighting error states", "Describe recent updates", "Clear counts in place", "Alt+U toggles Track updates".
- `component-inspector`: MODIFIED "Updates section".
- `devtools-settings`: REMOVED "Track updates only on Aurelia 2"; ADDED "Track updates row".

## Impact

`src/hook/updates.ts` (v1 path, no `unsupported`), `src/hook/v1-bindings.ts` (v1 binding owner index), `src/hook/overlay.ts` (`controllerRect` uses the v1 element), `src/sidebar/devtools-shell.ts` (Alt+U), `src/sidebar/components/settings-page.html|ts`, `src/panel/tabs/components-tab.html|ts` (Clear counts), `src/sidebar/components/inspector-view.html|ts` (Updates section), unit tests, `e2e/tests/aurelia1-devtools.spec.ts`, `e2e/tests/aurelia1-hook.spec.ts`. User guide "Track updates", "Aurelia 1 limitations"; Antora `settings.adoc`, `components.adoc`, `aurelia-1.adoc`.
