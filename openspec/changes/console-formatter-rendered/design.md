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

- **Key (D1):** DevTools reads `devtools.preferences["custom-formatters"] = "true"` from the profile's `Default/Preferences` at start, headless included. The design's `customFormatters` is ignored: Chrome 151 names its settings in kebab case. Checked by reading `Common.Settings` in the front end with no preference, each key, and the setting off.
- **Chrome:** HeadlessChrome 151.0.0.0 (Playwright's bundled Chromium).
- **Failing first (1.1):** with the preference set to `"false"` both new tests fail at the header (received null); the reading was never the problem.
- **Console drawer (D2):** Esc from the CDP connection to the front end opens the drawer. `realKey` derives the key code from the first letter, so the test sends Escape with key code 27 itself. Custom formatter output sits in a shadow root; the test walks shadow roots, skips `<style>` text, and clicks `.custom-expandable-section-header` to expand.
- **Cases (D3):** header `UserCard <user-card>`, first row `name:`, last row `$controller:`, one Aurelia section in the message, and the plain object next to it renders as Chrome's own `{plain: 1}`. The plain-object check runs on both fixtures, not only v2, as it costs nothing.
- **Passes:** `console-formatter-devtools.spec.ts` with `--repeat-each=3`: 12/12 (both new tests and the round 32 page-side tests, so Aurelia 1 three times).
- **Screenshot (D4):** `docs/antora/modules/ROOT/images/console-formatter.png`, from `e2e/docs/screenshots.spec.ts` "console formatter" (the Console panel, not the drawer, after `console.clear()`, so the image holds only the view-model). The Antora console page shows it. The user guide has no images anywhere, so it keeps its text, which already describes the rendered output.
- **Fallback (D5):** not needed; the QA manual checklist item 1 is now covered by the e2e.
