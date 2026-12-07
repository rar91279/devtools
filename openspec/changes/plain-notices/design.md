# Design

## Context

At HEAD `5bcab4a`: `messaging-tab.html` shows `Not supported in this version` / `The Messaging tab supports Aurelia 2.` when `unsupported`; `router-tab.ts` `noticeTitle` returns `Not supported in this version` for `status === 'unsupported'` (router-direct registers `IRouter` without `routeTree`, `src/hook/router.ts`), `noticeText` `The Router tab supports @aurelia/router (Aurelia 2).` plus a v1 Timeline hint; `src/popups/enabled-v2.html` heading `Aurelia 2 detected on this page.`, text `Open DevTools and look for the Aurelia tab under the Elements tab side pane.`; `enabled-v1.html` heading `Aurelia 1 is detected on this page.`, text `Open DevTools and use the Aurelia panel, or the Aurelia pane in the Elements sidebar.`. Round 21's slot may already have changed the Messaging notice and the v2 popup ("if room").

## Decisions

**D0 Check round 21 first.** If `git log` shows the round 21 slot changed a part, that part is dropped here and the task says so.

**D1 Messaging.** Find every path that sets `unsupported` in `messaging-tab.ts` and the hook's messaging answer. The hook is injected by this same build (R20-3's reasoning for removing dead hook methods), so an "older hook" cannot occur; if no path of this build answers `unsupported`, delete the notice, the flag and its tests. If one does (for example a page whose event aggregator cannot be read), reword: title `Messaging could not read this page`, text `Reload the page to read its messages.`.

**D2 Router-direct.** `noticeTitle` for `unsupported`: `This router is not supported`; `noticeText`: `The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual.` The v1 "no-router" texts are unchanged.

**D3 Popups.** `enabled-v2.html`: heading `Aurelia 2 detected on this page.`, text `Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane.`; `enabled-v1.html`: heading `Aurelia 1 detected on this page.`, same text.

**D4 Pending.** `grep -rni "pending" src/panel src/sidebar --include=*.html` and quoted strings in `*.ts`; a visible occurrence outside promise branch badges becomes `Still activating` (status) or `activating` (badge), per §10. Internal names stay.

## Copy

As in D1-D4. No other text changes.

## Risks

- Deleting the Messaging branch removes a safety net for a hook that fails to read; D1 keeps it when a real path exists.
- Popup width: the lines use `white-space: nowrap`; the new sentence must fit the popup (checked in the popup e2e screenshot-free assertion of width, or the `nowrap` dropped for the second line).
