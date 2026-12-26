## Context
Checked at HEAD:
- The Plugins tab reads on show, after detection, on `plugins-changed`, `app-started` and after a navigation; an opened dialog raises none of them, but it changes the component tree.
- `ran` reads `validatedOnce`, which the default trigger of Aurelia 2 never sets. The unit test builds that state by hand and hides the bug.
- `inspector-view { display: block }` (`inspector-header.css:79`) beats the `hidden` attribute of `sidebar-app.html`; `search-row` and `tab-bar` already have a `[hidden]` rule.

## Verify first
- A cheap signal for new errors after a blur, tried in this order: the `errors` or `results` lengths of the known controllers, asked by the visible tab about once a second; then what the Timeline's Validation rows already wrap, only while the tab is visible. It must add nothing to the app's controllers and cost nothing while hidden. Measure it.
- Whether a dialog on Aurelia 1 changes the tree too.
- Whether the Elements pane keeps the old component under the notice.

## Decisions
- Dialogs: only the selected built-in panel, only while visible, at most once per 300 ms. Panels of other plugins stay as documented.
- With a signal, the tab reads again by itself and the text stays `No errors.` Without one, it reads `No errors when last read. Refresh to read again.`
- `ran` goes from the type, the hook script and the test; the guide drops the column. An agent's `forms` answer loses the field too when it has it.
- i18n: `Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.` "Recording. No missing or fallen-back keys yet." stays.
