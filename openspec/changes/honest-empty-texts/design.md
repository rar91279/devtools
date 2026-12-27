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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
