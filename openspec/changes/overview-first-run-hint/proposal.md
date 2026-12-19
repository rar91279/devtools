## Why

The user answered U3 YES (2026-12-19): a one-line first-run hint on Overview ("Alt+P picks a component. Ctrl+K finds any tab or component", with the real shortcut texts) until the picker or the palette is first used; remembered in the existing preferences storage (no new permission), dismissible, no own setting. Round 69's UX review (top 7) found that new users do not find the picker and the palette.

Feature id: `overview-first-run-hint` (round 72 item 3). Dependencies: `overview-first-and-i18n-columns` (Overview is the first tab, archived), the command palette (archived). 0 hook bytes.

Aurelia 1: works as before; the hint is panel code and shows on both versions.

## What Changes

- Overview shows one line, "Alt+P picks a component. Ctrl+K finds any tab or component." (Cmd+K on macOS), above the app sections while the page is detected, with a "Dismiss" button.
- The hint goes for good when the panel's picker starts (button, Alt+P or palette), when the palette opens (Ctrl+K / Cmd+K), or on Dismiss; one `localStorage` key in the existing preferences, no setting, no permission.

## Capabilities

### Modified Capabilities
- `overview-tab`: first-run hint.

## Impact

- `src/sidebar/preferences.ts` (one key), `src/panel/panel-app.ts` (state, hide on picker and palette), `src/panel/tabs/overview-tab.ts|html|css`.
- Unit: `tests/overview-tab.spec.ts`, `tests/panel-app.spec.ts`.
- e2e (written, QA runs): a hint test in the command palette or Overview spec; `e2e/docs/screenshots.spec.ts` marks the hint used before the shots so `overview.png` keeps showing the Overview without it.
- Docs: `docs/user-guide.md` Overview section, Antora `overview`.
