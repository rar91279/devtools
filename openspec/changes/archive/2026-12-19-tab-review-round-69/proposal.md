## Why

The UX and DevEx review of 2026-12-19 found that the round 67 tabs (i18n, Validation) skip the shared list, filter, section and link patterns, that the Timeline detail never shows the event's own text, and that a few rows still say nothing or point at the wrong place. The user asked on 2026-12-19 for the review to feed the next round.

Feature id: `tab-review-round-69` (round 69 group B; review top 10 items 1-6, 9, 10 and the smaller items TL2, RT1, M1, ST1, PL1, P1 and the guide's Refresh list). Dependencies: `plugin-tabs`, `tab-review-top`, `tab-review-rest` (archived). 0 hook bytes.

## What Changes

Build item 2 (Timeline, Overview, Router):
- Timeline detail starts with a header: the full row title (wrapping), then "time · type" muted. Merged rows end with " (<n> times)" instead of " (<n>×)".
- Overview: the "This page" lifecycle errors link opens Components with `has:errors`; plugin names "i18n" and "Validation" open their own tabs when shown, the others Plugins; each title names the target tab.
- Router: the Route facts leave out `path` when it equals the header name.

Build item 3 (i18n and Validation):
- Both lists become keyboard listboxes like Plugins (one Tab stop, arrows, Home, End), filling the pane width.
- i18n: the filter count uses the shared "N matches" text, so it is announced; the footer shows "N untranslated in <locale>" only above 0; the Namespace column shows only with several namespaces; the key detail has a header (the key and its reveal), drops the Key and Namespace facts, and the answered line reads "<locale> has its own text" or "<locale> falls back to <other>"; "Untranslated only" becomes a layer-chip.
- Validation: the detail head gets "Select <component> in Components" before Validate and Reset; Errors rows get Reveal in Elements when their property has a field element.
- Both details use collapsible `.section` headers with a count slot instead of bare h3; Validation opens Errors first when there are errors.

Build item 4 (smaller items and the guide):
- Memory: no "Page memory" row on a page that is not cross-origin isolated (the existing spec; the code shows "– – –").
- Store: the Origin section comes before "Find in state" and the state tree (Changes, Origin, State), as in Messaging.
- Plugins: a section title equal to the panel label is not shown.
- Profiler: below 480 px the Activities list is at most 3 rows high.
- Guide: the Refresh list names i18n and Validation and drops "the count" from the toolbar order (counts are in the status bar).

Dropped after checking HEAD: the guide's "opens on Components the first time" (already reads Overview, `user-guide.md:149` and 178); the narrow app switcher (T2; built in round 68 as an icon below 900 px).

Not built while unanswered (defaults keep today's behaviour): U1 Refresh in the status bar on every tab, U2 Overview as the fallback when an optional tab disappears (stays Components), U3 a first-run shortcut hint, U4 "Renderers: none" as an Aurelia-1-only warning.

Aurelia 1: every item applies to both versions; i18n and Validation already read both.

## Capabilities

### Modified Capabilities
- `timeline-tab-ui`, `overview-tab`, `panel-router-tab`, `i18n-tab`, `validation-tab`, `store-tab`, `plugin-ui`, `profiler-tab-ui`.

## Impact

- `src/panel/tabs/timeline-tab.*`, `overview-tab.*`, `router-tab.ts`, `i18n-tab.*`, `validation-tab.*`, `memory-tab.ts`, `store-tab.html`, `profiler-tab.css`, `src/sidebar/components/plugin-content.*`.
- e2e selectors for i18n and Validation rows (`tr`, `link-btn`) and the warning "(2×)" assertions.
- Docs: `docs/user-guide.md` and the matching Antora pages. Screenshots are QA's.
