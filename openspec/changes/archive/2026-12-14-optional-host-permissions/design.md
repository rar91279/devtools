## Context

Read on 2026-12-14 at `fe157ce1`:
- Network reads from extension pages: `fetchText` and `fetchScript` (`src/shared/editor-link.ts`) feed `SourceLocator` in the debug host (panel, Elements pane, Sources pane) and in the DevTools page (link handler); `open-resource.ts` reads `/.well-known/appspecific/com.chrome.devtools.json` for local origins only; `openEditorUrl` and `findJetBrainsIdes` call the IDE on `http://localhost:<port>`.
- Script texts come from `chrome.devtools.inspectedWindow.getResources()`/`getContent` (no host permission); only source maps that are not inline (`sourceMappingURL` to a file, or the `SourceMap` header read through `fetchScript`) need a fetch. The v2 fixture builds external maps (`sourcemap: true`).
- Open in Sources for a component class evaluates `inspect(type)`; DevTools maps it itself. Stack sites, templates and the name fallback go through the locator.
- `docs/store/listing.md` "Permission justifications" has one row per entry; `tests/release-files.spec.ts` compares it with `manifest.json` `permissions` and `host_permissions`.
- Backlog row and round 33 review: implementable (M) with `http://localhost/*`, `http://127.0.0.1/*` and `optional_host_permissions`; "every source-map read of another origin gains a prompt".

## Goals / Non-Goals

**Goals:** least privilege for the extension's reads; one prompt per origin, from a click; nothing breaks without access; Open in Sources and Open in editor work on other hosts after a grant.

