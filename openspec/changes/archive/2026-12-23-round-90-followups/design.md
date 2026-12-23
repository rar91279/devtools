## Context

HEAD `0ecfd033`. Checked at HEAD:
- `src/sidebar/sidebar-debug-host.ts:1467` `getPackageVersions()` parses `scriptUrls()` (`src/shared/open-resource.ts:33-38`: every `script` and `sm-script` resource) and caches the result per document (reset at `:958`). The `chrome.devtools.inspectedWindow.getResources` entries carry only `url` and `type`; they do not say which frame loaded them.
- `src/shared/package-versions.ts` `aureliaPackageVersion(versions, major)` applies a proven core package to any app of that major. Callers: `overview-tab.ts:93` (every app card), `settings-page.ts:244` and `:249` (footer label and title, through `devtools-shell.ts:891`), `plugins-tab.ts:93` (`pluginPackageVersion`).
- `getApps()` and the rest of the hook calls run in the selected frame (`selectedFrame`, `evalAt(frameURL, …)` at `sidebar-debug-host.ts:564`). So the apps a surface lists belong to one frame: the top frame or the selected one.
- `build/hook.js` 254,698 of 260,000. This change adds 0 hook bytes.

## Verify first

1. Unit, failing first (`tests/package-versions.spec.ts` or the debug host spec): two apps. The top frame holds a bundled Aurelia 2 app (`/assets/index-4f2a.js`); an iframe loads `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs`. `getResources` lists both. Expect no exact version for the top app (Settings footer "Aurelia 2 on this page", Overview header without a version) and, with the iframe selected, "Aurelia 2.0.0-beta.25".
2. Unit, failing first: one frame, two Aurelia 2 apps, the CDN URL loaded in that frame: no exact version (major only).
3. Check whether module imports of a CDN entry show up in `performance.getEntriesByType('resource')` of the importing document in Chrome (they do for `<script type=module>` and static imports per the Resource Timing spec) and write the result here; if not, `document.scripts` alone decides and a module-only proof falls back to the major.
4. Check that `sm-script` URLs (source-mapped originals, for example `webpack:///node_modules/.pnpm/@aurelia+kernel@2.0.0/...`) cannot be tied to a frame through the extension API; write the result here.

### Results (Developer, round 91)

1. Done: `tests/sidebar-debug-host.spec.ts` "proves a CDN copy only for the frame that loaded it" (top frame `{}`, iframe selected `aurelia 2.0.0-beta.25`); the footer and Overview read the same `getPackageVersions()` answer.
2. Done: "shows no exact version when the frame holds two apps of that major", and `tests/package-versions.spec.ts` `provenForApps`.
3. Not run in Chrome by the Developer (no e2e for developers). Per the Resource Timing and HTML specs every fetched module script, static import and dynamic import of a document gets a `PerformanceResourceTiming` entry in that document, so `performance.getEntriesByName(url)` finds module-only CDN entries; `document.scripts` covers classic and `type=module` tags. The e2e "served from a versioned path" tests (`package-versions-devtools.spec.ts`) prove the tag path in real Chrome when QA runs them.
4. Confirmed from the API: a `chrome.devtools.inspectedWindow.Resource` carries only `url`, `type` and `getContent`/`setContent`; nothing names the frame, and an `sm-script` URL (`webpack:///...`) never appears in any frame's `document.scripts` or resource timing. So D2 stands.

## Decisions

**D1 Proof belongs to the app's frame.** `getPackageVersions(frameURL)` keeps a candidate `script` URL only when the app's frame lists it itself: one `inspectedWindow.eval` in that frame (the same `evalAt` the hook calls use, so `frameURL` for a selected frame) with the candidate URLs inlined as JSON, answering those for which `performance.getEntriesByName(url).length > 0` or a `document.scripts` element has that `src`. The resource-timing buffer (250 entries by default) can be full: then the URL is not found and the major shows. Never guess.

**D2 Source-mapped URLs only on a page with one document.** An `sm-script` URL counts only when `getResources` lists exactly one `document` resource (no subframes) and no frame is selected. Otherwise it is dropped.

**D3 One app of that major.** The exact version applies only when the frame holds exactly one app of that major version (`getApps()` of that frame). Two Aurelia 2 roots in one document may come from two copies; showing the version for both would be a guess. Default chosen; see ASK USER in the round 91 plan.

**D4 Cache per frame.** The cache in the debug host is keyed by frame URL (null for the top frame) and reset as today on navigation; a cache entry is kept only once something is proven (source maps load later, as in round 90).

**D5 One shared helper (as built).** The debug host applies the whole rule: `getPackageVersions()` returns only the versions proven for the inspected frame, filtered by `provenForApps` (`src/shared/package-versions.ts`) against that frame's `getApps()`, so Overview, the Settings footer and Plugins need no change. The one-app filter runs on every call (not cached), since a second app can start later. Planned: `aureliaPackageVersion` and `pluginPackageVersion` take the frame-checked versions and the app count of that major; `settings-page.ts` gets one `exactVersion` getter that `pageVersionLabel` and `pageVersionTitle` read (Aurelia observes the getter chain because both read `packageVersions` and `aureliaVersion` through it).

**D6 Aurelia 1 parity.** Same rule for `aurelia-framework` and the Aurelia 1 plugin packages.

## Copy

No new text. The title on a proven version stays "From <package> in <url>".

## Risks

- A CDN app whose entry fell out of a full resource-timing buffer loses its exact version: accepted (never guess).
- Pages with any iframe lose the source-map proof (D2): accepted; CDN script URLs still prove.
