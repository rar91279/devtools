## Why

Round 85 onboarding findings of `docs/team/tab-review-2026-12-21.md` (merged into round 84) still open at HEAD, with the two Elements pane findings the final noise sweep picked up: 3.68 (a Find component search with no match shows nothing), 3.69 (the pane's iframe hint sends the user to the Aurelia panel although selecting an element inside the iframe in Elements is enough), 3.80 (the "Aurelia not detected" popup gives no next step), 3.84 (popups have no `lang`, no `color-scheme` and no macOS key), 3.85 (the Elements pane picker does not dismiss the panel's first-run hint). 3.81 is not built (Q6: the name stays "AureliaDevTools"); 3.83 is true at HEAD (`split-pane.ts:6` stacks below 720 px, as `index.adoc` says; 900 px is the app switcher).

## What Changes

- Elements pane Find component: with text and no match the dropdown shows `No component matches "x"` and announces it.
- Iframe hint in the pane: "App in an iframe? Select an element inside it in Elements." In the panel the iframe item goes (it pointed at the panel itself; the panel lists iframe apps as frame rows).
- "Aurelia not detected" popup: two lines under the heading, "Opened the page before installing the extension? Reload the page." and "Production build? Some builds remove what DevTools needs to find the app.".
- All three popups: `<html lang="en">`, `<meta name="color-scheme" content="light dark">`; the detected popups read "Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. …".
- Starting the picker in the Elements pane also dismisses the panel's first-run hint (same preference key).

## Capabilities

### Modified Capabilities
- `elements-sidebar`: iframe hint text; no-match line.
- `ui-states`: not-found next steps per surface.
- `detection-status-ui`: popup text, language, colour scheme and next steps.
- `overview-tab`: the first-run hint also goes when the Elements pane picker starts.

## Impact

`src/sidebar/components/component-search.html|ts`, `src/sidebar/components/state-notice.ts`, `src/popups/*.html`, `src/sidebar/sidebar-app.ts` (or `devtools-shell.ts`), unit specs, popup and pane e2e, `index.adoc`, `elements-pane.adoc`, `troubleshooting.adoc`, `docs/user-guide.md`. 0 hook bytes. Aurelia 1 and 2.
