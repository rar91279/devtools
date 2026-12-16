## Context

Contracts: architecture section 4 (pull through `inspectedWindow.eval`, push through the event stream). No new `types.ts` entries.

## Decisions

**D1 Services keeps its State objects.** `loadState` no longer assigns the hook's array as is. A function `keepProperties(previous, next)` returns `previous` when both lists have the same names in the same order, after writing each new row into the old object with `applyPushedValue(old, next.value, next.type)` (and `applyExpandedValue` for an expanded row whose new read carries children); otherwise it returns `next`. Rows the user is editing (`isEditing`) keep their field text: the push only changes the value shown once the field closes, as on the Components inspector. Cost: one pass over at most the State rows per poll, no extra eval. Rejected: pausing the poll while a field or menu is open (the menu state lives in `property-list`, and the value would go stale); comparing JSON (allocates every 2 s and still drops the rows when a value changes).

**D2 Reproduce item 5 on Aurelia 1 first.** E2e on the v1 fixture (`e2e/fixtures/aurelia1-app`, spare ports from the test config, never 4181): open Services, select the created singleton with State (the fixture's counter service), edit a value and press Enter, click the next value at once and type: the field stays open and the write lands; open the row's More actions and pick "Copy value": the menu stays until the pick and the copy happens; wait past one poll (2.5 s) with a field open: it stays. Same spec on the v2 fixture.

**D3 Measure item 7 before the fix.** On the v1 fixture, click `button.scope-ping` with Timeline recording, then in the page read `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimelineTarget(<row id>)`, the row id the panel holds, and the `navigate` result and frame. Fix the first step that differs from v2, in shared code (the map key, the v1 wrapper passing the Listener as `this`, or the frame). Record the step in Results.

**D4 Visible reveal failure.** `revealTarget` keeps announcing and also sets `revealNote`, shown as `<p class="empty small">` under the detail links until the selection changes. Same texts as the announcements.

## Risks

- D1 must not keep a stale object when the service instance changes (new singleton after a container change): `selectContainer` and `selectService` already clear `stateProperties`, so the merge only runs for the same selection.

## Results

- Item 5: `e2e/tests/services-edit-devtools.spec.ts` failed before the fix on both fixtures (v1 4175 and v2 4192): the second field and the field held over a poll lost focus (`Edit user` expected, nothing focused). After D1 (`keepProperties` in `property-list.ts`, used by `ServicesTab.loadState`) all four pass. An open object row reads its children again under the new debug ids (each read replaces the page values behind them), keeping the child rows by name. The More actions item checked is "Log to console" (the menu has no "Copy value"; copying is the row button).
- Item 7, D3 measured in real DevTools (Playwright Chromium, headless) on the v1 fixture: panel row id `tl-2`, hook `getTimelineTarget("tl-2")` returns the connected `button.scope-ping.au-target`, `revealTimelineTarget` answers `true` in the top frame and the Elements panel selects the button. No step differs from v2, so there was no shared-code step to fix; the unit "Aurelia 1 row target kept" and the e2e "Aurelia 1 click target revealed" pass and now guard it. The likely cause of "does nothing" in the user's branded Chrome is a failed reveal (element replaced or page reloaded since the click, or an older hook) whose text only went to the screen-reader live region; D4 now shows it in the detail.
- Manual check (branded Chrome, Aurelia 1 on the user's fixture): Services, select a created singleton with State, edit one value, press Enter and at once click the next value and type: the field stays and Enter writes it; open a State row's More actions and wait a few seconds: it stays open; Timeline, record, click Ping scope, select the click row, Elements: the button is selected in Elements; if not, the detail now shows the reason (please note the text). Headless only so far: all of the above.
