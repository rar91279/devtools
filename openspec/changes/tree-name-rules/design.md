# Design

## Context

HEAD `23dcbff1` (names binding, lines not). `TreeHide` (`preferences.ts:16`) holds `templateControllers`, `attributes`, `framework`; `SHOW_ALL_ROWS` (:22); `parseTreeHide` (:24) reads the stored JSON. Settings "Components tree" (`settings-page.html:79-95`) shows three boxes and round 29's separate "Show hidden (cached) components" (`treeCached`, :93). `components-tab.ts`: `hideFlagOf` (:176) returns the flag that hides a node, `hiddenRowIds` (:182), `withoutRows` (:200) moves children up, `hiddenIds` getter (:656), `showSelection` (:695) turns off the flag that hides the selection. `devtools-shell.ts` `treeHideAnnouncement` (:839).

## Decisions

**D1 Setting.** `TreeHide` gains `names: string` and `namesOn: boolean`; `SHOW_ALL_ROWS` gets `names: ''`, `namesOn: false`; `parseTreeHide` fills missing fields with those defaults, so stored values from before stay valid. ASK USER default: one rule, case-insensitive, with an on/off checkbox.

**D2 Match.** The `RegExp` (`new RegExp(names, 'i')`) is built once per setting change (a cached field keyed by the string), never per row; an invalid string gives `null` and hides nothing. `hideFlagOf` returns `'names'` when `namesOn` and the regex tests the node's `name` or `tag`. Template-controller and attribute flags keep their order before it.

**D3 Show it.** `showSelection` sets `namesOn: false` when the flag is `'names'`; the text stays.

**D4 Settings UI.** One row after the Framework box and before the cached box: checkbox "Hide components whose name matches" and a text input (`aria-label` "Name pattern", placeholder `^ux-`); the field emits 300 ms after the last keystroke; an invalid pattern shows "Not a valid regular expression" under it (`role="alert"` text tied by `aria-describedby`). Getters in `settings-page.ts` for the error, no template expressions. Spacing from the `--space-*` scale.

**D5 Announcement.** `treeHideAnnouncement` names the rule ("Hiding components matching ^ux-").

**D6 Settings order.** `e2e/tests/performance-track.spec.ts` lists every settings checkbox in order: it gains the new box (round 29 QA lesson).

No `types.ts` change (the setting lives in `preferences.ts`); architecture §4 contracts unchanged.

## Measurement

Components filter time on `?many=1000` with a rule that matches 100 rows against no rule (median of 7, three runs), before (task 1.1) and after (task 5.2).

## Results

Components search time (`item` on `?many=1000`, median of 7, three runs, ms; `NAME_RULE_MEASURE=1 bun x playwright test e2e/tests/tree-name-rules-devtools.spec.ts -g measure`). No fixture names exactly 100 rows, so the heavy case is `^many-item$`, which hides all 1,000 `many-item` rows, and `^zzz-` is a rule that matches nothing.

| | Before (015d3c01, rule ignored) | After, run 1 | After, run 2 |
|---|---|---|---|
| No rule | 7.8 / 6.8 / 6.8 | 7.4 / 7.0 / 8.2 | 7.4 / 6.9 / 6.2 |
| Rule matching no row | 6.6 / 6.6 / 6.4 | 10.0 / 8.0 / 6.7 | 6.2 / 6.0 / 6.4 |
| Rule matching 1,000 rows | 6.2 / 6.2 / 6.6 | 3.7 / 3.4 / 4.2 | 3.2 / 3.5 / 4.1 |

Within noise with a rule that matches nothing (run 1's 10.0 did not repeat); faster when the rule hides rows, because fewer rows are searched and rendered.

## Findings

- The field saves whatever the user typed, a broken expression included, so a broken rule hides nothing (item note) instead of keeping the last valid one. The error shows at once on each key; the save waits 300 ms, and leaving Settings sooner saves at once.
- `hideFlagOf` now takes the setting and returns the flag that is on and hides the row; a template controller with its own flag off can still be hidden by the rule, and Show it then turns the rule off.
- `nameRulePattern` in `preferences.ts` keeps one cached `RegExp` keyed by the text, so the tree builds it once per change and the Settings page's error check reuses it.
- Components only now keeps the rule's fields instead of writing only the three kind flags.
- The announcement reads "Tree rows hidden: …, components matching ^ux-", in the existing list form rather than a separate sentence.
- The text field has no wrapping label: its name is `aria-label` "Name pattern", so the checkbox list in Settings stays one label per box.

## Risks

Low. A heavy regex runs once per row per tree change; built once, `test` only.
