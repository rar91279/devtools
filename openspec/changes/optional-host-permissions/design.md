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

(filled by the developer: spike outcome, commits, test names)