**Non-Goals:** changing the content-script matches (detection must run on all sites); asking at install or on panel open; a Settings list of allowed sites (Chrome's extension page already lists and removes them); `chrome.debugger`.

## Decisions

D1. Manifest. `host_permissions`: `http://localhost/*`, `http://127.0.0.1/*` (any port; Chrome match patterns ignore the port). `optional_host_permissions`: `file:///*`, `http://*/*`, `https://*/*`. `minimum_chrome_version` stays 111 (optional host permissions need 102 or later).

D2. One helper, `src/shared/site-access.ts`: `originPattern(url)` (`http(s)://host/*`, `file:///*` for file URLs, `null` for always-allowed and non-web URLs) and `askAccess(url): Promise<boolean>`, which calls `chrome.permissions.request({ origins: [pattern] })` and answers `false` on a rejection. It must be called synchronously inside the click handler, before any `await`, because Chrome needs the user gesture. An origin already granted is answered `true` with no prompt, so the helper keeps no cache.

D3. Where it is asked. The click handlers of Open in editor, Open in Sources and Open template (inspector header, Router, Messaging, Timeline, Profiler and stack-site links: every caller of the shared open path in `editor-opener.ts`) call `askAccess(inspectedFrameUrl)` first when `originPattern` is not `null`, then continue whatever the answer. The inspected frame's URL is already known in the shell (`debugHost.frameURL` or the top page URL read at detection), so nothing is awaited before the request. The DevTools link handler (`devtools.ts`) has no gesture; it never asks and treats a failed read like a missing map today.

D4. Map on another origin. When the locator fails to fetch a map whose origin differs from the page's and is not granted (`chrome.permissions.contains`), the open result is a new kind `{ kind: 'access', origin }`; the notice reads "Allow reading source maps from <host> to open the original file." with the button "Allow <host>", which calls `askAccess` (a new gesture) and then repeats the open.

D5. Declined or missing. A declined request leaves the open running: a class still opens in Sources through `inspect()`; a read that needs the map ends with "Access to <host> is not allowed, so the source map could not be read. Allow it in Chrome's extension settings or with Open again." Nothing else in the panel changes. `file:` pages also need Chrome's "Allow access to file URLs"; the notice for a `file:` origin names that switch.

D6. Docs. The listing table gets a row per required and per optional entry, with a column "Asked" (`always` / `on first use`); `tests/release-files.spec.ts` reads both manifest keys. `PRIVACY_POLICY.md` says the extension reads files from another site only after you allowed that site. `docs/team/architecture.md` gets the decision row with the reason (least privilege for the extension pages' own reads; the content scripts already run everywhere; no new required permission).

D7. E2E. The fixture is reached as `http://aurelia.test:4173/` through the Chrome switch `--host-resolver-rules=MAP aurelia.test 127.0.0.1` (added as an option of the launch helper). Granting the optional permission in the headless test profile is checked first in a spike, in this order: (a) a trusted Playwright click on "Allow …" with Chrome's permission prompt accepted headless; (b) adding the site under "Site access" on `chrome://extensions/?id=<id>`; (c) a seeded profile preference for the unpacked extension's granted hosts. The first that works is used. If none works headless, the e2e covers the request call and the declined path, the grant path moves to the user's manual checklist, and the developer reports it as not done.

## Risks / Trade-offs

- Every first open on a new site shows Chrome's prompt; that is the point of the change (round 33 review).
- If Chrome does not count the click as a gesture inside a DevTools panel, D2 cannot ask; the spike (task 1) checks this first. Stop rule: then the manifest stays as it is and the change reports back to the Project Owner.
- `https://localhost` dev servers are not in the always list (user decision) and get one prompt.
- The link handler cannot ask; a link to a page whose maps need access opens the built file as when a map is missing.

## Results

Spike (task 1.1, 2026-12-14, CfT headless, fixture as `http://aurelia.test:4173/` via `--host-resolver-rules=MAP aurelia.test localhost`; vite preview needed `preview.allowedHosts`):
- (a) Gesture: a trusted CDP mouse click on a button in the panel calls `chrome.permissions.request` without the "must be called during a user gesture" error; the promise stays open on Chrome's prompt, which headless cannot answer. An untrusted call (eval, `element.click()` from script) is rejected.
- (b) `inspectedWindow.eval` (53 tree rows) and `getResources`/`getContent` (the 545 kB bundle) work with no grant.
- (c) **Fails the premise:** `fetch` of `index-*.js.map` from the panel answers 200 with no grant and no CORS header, while `chrome.permissions.contains({ origins: ['http://aurelia.test/*'] })` is `false`. `chrome.developerPrivate.getExtensionInfo` reports host access "ON_ALL_SITES" (`<all_urls>` granted): Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages.
- (d) No headless grant: `chrome.developerPrivate.addHostPermission` answers ok but `contains` stays `false`; a seeded `extensions.settings.<id>` preference (granted, active and runtime-granted hosts) is ignored.

Outcome: the stop rule names only (a) and (b), and both pass, so D1 and D6 are built. D2-D5 are not built: with (c), a request would only show Chrome's prompt and change nothing, and the declined and CDN notices cannot happen. D7 is built as an e2e without a grant. Reported to the Project Owner; open row in `docs/team/backlog.md`. Decision R42-3 in `docs/team/architecture.md`.

Commits: 1a40ef68 (manifest, `tests/release-files.spec.ts`, listing, privacy policy, R42-3), 85ad9c14 (launch `args`, fixture `preview.allowedHosts`, `e2e/tests/site-access-devtools.spec.ts`), then the docs and spec sync.

Tests: `tests/release-files.spec.ts` 12/12 (the new manifest and "Granted" checks failed first). E2E `site-access-devtools` 2/2 (Aurelia 1 `message-log` attached hook to `message-log.js` line 11; Aurelia 2 subscriber in Sources at `about-page.ts` `onCounterChanged`, `user-card.ts` and `user-card.html` in the editor; `contains` is `false` before and after). Localhost unchanged: `open-in-editor-devtools`, `open-template-devtools`, `inspector-links-devtools` 28 passed, 1 skipped (MEASURE only).

Round 43 (2026-12-14): the user decided "keep host permissions as built" (architecture R42-3); tasks 3.1-3.4 and 4.1-4.2 are closed as not built by user decision, for the reason of spike (c).
