## ADDED Requirements

### Requirement: List and graph views
The expanded Reactivity section SHALL show two `aria-pressed` buttons "List" and "Graph" above its content when the inspector is at least 480 px wide, with "List" pressed by default. Below 480 px the buttons SHALL be hidden and the list SHALL be shown. The chosen view SHALL be stored under `au-devtools.reactivity.view` and restored for the next component and session.

#### Scenario: Switch to the graph
- **WHEN** `user-card` is selected in the panel, Reactivity is expanded and the user presses "Graph"
- **THEN** "Graph" has `aria-pressed="true"` and a group named "Reactive dependencies graph" is shown instead of the tree

#### Scenario: Narrow inspector
- **WHEN** the Elements sidebar is 220 px wide and the stored view is `graph`
- **THEN** the switch is hidden and the list is shown

### Requirement: Graph layout
The graph SHALL place properties (own keys and foreign paths) in the first column, getters in the following columns by how many getters they read through, and readers (bindings and `@watch`) in the last column, with an edge from each read vertex to each vertex that reads it. Each vertex SHALL show its label (ellipsized, full text in its title) and its kind word: `get` for getters, the Template kind label for bindings, `watch` for watchers; foreign paths SHALL be drawn dashed.

#### Scenario: User card chain
- **WHEN** the graph for `user-card` is shown
- **THEN** `name` is in the first column, `initials` (kind `get`) in the middle, the `${initials}` binding in the last column, with edges `name → initials` and `initials → ${initials}`

#### Scenario: Getter chain depth [unit]
- **WHEN** getter `b` reads getter `a`, which reads key `x`
- **THEN** `x` is in column 0, `a` in column 1 and `b` in column 2

#### Scenario: Getter cycle [unit]
- **WHEN** getters `a` and `b` read each other
- **THEN** the layout finishes and both are drawn with both edges

### Requirement: Graph highlight and open
Hovering or focusing a vertex SHALL highlight it, its edges and its direct neighbours and dim the others. A click, Enter or Space SHALL select the vertex only (`aria-current="true"`). Double click or Alt+Enter SHALL open it with the same behaviour as opening the matching list row (jump to the Template binding, or focus the key's row in the list view).

#### Scenario: Open a binding from the graph
- **WHEN** the user double-clicks the `${initials}` binding vertex with the Template section collapsed
- **THEN** the Template section is expanded and focus is in the binding row with the same id

#### Scenario: Highlight neighbours [unit]
- **WHEN** focus is on `initials`
- **THEN** `name`, `${initials}` and their two edges are highlighted and other vertices are dimmed

### Requirement: Graph keyboard
The graph SHALL have one tab stop. Up/Down SHALL move to the previous/next vertex in the column, Right to the first vertex it points to, Left to the first vertex pointing to it, Home/End to the first/last vertex. Each vertex SHALL have an accessible name with the same words as the list ("initials, getter, 1 read, 1 used by").

#### Scenario: Keyboard path
- **WHEN** focus is on `name` and the user presses Right twice
- **THEN** focus is on `initials` and then on the `${initials}` binding

### Requirement: Graph size cap
With more than 120 vertices the graph SHALL NOT be drawn; the section SHALL show "Too many dependencies to draw (<n>). Use the list." and a "Show list" button that switches to the list and stores that choice.

#### Scenario: Cap [unit]
- **WHEN** a snapshot gives 121 vertices and the view is `graph`
- **THEN** the cap text with 121 and the "Show list" button are shown and no layout runs
