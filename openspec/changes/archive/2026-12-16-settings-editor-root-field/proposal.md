## Why

Round 51 UX 14 (`ux-51.md`, backlog round 51): the Settings Editor block reads as broken on the common dev-server case. With no saved root the Project root field is empty with the detected path as a grey placeholder, the same path is printed again below ("Detected from your dev server: …") and a "Use this folder" button follows, although Open in editor already uses the detected folder. The backlog asked for one design pass after the per-origin root settled; `round-51-defects` fixes the last root defect first, so this runs after it (roadmap "Next: round 52", order 3). Feature id: `devtools-settings`; depends on `round-51-defects` (same `EditorOpener` origin code).

## What Changes

- With no saved root and a detected folder, the Project root field shows the detected path as its value (normal text, editable), with one short note "From your dev server." under it; no repeated path, no "Use this folder" button. Nothing is stored until the user types.
- Typing a folder saves it as today; clearing the field removes the saved root and the field shows the detected path again with the note.
- With a saved root that differs from the detected folder, the hint "Your dev server reports a different folder: <root>." and "Use this folder" stay.
- Without a detected folder nothing changes (empty field, placeholder).

## Capabilities

### Modified Capabilities
- `devtools-settings`: detected project root display and the "Use this folder" rule.

## Impact

`src/sidebar/components/settings-page.ts|html`, `tests/settings-page*.spec.ts`, the Settings e2e on the v2 fixture, `docs/user-guide.md` and the Antora settings page (one sentence), the Settings docs screenshot. No `types.ts` change, no dependency, permission or pre-hook byte. v1: same as v2 (the detected folder comes from the dev server, not the framework).
