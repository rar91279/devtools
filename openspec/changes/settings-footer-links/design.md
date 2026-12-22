## Context

HEAD `a56caa41`. Checked at HEAD:
- `src/sidebar/components/settings-page.html:156-160`: `<p class="settings-about">` with `${extensionLabel}`, `${pageVersionLabel}` (if) and `<a href.bind="docsUrl" target="_blank" rel="noopener">User guide</a>`. `settings-page.ts:33` `USER_GUIDE_URL` is `https://github.com/aurelia/devtools/blob/main/docs/user-guide.md`; `:229-235` `extensionLabel`, `pageVersionLabel`.
- `src/sidebar/styles/settings-page.css:168` `.settings-about`: grid, one item per line, muted (`--text-muted`), `--size-code`.
- `settings-page` is used by `src/panel/panel-app.html:104` and `src/sidebar/sidebar-app.html:95`. `src/sources/` has no Settings page, so it has no footer.
- External links elsewhere use `target="_blank" rel="noopener noreferrer"` (`timeline-tab.html:141`, `inspector-view.html:96`, `state-notice.html:12`). A plain anchor in a DevTools extension page opens a new browser tab without any permission.
- Wording already shipped: manifest author "Unofficial - Original by Aurelia Team"; README and docs "Unofficial - original by Aurelia Team"; docs header badge title "Unofficial fork - original by Aurelia Team".
- `docs/antora/supplemental-ui/partials/header-content.hbs`: `navbar-end` holds "Aurelia docs" (https://docs.aurelia.io) and "GitHub".
- Unit coverage: `tests/settings-page.spec.ts` ("Versions shown", "Nothing detected"); e2e mentions of the footer in `panel.spec.ts`, `aurelia1-devtools.spec.ts`, `detection-states-devtools.spec.ts` and others (`grep -l settings-about e2e`).

## Verify first

1. Unit, failing first in `tests/settings-page.spec.ts`: the footer holds the text "Unofficial fork - original by Aurelia Team", a link "original by Aurelia Team" to `https://github.com/aurelia/devtools`, and links "User guide", "Aurelia home page" (`https://aurelia.io`) and "Aurelia docs" (`https://docs.aurelia.io`), each with `target="_blank"` and `rel` containing `noopener`. Compare `href`, `target` and text, never elements.
2. Check every e2e that reads the footer text by exact match (`grep -rn "settings-about\|on this page" e2e`) and update the ones the new line breaks.
3. Keyboard: Tab reaches the four links in reading order after the last setting.

## Decisions

**D1 Lines.** The footer stays the muted grid, now:
1. "Aurelia DevTools 2.0.0-rc.3"
2. "Unofficial fork - <a>original by Aurelia Team</a>" (the fork note, matching the docs header badge title; the link goes to the original project)
3. "Aurelia 2 on this page" (only once detected, unchanged)
4. "User guide · Aurelia home page · Aurelia docs" in one `<span class="settings-links">` with `·` separators that are `aria-hidden`.
No icons, no buttons, nothing outside Settings. The UX expert reviews before the commit (light, dark, narrow Elements pane: the link line may wrap; it must not overflow).

**D2 URLs as constants** next to `USER_GUIDE_URL`: `ORIGINAL_URL`, `AURELIA_HOME_URL`, `AURELIA_DOCS_URL`, read through view-model fields like `docsUrl` (no expressions in the template).

**D3 rel.** All four links use `rel="noopener noreferrer"`, like the other external links (the existing User guide link gets `noreferrer` too).

**D4 Docs header.** In `header-content.hbs`, add `<a class="navbar-item" href="https://aurelia.io">Aurelia</a>` before "Aurelia docs". Nothing else in `supplemental-ui` changes (user's rule). The QA Antora preview checks it in light and dark mode and at a narrow width (the burger menu lists it).

**D5 Docs.** `docs/user-guide.md` (Settings, the footer paragraph near line 3064) and `settings.adoc:81` describe the four lines. The settings screenshot is QA's (regenerated once).

## Copy

- "Unofficial fork - original by Aurelia Team" (link text "original by Aurelia Team")
- "User guide", "Aurelia home page", "Aurelia docs"
- Docs header: "Aurelia"

## Risks

- The User guide link points at the original repository's `docs/user-guide.md` (ASK USER 2 of round 90; unchanged by default).

## Verify results

1. The three `settings-page about line` unit tests were written first and failed (3 fail, 1 pass) before the template change; after it `tests/settings-page.spec.ts` passes 77 of 77. They compare text, `href`, `target` and `rel`, the `aria-hidden` separators and that the footer holds no button.
2. Two e2e read the footer text by exact match: `performance-track-devtools.spec.ts` (Aurelia 2) and `aurelia1-devtools.spec.ts` (Aurelia 1). Both now read the footer's direct `span` lines (`.settings-about > span`, so the separator spans are not counted) and expect the four lines; the Aurelia 2 one also checks the four link `href`s and `target`. Not run (QA runs e2e).
3. Keyboard: the four links follow the last setting in DOM order (original, User guide, Aurelia home page, Aurelia docs), so Tab reaches them in reading order; no `tabindex`.

## UX review

Done by the developer against docs/team/design-constraints.md (no separate UX agent was available in this session); QA checks light, dark and the narrow pane with the regenerated screenshot.
- Muted grid kept; the link line is one inline `span`, so in a narrow Elements pane it wraps between words and never overflows; separators are `aria-hidden`.
- Footer links were the browser's default blue, which is hard to read on the dark background (the extension pages set no `color-scheme`). They now use `--accent-text` (the Aurelia magenta text token, light and dark), the only accent allowed. Other external links (the inspector's "Why?", the state notice) still use the default colour; not changed here (out of scope).
- No buttons, icons, counts or new always-visible UI outside Settings.

## ASK USER 2 (default: unchanged)

Default kept: the footer's "User guide" link and the state notice's troubleshooting link still point at `https://github.com/aurelia/devtools/blob/main/docs/user-guide.md` in the original repository (`USER_GUIDE_URL` in `src/sidebar/components/settings-page.ts`, `TROUBLESHOOTING_URL` in `state-notice.ts`). Checked at 5ca3130c; `tests/settings-page.spec.ts` (about-line links) and `tests/state-notice.spec.ts` already pin both URLs, so no test or product code changed. If the user picks the fork or the documentation site, it is a one-constant change each plus those two expectations and `e2e/tests/panel.spec.ts` (Troubleshooting href).
