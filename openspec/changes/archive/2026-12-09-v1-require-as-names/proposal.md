## Why

In Aurelia 1, `<require from="./user-card" as="person-card">` puts `<person-card>` in the template and the page, but the tree, the inspector header and Definition Dependencies say `user-card`, and searching the tree for `person-card` finds nothing. The user cannot match what DevTools shows to the markup. Closes the round 28 QA notes row on `<require as>` names.

Roadmap feature id: `v1-require-as-names` (roadmap "Next: round 30", item 1). Dependencies: `round-29-leftovers` first (build order); `tree-name-rules` (item 6) builds on the tag this item adds.

## What Changes

- A custom element whose host tag differs from its registered name gets that tag on its tree node (`ComponentNode.tag`, only when it differs).
- The tree row and the inspector header show "person-card (user-card)": the written tag first, the registered name muted; the row's `aria-label` reads both.
- Components search, Find and the qualifiers match either name.
- Definition Dependencies list a `<require as>` resource by the name the view uses, with "(user-card)" after it when it differs.
- Aurelia 1 first. Aurelia 2 (`<import from as>`, `@customElement` aliases) gets the same rule only if the first task confirms rc.2 renders the alias as the host tag; otherwise Aurelia 2 works as before.
- Not changed: custom attributes under an `as` name keep their registered name (guide note); containerless elements keep their registered name; the Resources tab.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree`: ADDED "Host tag of a component used under another name".
- `component-tree-ui`: ADDED "Row label with the written tag", "Search matches the written tag".
- `component-inspector`: ADDED "Header and Dependencies under the written name".

## Impact

`src/hook/v1.ts` (`v1HostTag`), `src/hook/tree.ts` (`buildV1Tree`, maybe `buildTree`), `src/hook/definition.ts` (`v1Dependencies`), `src/shared/types.ts` (`ComponentNode.tag?`), `src/sidebar/components/tree-view.ts|html`, `tree-search.ts`, `inspector-view.ts|html`, `src/panel/tabs/components-tab.ts` (`rowFilterOf`), the v1 fixture (one `<require as>`), unit tests, e2e, guide Components and "Aurelia 1 differences", Antora `components.adoc`. No permission, dependency or pre-hook byte. Not a recording path.
