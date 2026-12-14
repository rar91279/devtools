## Why

`manifest.json` asks for `file:///*`, `http://*/*` and `https://*/*` as required `host_permissions`. The extension pages need them only to read a page's source maps and DevTools workspace file from its server (`src/sidebar/source-locator.ts`, `src/shared/open-resource.ts`) and to reach the developer's IDE on localhost (`src/shared/editor-link.ts`). The content scripts match `<all_urls>` on their own. The backlog row "(store-listing-and-privacy build) host_permissions" was held since round 25; the user approved it for round 42 ("narrower host_permissions", answer "Build it", 2026-12-14): keep `http://localhost/*` and `http://127.0.0.1/*` always, move `file:///*`, `http://*/*` and `https://*/*` to `optional_host_permissions`, ask per origin with `chrome.permissions.request` from a user gesture such as Open in Sources or Open in editor, show a clear notice when access is declined or missing, never break the panel, and check that Open in Sources still finds sources on other hosts after a grant.

With this change the extension pages can read another site's files only after the developer allowed that site. (Chrome's install warning may stay the same, because the content scripts still run on all sites; the round 33 review noted this. The gain is least privilege for the extension's own reads.)

Roadmap feature id: `optional-host-permissions` (roadmap "Next: round 42", item 3). Dependencies: none.

## What Changes

- `manifest.json`: `host_permissions` = `http://localhost/*`, `http://127.0.0.1/*`; new `optional_host_permissions` = `file:///*`, `http://*/*`, `https://*/*`. No other manifest change; no API permission.
- Open in editor, Open in Sources and Open template ask Chrome for access to the inspected page's origin first, from the click, when that origin is not always allowed. Chrome shows its own prompt once per origin; an origin already allowed is answered without a prompt.
- A source map on another origin than the page (a CDN) that cannot be read without access shows "Allow reading source maps from <host>" with a button that asks for that origin and then retries.
- Declined or missing access shows a notice in plain words next to the action; everything that needs no file read keeps working.
- The store listing's permission table, `PRIVACY_POLICY.md`, the guide, the Antora Install page and `docs/team/architecture.md` describe the optional permissions and why.
- An e2e serves a fixture on a non-local host name, grants the optional permission in the test profile and checks that Open in editor and Open in Sources still find the original sources.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: required and optional host permissions, both justified.
- `component-source-navigation`: access to other sites is asked on use; notices.

## Impact

`manifest.json`; a small permission helper in `src/shared/` used by `src/sidebar/editor-opener.ts`, `src/sidebar/sidebar-debug-host.ts` (and the DevTools link handler path in `src/devtools/devtools.ts`, which has no gesture); `src/sidebar/components/inspector-view.*` or the shared open notice; `tests/release-files.spec.ts`; e2e helper `e2e/helpers/devtools-cdp.ts` (launch args) and a new e2e spec; `docs/store/listing.md`, `PRIVACY_POLICY.md`, `docs/user-guide.md`, Antora Install and source navigation pages, `docs/team/architecture.md`. No new dependency; no `chrome.debugger`; no new required permission; the pre-hook unchanged (3753 bytes, at most 3840).

## Outcome (2026-12-14)

Built: the manifest split, the docs and an e2e on a non-local host. Not built: the per-site request and its notices, because Chrome already lets the extension pages read every site the content scripts match (spike in `design.md`, Results; open Project Owner row in `docs/team/backlog.md`).
