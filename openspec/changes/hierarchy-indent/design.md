# Design

## Context

Spacing tokens: `--space-3` 8 px, `--space-4` 12 px. `.section-header` has `padding: 0 var(--space-3)`, so a top-level disclosure starts at 8 px. `.property-list` has `padding-left: var(--space-3)` and a row at depth 0 starts at 8 px: top-level sections line up. Inside Internals, `.internals-body > .section > .section-header` has `padding-left: calc(var(--space-3) + var(--space-4))` (disclosure at 20 px), but `.section-body` gets nothing, so the Controller rows start at 8 px, 12 px left of their header. Children that were fixed one by one carry their own level offset: `.flow-groups` (`calc(space-2 + space-4 + space-2 + space-4)`), the Open in Services button (`3b06268`), `.dep-preview` (`padding-left: var(--space-4)`). Property rows indent `row.depth * 12px` inline; the Add editor uses `adding.indent`.

## Decisions

**D1 The level owns the indent.** Replace the header-only rule with one rule for both parts of a nested section:

```css
.internals-body > .section > .section-header,
.internals-body > .section > .section-body { padding-left: var(--space-4); }
```

and keep `.section-header`'s own `--space-3`, so the header becomes `space-3 + space-4` as today and the body's children keep their own `--space-3` inside a body shifted by `--space-4`. The exact selector form (a custom property `--level-indent` set on the nested section, or the rule above) is the developer's choice; the constraint is one declaration for header and body together, no per-child level offsets.

**D2 Remove compensations.** Every child rule that adds a level offset by hand is reduced to its own offset relative to its section body: `.flow-groups`, the Open in Services button, `.dep-preview`, and any found in the audit. A child's own sub-level (for example the DI preview under its row, flow groups under their flow head) keeps one `--space-4` relative to its parent row, not to the section.

**D3 Audit list.** The developer walks, on both surfaces (Elements sidebar, Aurelia panel), at sidebar width (narrow container query) and wide, on `e2e/fixtures/aurelia-app` and `e2e/fixtures/aurelia1-app`:
- inspector top-level sections: Errors, Bindables, Properties, Custom attributes, Repeat context, Route, Slots, Updates, plugin sections;
- Internals groups: Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition, Template; their property-lists, hook rows, computed rows, DI rows and previews, reactivity flow groups, state notices, "Not available for Aurelia 1." texts;
- nested property-list rows (one 12 px step per depth) and the Add editor;
- detail sections of Services, Router, Store, Plugins, Timeline and Leak check.
Each mismatch found is added below under "Audit result" with its fix, before the change is archived.

**D4 Guard.** A shared e2e helper measures, for a given section, the header disclosure's left edge `h` and each direct child row's left edge `x`, and asserts `h - 0.5 <= x <= h + 12 + 2`. Used in `e2e/tests/inspector-devtools.spec.ts` for the user's case (Internals > Controller, first row) and every Internals group that has rows on the fixture, at a narrow and a wide panel width, on v2 and v1; and in one panel tab spec per tab with nested detail sections. Property depth: rows of an expanded object step 12 px per depth (± 1 px).

## Audit result

(Filled in by the developer during task 1.)

## Risks

Removing compensations can shift children that were right by accident; the D4 helper runs over every group, and the screenshot check catches the rest.
