## Why

The user (2026-12-15, round 50): the action reads "Open in Sources" while its sibling reads "Open in editor". Both should use the same form: "Open in sources", lowercase, plural, matching "Open in editor".

Roadmap feature id: `open-in-sources-wording` (roadmap "Next: round 50", item 4). Dependencies: runs last in round 50, after `editor-reopen-focus`, `picker-isolation` and `push-type-and-load`, so the strings and their test expectations change once.

## What Changes

- Every phrase that names the action changes "in Sources" to "in sources": "Open in sources", "Open template in sources", "Open <member> in sources", "Open the component class in sources", "Open the selected route's component in sources", "Opened <file>:<line> in sources", "Could not open <site> in sources", and the same phrases in titles, `aria-label`s, menus, notices and announcements.
- The in-app shortcut list and `docs/antora/modules/ROOT/pages/shortcuts.adoc` change together (the parity test in `tests/shortcuts.spec.ts` keeps them equal).
- The user guide, the Antora pages, the store listing, `openspec/specs` and the unit and e2e expectations follow.
- Unchanged: the nav-action button label "Sources" (it names the panel), phrases that name the panel ("the Aurelia pane in Sources", "the Sources panel"), Chrome's own menu item "Reveal in Sources panel", `docs/team/` history, archived changes and `docs/store/release-notes-2.0.0-rc.1.md` (it records what shipped).
- A unit test greps `src/` and `docs/` (except `docs/team/` and the rc.1 release notes) so no "Open … in Sources" phrase comes back.

No behaviour, permission, dependency or manifest change.

Aurelia 1: works as before; the strings are shared.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: the action wording.

## Impact

- About 25 files in `src/` (inspector, stack trace, Data flow listeners, Router, Messaging, Timeline, Resources, Services, the debug host messages, the shortcut list), about 15 in `docs/` (guide, Antora pages, store listing), 19 spec files in `openspec/specs`, about 40 test files in `tests/` and `e2e/tests` (345 matching lines in all on 2026-12-15).
- Docs screenshots that show the menu are regenerated at QA.
