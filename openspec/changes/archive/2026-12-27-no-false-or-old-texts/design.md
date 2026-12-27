## Context
Checked at HEAD:
- The Plugins tab reads on show, after detection, on `plugins-changed`, `app-started` and after a navigation; an opened dialog raises none of them. The plan said that it changes the component tree; that is wrong, see "Answers".
- `ran` reads `validatedOnce`, which the default trigger of Aurelia 2 never sets. The unit test builds that state by hand and hides the bug.
- `inspector-view { display: block }` (`inspector-header.css:79`) beats the `hidden` attribute of `sidebar-app.html`; `search-row` and `tab-bar` already have a `[hidden]` rule.

## Verify first
- A cheap signal for new errors after a blur, tried in this order: the `errors` or `results` lengths of the known controllers, asked by the visible tab about once a second; then what the Timeline's Validation rows already wrap, only while the tab is visible. It must add nothing to the app's controllers and cost nothing while hidden. Measure it.
- Whether a dialog on Aurelia 1 changes the tree too.
- Whether the Elements pane keeps the old component under the notice.

## Answers
Read in the code of the extension and of the plugins in both fixtures, not driven.
- New errors: the first try holds. Both controllers splice `results`. `validationChanged()` in the on-demand script compares the errors of the controllers the tab last read with the shown ones, over weak references. Lengths alone would miss a changed message. It answers true or false, so no value leaves the page, and wraps nothing. 200 controllers with 10 errors each: 0.2 ms per call (bun, not Chrome).
- A dialog does not change the component tree, on either version. Its component is a root without a parent, outside the app's root. Aurelia 2 puts it into `document.body`, outside the observed app host; on Aurelia 1 the body can be the host, but the walk starts at the app's root. Aurelia 1 also lists the dialog only after its opening transition. So the review's "read again when the component tree changes" would have changed nothing.
- The Elements pane drops the old component under the notice (unit test); only the inspector's own empty notice showed there.

## Decisions
- Dialogs: only the selected built-in panel, only while visible, once a second, through `getPluginPanels(id)`. It runs no code of an app's plugin, and an unchanged answer redraws nothing. Panels of other plugins stay as documented.
- The tab reads again by itself and the text stays `No errors.` The fallback text of the review is not needed. It also reads after a tree change, else a form that opens later would stay unlisted.
- `ran` goes from the type, the hook script and the test; the guide drops the column. An agent's `forms` answer loses the field too when it has it.
- i18n: `Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.` "Recording. No missing or fallen-back keys yet." stays.

## Results
Bytes of the real build: hook.js 257,939 (was 257,924; the `id` of `getPluginPanels`), hook-plugins.js 18,705 (was 18,562), hook-agents.js 29,980 and prehook.js 3,714 unchanged. E2e specs are written and not run: QA runs them.
