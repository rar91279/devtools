## Why

Round 84 Messaging and Plugins small findings of `docs/team/tab-review-2026-12-21.md` still open at HEAD: 3.54 (a message's Received by rows read differently from Subscribers rows: the bundle site as text and a "Select in Components" button), 3.56 and 3.57 (the Dialogs panel shows an Order column, `true`/`false` for modal and lock, a picker for one dialog, and an empty-string row when no dialog is open), 3.58 (own-tab link rows say "built-in" and count as panels) and the Plugin API finding 3.75 (an ignored registration is silent). True at HEAD: 3.55 (the Subscribers status bar already has one item per group, round 81).

## What Changes

- Received by rows: the handler, its `subscribeOnce` / `bound` words, then the owner as a link (`<owner>`, title "Select <owner> in Components"); the subscribe site moves into the Sources button's title ("Open onUserSaved in Sources (app.ts:39)"). A row without a Sources target keeps the site as muted text.
- Dialogs panel (Aurelia 1 and 2): no Order column; Modal and Lock as words in one State column ("modal", "locked", "modal, locked", empty); the Close dialog list only with two or more open dialogs (one dialog: the button alone closes it); with none open, the summary "No dialog is open." and no table row.
- Plugins tab: link rows for i18n and Validation say "own tab" and the status bar counts only plugin panels.
- Plugin API: a registration that is ignored (no `api: 2`, no `id` or no `label`) logs one `console.warn` naming what is missing.

## Capabilities

### Modified Capabilities
- `messaging-tab`: Received by rows like Subscribers rows.
- `plugin-api`: Dialogs table, Close dialog choices, empty summary; warning on an ignored registration.
- `plugin-ui`: "own tab" link rows outside the panel count.

## Impact

`src/panel/tabs/messaging-tab.ts|html`, `src/hook/plugins/dialog.ts`, `src/hook/plugins.ts`, `src/panel/tabs/plugins-tab.ts|html`, unit specs, the Messaging and Plugins e2e, `plugins.adoc`, `messaging.adoc`, `docs/user-guide.md`. Hook budget: `hook.js` at most +150 (dialog about even, the warning about +100); `hook-plugins.js` and the pre-hook unchanged.
