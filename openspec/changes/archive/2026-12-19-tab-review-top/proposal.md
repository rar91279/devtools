## Why

The user asked on 2026-12-18 to build the whole tab review (`docs/team/tab-review-2026-12-18.md`, "build all of it"). Round 65 built the shared patterns; `navigation-and-detail-facts` takes the navigation and detail-fact findings. This change takes the rest of the top 15 and the per-tab findings of the four tabs a developer opens first: Overview, Components, the inspector and Store.

Still open at HEAD `808a06be` (each checked against the code, see design.md "Context"):

- 1: the Overview "N errors" link opens Components without a filter, so the failing component still has to be found.
- 3: the Store "Action payload" is collapsed under the whole state tree.
- 4: a disabled "Clear counts" takes the first Components toolbar slot, and Expand all and Collapse all take two buttons.
- 14: a Computed row with only a getter shows no value, also when Aurelia already runs the getter.
- 3.2, 3.4, 3.5 (Overview), 3.9, 3.10, 3.13 (Components), 3.14-3.17 and 3.19-3.23 (inspector), 3.60 (Store).

Feature id: user request 2026-12-18 (tab review, top 1, 3, 4, 14 and per-tab 3.2-3.23, 3.60). Dependencies: `tab-consistency` archived; `di-single-row` (also in the inspector) is built first.

## What Changes

- Overview: the error count opens Components with the search set to `has:errors` (1). "Aurelia N" shows on an app header only when the page's apps differ in version or the app is in an iframe (3.2). The components count is the link that selects the root, and "Show root" goes (3.4). Plugin names link to the Plugins tab (3.5).
- Components: "Clear counts" renders only while Track updates is on, after the expand button; Expand all and Collapse all become one toggle button (4). The panel inspector header drops "In the Console: $auN", which the selected tree row already shows; the Elements and Sources panes keep it (3.9). The no-match empty state names the filter syntax (3.10). Tree rows indent 12 px per level instead of 14 (3.13).
- Inspector: getter-only Computed rows follow the setter rule: the value when Aurelia already runs the getter, else the "(…)" Read button (14, hook change about −20 to +40 bytes). Reactivity leaves out an empty "Reacts here" group and the "reacts: none" note (3.14); a hop's mode is left out when it equals the row's mode (3.16). Repeat context shows the item, `$index` and `$length` first, then one muted flags row (3.15). The Internals subtitle goes into the header's title (3.19). Plugin sections lose the word "plugin" in the count slot; Slots "1/2" reads "1 of 2 filled" (3.20). "N watch" reads "N watched" at every width, ellipsized when narrow (3.21). A bindable bound with its default `toView` mode hides the mode label and keeps it in the title (3.22). The Sources pane note reads "Read only" with the rest of the sentence in the title (3.23). The cached-view owner in Container hierarchy (3.17) is checked; a fix is built only if the check finds a wrong owner.
- Store: Action payload moves directly under Changes and is open by default (3). The Changes column shows bare numbers; the "current" label shows only after time travel, when the current row is not the newest (3.60).

Aurelia 1 and 2: both. No dependency, permission or manifest change. Hook: only the Computed rule (finding 14), measured against the 249,800 bar.

## Capabilities

### Modified Capabilities
- `overview-tab`: headers, links, error filter.
- `component-update-highlighting`: Clear counts only while tracking.
- `component-tree-ui`: one expand toggle, no-match text, indent.
- `console-references`: no Console line in the panel inspector header.
- `component-inspector`: Internals subtitle, getter values, repeat context, count slots, bindable mode label.
- `reactivity-section`: no empty Reacts here, no repeated hop mode.
- `property-watch-and-break`: "N watched" at every width.
- `sources-sidebar`: shorter read-only note.
- `store-tab`: payload order, bare change counts, current label after time travel.

## Impact

- `src/panel/tabs/overview-tab.*`, `components-tab.*`, `store-tab.*`; `src/sidebar/components/inspector-view.*`, `tree-view.html`; `src/sources/sources-app.html`; `src/hook/component-extras.ts`.
- Unit tests of those files; e2e text updates for `overview-devtools`, `panel-components*`, `inspector-*`, `store-*`, `sources-*` (QA runs them).
- Docs: `docs/user-guide.md`, Antora `overview.adoc`, `components.adoc`, `store.adoc`, `sources.adoc`. Screenshots: QA.
