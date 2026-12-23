## Context

HEAD `68446a5e`. `settings-page.ts:34` `USER_GUIDE_URL`, `state-notice.ts:21` `TROUBLESHOOTING_URL` (also used by "Why?", `inspector-view.html:96`). Both new URLs answered 200 on 2026-12-23. `docs/antora/antora.yml` has `version: '2.0'`, which is part of the page URL. No contract or type change.

## Verify first

1. Both URLs still answer 200 (`curl -I`, read-only).
2. Every notice with a "Troubleshooting" or "Why?" link has an entry on the page. Found missing by the planner: "This component has nothing rendered to scroll to." and "Could not open the component class in Sources." (the page explains only compiled code). Check the reveal, scroll and editor failures of `component-source-navigation` as well.

Results (2026-12-23):

1. Both URLs answer 200.
2. "Why?" stands next to every text `setNavNotice` shows. Besides the two the planner found, these had no entry and get one: "Its parent is no longer on the page either.", "Could not open the template in Sources", "Could not open the component class in your editor", "Could not open the template in your editor", "Could not reveal the component in Elements" and "Could not scroll the component into view". Only `not-found` shows the "Troubleshooting" link, and its entry was there.

## Decisions

**D1** Two constants change; nothing else in the UI does (no new text, same titles, `target` and `rel`).

**D2** A unit test reads the version from `docs/antora/antora.yml` and checks that `TROUBLESHOOTING_URL` contains it, so a docs version change cannot bring the 404 back.

**D3** Missing entries go into `troubleshooting.adoc` and the same section of `docs/user-guide.md`, with the notice's words as the entry's title.

**D4** `cd devtools` stays right, the fork has the same repository name. `package.json` `repository` stays: it is not a help link or an install step. It is listed in the round report.

**D5** The published page gets the new entries only after the user pushes; the URL works before that.

## Risks

`timeline.adoc` is the user's file; it has no link to change.
