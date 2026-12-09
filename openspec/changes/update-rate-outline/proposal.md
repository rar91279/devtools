## Why

Track updates draws the same 2px outline for a component that updated once and one that updates sixty times a second, so the hot spot does not stand out (the `shortcut:` in `updates.ts` names a heat tint as the upgrade). The tree finds updated rows with `is:updated` but cannot order them by how often they updated. Closes backlog #107.

Roadmap feature id: `update-rate-outline` (roadmap "Next: round 31", item 3). Dependencies: `round-30-leftovers` (hook build; `components-tab.ts` `badgesOf`).

## What Changes

- The flash outline grows with the update count inside its lifetime: 1-2 updates 2px (today), 3-9 updates 3px, 10 or more 4px with a translucent fill in the same accent. The "×N" label stays. One accent colour, no scale; forced colours and reduced motion as today.
- A Components search qualifier `sort:updates` lists the matching rows flat, ordered by update count, highest first; other qualifiers and words narrow first.
- Aurelia 1 and Aurelia 2 (the highlighter and the tree search are shared).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-update-highlighting`: MODIFIED "Flash appearance" (strength by count).
- `component-tree-ui`: ADDED "Most updated order".

## Impact

`src/hook/updates.ts` (`drawBox`, the overlay CSS, the `shortcut:` comment), `src/panel/tabs/components-tab.ts` (`QUALIFIERS`, `parseTreeQuery`, the shown items, the unknown-filter text), possibly `src/sidebar/components/tree-view.ts` (a flat list mode), unit tests, e2e on both fixtures, guide Track updates and Components, Antora `components.adoc`. The flash path runs only while Track updates is on: measured. No permission, dependency or pre-hook byte.
