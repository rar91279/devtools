## Why

Round 90 QA passed with no product defect, but the ponytail review found one rule break and one nit:
- A script URL proves that a package was loaded somewhere, not that this app uses it. `getPackageVersions()` (`src/sidebar/sidebar-debug-host.ts:1467`) takes every `script` and `sm-script` URL that `chrome.devtools.inspectedWindow.getResources` lists, subframes included, and `aureliaPackageVersion` (`src/shared/package-versions.ts`) applies the result to every app of the matching major. A bundled Aurelia 2 app next to an iframe that loads `cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25` shows "Aurelia 2.0.0-beta.25" in the Overview header and the Settings footer. That is a guess, which the round 90 rule ("show only when proven") forbids. The Plugins detail header has the same gap.
- `settings-page.ts:242-251`: `pageVersionLabel` and `pageVersionTitle` each call `aureliaPackageVersion`.

The round 90 QA also handed over the orchestrator's CI fix 0ecfd033 (`profiler-devtools.spec.ts` Ctrl+E test, a DOM click instead of a real click) for a local run.

## What Changes

- An exact version is shown only when it is proven for the app: the proving URL must belong to the document of the app's frame (the frame `getApps` reads), and that frame must hold exactly one app of that major version. Otherwise the major only ("Aurelia 2"). Overview header, Settings footer and the Plugins detail header follow the same rule.
- `settings-page.ts`: one `exactVersion` getter used by the label and the title.
- QA runs the profiler Ctrl+E e2e test headless, `HEADED=1` and `SLOW=4`.

## Capabilities

### Modified Capabilities
- `devtools-settings`: "Exact Aurelia version when proven" refers to the added "Version proof belongs to the app" (the app's frame, one app of that major).
- `overview-tab`: "Exact version in the app header" follows the same proof.
- `plugin-ui`: "Plugin package versions" follows the same proof.

## Impact

Code: `src/shared/package-versions.ts`, `src/sidebar/sidebar-debug-host.ts` (`getPackageVersions`), `src/sidebar/devtools-shell.ts`, `src/sidebar/components/settings-page.ts`, `src/panel/tabs/overview-tab.ts`, `src/panel/tabs/plugins-tab.ts`; tests `tests/package-versions.spec.ts`, `tests/settings-page.spec.ts`, `tests/overview-tab.spec.ts` (or the existing files that cover them). 0 hook bytes: the frame check is a DevTools-side `inspectedWindow.eval` in the app's frame, not hook code. No new permission, no fetch. Docs: user guide (Settings footer, Overview), `settings.adoc`, Overview Antora page: one sentence on when the exact version shows.
