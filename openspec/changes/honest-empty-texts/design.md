## Context
`controller.results` holds the valid results too, on both versions, so an empty list means that there is no result: nothing was validated, or the results were reset. The registration event replaces the entry of the same id and sends `plugins-changed`. The Validation section of the inspector is built in `hook.js` with the row `Errors 0`.

## Verify first
- A form without rules that was validated has an empty list too. If that case cannot be told apart, use `No errors reported.` there.
- A form used before DevTools opened: the results are read from the page, so it must say the truth.
- Which keys aurelia-i18n registers itself: tell them by the resource bundle, not by a list of names. A key the app defines or translates is always shown.
- Whether an open plugin panel is read again within a second after a second registration, in the panel and in the inspector.

## Decisions
- The answer of the page gets one flag, `validated`, under 100 bytes in hook-plugins.js. In hook.js only the row `Errors` is left out while there is no result.
- Services: the line replaces the section; its word "none" and its tooltip go. While loading nothing is shown.
- Resources: `rendered` counts views, `instances` counts components of that name; when both are the same number both are still shown, as decided. For converters the row stays `used <n> times`.
- The chip Framework of i18n shows only when the library has keys.
- An agent's area `forms` gets `validated` through the same answer; `i18n` keeps all keys.

## Risks
- The status bar counts what the list shows.

## Results
**Verify first** (all read in code or run in unit tests, no browser)
- **A run without rules:** `results` stays empty on both versions, and also when every rule has a condition that says no. The panel has the rules, so it needs no flag for this: with a rule that always applies it says "Not validated yet.", else "No errors reported.". Rules given at the field or with `addObject` count too.
- **A form used before DevTools opened:** `results` is read from the page and holds the valid results too, so the answer is true for it. After a reset the list is empty and the text is "Not validated yet." again.
- **Keys of aurelia-i18n:** its `RelativeTime` adds them for the active locale and its base locale. The bundle is not exported, but `RelativeTime.setup` hands it out. The page calls it with a stand-in for the service, so nothing is written. Tried with aurelia-i18n 4.0.4 and i18next 21: 25 keys, also after a switch from en to de.
- **Limit:** aurelia-i18n writes over a text the app gave for the same key at the start, and a text of the app with the same words cannot be told apart. Both count as the library's.
- **Register again:** the event leaves the page after 100 ms, and the Plugins tab and an open inspector section read at once. No code was needed; a test runs the real registry, stream and tab, and checks the sentence of the guide.

**Built**
- **Poll:** the tab's cheap question also notices the first valid result, else "Not validated yet." would stay after a valid blur.
- **Inspector:** the words are the summary of the section, not the value of a row, because a text value shows in quotes. It cannot tell a controller without rules, so it says "Not validated yet." there; in the backlog.
- **Resources:** the page groups by name, not the panel. The page sends at most 200 rows, so with more components the panel would have counted wrong.
- **i18n:** the page leaves the keys out, because it counts and filters. The choice is remembered, like the chip Framework of Resources. An agent's answer keeps all keys.
- **Agents:** `aurelia_read` with the area `forms` has `validated` through the same answer.

**Bytes:** hook.js 258,752 to 258,939, hook-plugins.js 19,806 to 19,917 (83 left), hook-agents.js 29,941 and prehook.js 3,714 unchanged. The detection of the library's keys was paid for by merging repeated code in hook-plugins.js.

Left out: nothing of the item.
