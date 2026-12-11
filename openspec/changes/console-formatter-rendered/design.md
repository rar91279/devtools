# Design

## Context

HEAD `f854b500`. `e2e/helpers/devtools-cdp.ts` `launchWithDevTools` (:73) writes the profile's `Default/Preferences` before Chrome starts (:76-79); `frontend(port)` (:104) connects to the DevTools front end; `realKey` (:167) sends a real key. The round 32 cases are in `e2e/tests/console-formatter-devtools.spec.ts` (:13). The fixtures' bindable on `user-card` is `name` (round 32 design: neither user-card has a bindable `user`).

## Decisions

**D1 Setting.** `launchWithDevTools({ preferences: { devtools: { preferences: { customFormatters: 'true' } } } })`. The key name and that DevTools reads it in a fresh profile are the first task. If Chrome ignores it, try setting it through the front end (`frontend(port)` and DevTools' settings API in its own context) and record which works.

**D2 Reading the Console.** Select `user-card` in the panel, log `$au0` from the page with `console.log`, then open the Console drawer with Esc through `realKey`. Read visible text only, with a deep text search through the front end's shadow roots. No assertion on DevTools markup beyond visible text. A failure message names the Chrome version.

**D3 Cases.** Header reads `UserCard <user-card>`; expanding it lists `name` first and `$controller` last; on v2 a plain object logged next to it renders as Chrome's own (no Aurelia header). v1 runs three times.

**D4 Screenshot.** `e2e/docs/screenshots.spec.ts` gains one image of a formatted view-model with the same preference; it is referenced in the guide's Console references and the Antora console page.

**D5 Fallback.** If D1 cannot turn the setting on headless, record how in Results, keep the page-side check, and close the item; the QA manual checklist item 1 stays manual. Recorded default (user 2026-12-11): the e2e turns on Chrome's custom formatters in its temporary profile.

## Risks / Trade-offs

- [Front-end text changes with Chrome] Only visible text is asserted, and a failure names the Chrome version.
- [Console drawer timing] The test polls for the header text instead of waiting a fixed time.

## Results

To be filled by the build: the preference key that works, the Chrome version, pass counts (v1 three times), the screenshot path.
