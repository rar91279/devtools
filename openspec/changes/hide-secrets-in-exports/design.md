# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4 contracts unchanged; everything here is panel-side, after the values have arrived. No `types.ts` addition.

Writers out of DevTools: `store-tab.ts:714` (`downloadJson(..., JSON.stringify(this.shownState, null, 2))`), `profiler-tab.ts:457` (`saveProfileFile` in `profile-file.ts`, `JSON.stringify(saved, null, 2)`), `inspector-view.ts:1306` (`JSON.stringify(exportData, null, 2)` to the clipboard), `messaging-tab.ts:495` (clipboard), `property-list.ts:525` (`json ?? formatForClipboard(property.value)`; `json` is built in the page, at most 1 MB). Preferences: `src/sidebar/preferences.ts` keys, synced between surfaces by the existing settings rule.

## Decisions

**D1 One helper.** `hide-secrets.ts` exports `secretPattern(text): RegExp | null | 'invalid'` (empty → null, case-insensitive, no `g` flag) and `stringifyHidden(value, pattern, space = 2)`: `JSON.stringify` with a replacer that returns `"[hidden]"` for a key matching the pattern whose value is not `undefined`, at any depth, array items included (their keys are indexes and never match a word pattern). With `pattern === null` it is plain `JSON.stringify`.

**D2 Callers.** Store Export, inspector Export and Messaging Copy call `stringifyHidden` instead of `JSON.stringify`. Copy as JSON: when a pattern is set and the page returned `json`, the panel parses it and calls `stringifyHidden` (at most 1 MB, so the extra parse is bounded); the preview fallback (`formatForClipboard`) is a one-line preview, not JSON, and a matching row's own key is hidden by copying `"[hidden]"` when the row's own name matches.

**D3 Setting.** Pref `au-devtools.hideKeys`, default the pattern above; the Settings page shows it in the "General" group, after the Timeline buffer field, as a text field with the hint "Values of these keys are replaced with [hidden] in exported files and copied JSON. Leave empty to keep every value." An invalid pattern shows "Not a valid pattern; still using the last one." and does not persist.

**D4 Import.** Store Import of a file with `"[hidden]"` values imports them as the string; no restore (non-goal).

## Measurement

Not a performance item. The replacer adds one regex test per key on export; no measurement.

## Risks

- A key-name rule misses secrets under neutral names and hides harmless keys named like `sessionCount`; the guide says so and the field can be edited.

## As built

- Each caller reads the pattern at the moment it writes (`readHidePattern()` in `preferences.ts`, from the same localStorage key both surfaces use), so a change on either surface applies to the next export without passing the pattern through the shells. Profiler Save does not hide (review 2026-12-08): a profile holds only the file format's own keys (`id`, `url`, `name`, `type`, ...), the default pattern never matches them, and a custom pattern such as `id` turned them into `"[hidden]"` so Load rejected the file. Secrets in request URLs cannot be found by key name anyway.
- Messaging Copy and Copy as JSON get JSON text from the page; `hideInJson` parses it and writes it again with `stringifyHidden`. JSON the page cut at its 1 MB cap does not parse; then only string values of matching keys are replaced (a `shortcut:` comment marks it).
- Copy as JSON of a row whose own name matches copies `"[hidden]"`; an object value without page JSON goes through `formatForClipboard(value, pattern)`.
- The inspector Export holds `{ value, type }` per property, so a matching property becomes `"[hidden]"` as a whole.
- The Settings field trims the text; the shell announces "Hiding values of keys matching <pattern>" or "Exports keep every value".
- Fixture: besides `auth.token` in the v2 store state, `plain-note` on both fixtures holds `login = { user, password }` for the Copy as JSON e2e.
