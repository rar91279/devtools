## Why

After the structural changes of round 10, the remaining friction is words: one feature with four names ("Flash components on update", update counts, `×0`, Recent updates; `ux-heuristics-round-10.md` H3), subscribers called listeners or "Delivered to" (H4), tree badges in framework jargon and a bare "32" (`ux-walkthrough-round-10.md` W8), a Services list without column headers whose dots and counts need decoding (W10), a Router "Test" button and internal `aui-N` ids (W12), a "Show full paths" checkbox for what users want by default (H15), and empty or loading states without a next step (H9, H12). This change puts every remaining word fix into one pass, so the screenshots change once.

Roadmap feature id: `one-name-per-thing` (roadmap "Next: round 10", item 6; architecture §16 R10-6).
Dependencies: all other round 10 items (last; owns the round's screenshot pass).

## What Changes

- "Track updates": setting label, help text, announcements; "Clear counts" always shown as text, disabled while off; no `×0`.
- Messaging: "subscribers" and "Received by" everywhere; Timeline "Show subscribers".
- Tree: no "template" badge; "no host element", "shadow DOM", "2 items", "activating 2.3 s"; "Still activating (2)" toggle shown only while something is activating; count "32 components"; search `aria-label` "Find component".
- Inspector: "Still activating (2.3 s)." line.
- Services: header row "Service", "Lifetime", "Created"; "yes" instead of dots; origin column only when two or more categories are shown; "11 services" in the container tree; summary "<n> services shown, <m> hidden by the filters".
- Router: "Check match"; no `(aui-N)` in values; full paths always; "URL" / "Title".
- The empty and loading texts of H9.
- Glossary in `design-constraints.md` §10 already has the round 10 rows; this change applies them.

Out of scope: hiding tabs by content, new features, the Messaging `unsupported` notice (round-11 candidate 8).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: REMOVED "Update highlight setting in the dialog"; ADDED "Track updates setting".
- `component-update-highlighting`: REMOVED "Clear counts", "Alt+U toggles update highlighting"; ADDED replacements.
- `timeline-tab-ui`: REMOVED "Show listeners from a BUS row"; ADDED "Show subscribers from a message row".
- `messaging-tab`: ADDED "Subscribers in every label".
- `component-tree-ui`: REMOVED "Badges in words", "Pending badges", "Pending only toggle"; ADDED replacements and the component count.
- `component-inspector`: REMOVED "Activation pending line"; ADDED "Still activating line".
- `services-tab`: ADDED table header, counts and summary.
- `panel-router-tab`: REMOVED "Test a path without navigating", "Full path toggle"; ADDED "Check match", "Full paths always", "Plain route values".
- `ui-states`: ADDED "Round 10 state texts".

## Impact

- `settings-page.*`, `devtools-shell.ts` (announcements), `components-tab.*` (`BADGE_WORDS`, toolbar, count), `inspector-view.*`, `timeline-tab.*`, `messaging-tab.*`, `services-tab.*`, `router-tab.*`, `store-tab.*`, `reactivity` texts, `state-notice.ts`.
- Tests: unit specs of each touched tab; e2e selectors on old words; Antora screenshots regenerated (`e2e/docs/playwright.config.ts`).
- No new dependency, permission or hook method.
