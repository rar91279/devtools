## Why

Round 81 QA (`docs/team/roadmap.md`, round 81 status) left two open product defects and one small review finding. The carry-over rule makes them item 0 of round 82.

## What Changes

- Defect 1: a template controller selected from the Components tree or the Sources pane reads "custom element". `kindLabel` checks `nodeType` first, and selecting by key always reports custom-element. It now checks the force info and the built-in template controller names first.
- Defect 2: the Memory creation kind buttons (`creation-flame.html`) are `text-btn` without `data-icon`, so `tests/nav-action-usage.spec.ts` "action button look" fails. They get a `segment-btn` class, and that class goes into the test's EXCEPTIONS list as the segmented-choice look.
- Review 4 (WCAG 2.5.3): the Messaging Log button's accessible name "Log counter to console" does not contain its visible text. It becomes "Log to console: counter".
- Review 3 (process): a developer who renames a shown word greps the old word in `e2e/` and `e2e/docs/` in the same commit. This goes into every round 82 change's tasks.

## Capabilities

### Modified Capabilities
- `component-inspector`: the kind label holds for every way of selecting.
- `messaging-tab`: action names contain the visible words.

## Impact

`src/sidebar/components/inspector-view.ts` (`kindLabel`), `src/panel/tabs/creation-flame.html`, `tests/nav-action-usage.spec.ts`, `src/panel/tabs/messaging-tab.ts` (`logLabel`), unit specs and the e2e names that read the Log label. 0 hook bytes. Aurelia 1 and 2 alike.
