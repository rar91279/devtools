# reactivity-section Specification

## Purpose

Defines the inspector's Reactivity section: how a component's reactive dependencies are listed, labelled, opened and kept fresh in both the Aurelia panel and the Elements sidebar.

## Requirements

### Requirement: Reactivity section placement and title
The shared inspector SHALL show a section titled "Reactivity" directly after Computed and before the dependency-injection section, on both the panel and the Elements sidebar, for every selected component. Its header SHALL be a `button.section-header` with `aria-expanded` and `data-section="reactivity"`, and its count SHALL be the number of top-level nodes. The section SHALL load its data only when it is expanded and when the selected component changes while it is expanded.

#### Scenario: Section order
- **WHEN** a component is selected
- **THEN** the inspector's section headers contain "Reactivity" immediately after "Computed" (when Computed is shown) and before the dependency-injection header

#### Scenario: Lazy load
- **WHEN** a component is selected while the Reactivity section is collapsed
- **THEN** no `getReactivity` call is made until the user expands the section

### Requirement: Three-level reactivity tree
The section body SHALL be one tree (`role="tree"`, label "Reactive dependencies") where level 1 is each node, level 2 is a "Reads" group and a "Used by" group (a group with no entries is not rendered), and level 3 is each entry, labelled in the code font.

#### Scenario: Spoken badges
- **WHEN** the `initials` row is rendered
- **THEN** each of its badges has a spoken form ("getter", "1 read", "1 used by") and none relies on colour alone

#### Scenario: Large component starts collapsed
- **WHEN** the data has more than 8 nodes
- **THEN** every level-1 row starts collapsed; with 8 or fewer, all rows start expanded

#### Scenario: Expansion survives refresh
- **WHEN** the user collapses the `name` row and the section reloads with the same nodes
- **THEN** `name` is still collapsed

### Requirement: Reactivity row badges
A level-1 row SHALL show `get` for a getter, `N reads` and `N used by` (zero counts omitted), and for a foreign node with a class hint a muted class badge titled "Class name in this build (may be minified)". A level-3 row SHALL show the entry's kind word: the Template section's label for a binding type, or `watch`, `get`, `this`.

#### Scenario: Kind words match the Template section
- **WHEN** a binding entry is shown for a binding the Template section lists
- **THEN** its kind word equals the kind label of that binding's Template row

#### Scenario: User card tree
- **WHEN** `user-card` is selected and Reactivity is expanded
- **THEN** the row `name` has the badge "2 used by", and under its "Used by" group the rows `initials` (kind `get`) and `name` (the binding) appear; the row `initials` has badges `get`, "1 reads" and "1 used by", and its "Reads" group contains `name` (kind `this`)

#### Scenario: Foreign node
- **WHEN** `service-scope` is selected and Reactivity is expanded on the shared production fixture (`build:prod`, served on `http://localhost:4174`)
- **THEN** a level-1 row labelled `counter.count` exists, and its class badge (if any) is muted and titled "Class name in this build (may be minified)"

### Requirement: Reactivity section states
The section SHALL show: while loading, the previous rows dimmed with the busy accent bar (no text on the first load); on error, a `state-notice` with a Retry button that reloads only this section; with no nodes, the text "No reactive dependencies" with the header count 0 (the section stays visible); for an Aurelia 1 component, the text "Not available for Aurelia 1." without calling the hook; for a stale (detached) component, the last rows without refreshing.

#### Scenario: Empty component
- **WHEN** the fixture `static-badge` is selected and Reactivity is expanded
- **THEN** the section is visible with count 0 and shows "No reactive dependencies"

#### Scenario: Error and retry
- **WHEN** `getReactivity` returns `{ error: 'boom' }`
- **THEN** a `state-notice` with role `alert` and a Retry button is shown, and activating Retry calls `getReactivity` again

#### Scenario: Aurelia 1 component
- **WHEN** a v1 component is selected and Reactivity is expanded
- **THEN** the section shows "Not available for Aurelia 1." and `getReactivity` is not called

### Requirement: Single click selects, open navigates
A single click on any row SHALL only select it. Opening a row (double click, or Alt+Enter) SHALL: for a binding entry with a `bindingId`, expand the Template section and that binding's row, scroll it into view, focus it and announce "Showing binding in Template"; for a getter or own-key entry, focus and expand that key's level-1 row. Other rows, and all rows of a stale component, SHALL do nothing on open. Openable rows SHALL carry `aria-keyshortcuts="Alt+Enter"`.

#### Scenario: Single click does not jump
- **WHEN** the user clicks the `${initials}` binding entry once
- **THEN** that row is selected and the Template section's expanded state is unchanged

#### Scenario: Double click jumps to Template
- **WHEN** the user double-clicks the binding entry under `initials` → "Used by" with the Template section collapsed
- **THEN** the Template section is expanded, the binding row with the same id is expanded, and `document.activeElement` is that binding row

#### Scenario: Keyboard-only jump
- **WHEN** the user tabs into the Reactivity tree, moves with Down to the binding entry under `initials`, and presses Alt+Enter
- **THEN** `document.activeElement` is inside the Template binding row for `initials`

#### Scenario: Getter entry focuses its node
- **WHEN** the user opens the `initials` entry under `name` → "Used by"
- **THEN** the level-1 row `initials` is focused and expanded

### Requirement: Jump to a binding missing from the Template snapshot
When an opened binding entry's `bindingId` is not in the current Template snapshot, the section SHALL reload the Template snapshot once and retry; if the binding is still missing it SHALL announce "Binding is no longer in the template" and keep focus on the entry.

#### Scenario: Missing binding
- **WHEN** a binding entry with `bindingId` `binding-9` is opened and neither the current nor a reloaded Template snapshot contains `binding-9`
- **THEN** the template snapshot is requested exactly once more, the live region says "Binding is no longer in the template", and focus stays on the entry

### Requirement: Reactivity refreshes on property changes
While the section is expanded and the component is not stale, it SHALL reload when a property change of the selected component is detected, whether pushed by the hook or found by the poll fallback, at most once per 150 ms burst. The section header SHALL have the title "Dependencies as of the last evaluation".

#### Scenario: Debounced reload
- **WHEN** three property-change messages for the selected component arrive within 100 ms
- **THEN** `getReactivity` is called exactly once, 150 ms after the last message

#### Scenario: Poll fallback
- **WHEN** the page cannot push property changes (the panel polls instead), Reactivity is expanded and a polled change of the selected component is found
- **THEN** `getReactivity` is called once, 150 ms later

#### Scenario: Real DevTools path
- **WHEN** the extension runs in a real DevTools window (driven over CDP), the `user-card` component is selected in the Aurelia panel and Reactivity is expanded
- **THEN** the `name` and `initials` rows appear, loaded through `chrome.devtools.inspectedWindow.eval`

### Requirement: Reactivity section fits the narrow sidebar
When the section body is narrower than 320px (container query), level-1 count badges SHALL collapse to `reads·used by` (for example `1·1`) while keeping the full spoken form and title; labels SHALL ellipsize with the full text in `title`, and the section SHALL NOT scroll horizontally.

#### Scenario: Narrow sidebar
- **WHEN** the sidebar is 220px wide and `user-card` is selected with Reactivity expanded
- **THEN** the `initials` row shows `1·1` and the section's `scrollWidth` does not exceed its `clientWidth`
