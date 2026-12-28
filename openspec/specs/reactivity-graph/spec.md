# reactivity-graph Specification

## Purpose
The data flow of a component as a graph: its model, its layout and the view that draws it over the whole Aurelia panel.

## Requirements
### Requirement: Graph model
The graph SHALL be built from the same `DataFlowSnapshot` as the Reactivity rows, with one box per source, bindable, property, getter, callback, watcher, page part and child component property, and one arrow per read, binding or call in the snapshot. A template controller SHALL NOT get an arrow to what it contains. Left-out hops SHALL be one box "and <n> more".

#### Scenario: Shared property [unit]
- **WHEN** two getters read `items`
- **THEN** `items` is one box with an arrow to each getter

#### Scenario: If with steps inside [unit]
- **WHEN** an `if` depends on `open` and contains a part that reads `name`
- **THEN** there is no arrow between the `if` and the part

#### Scenario: Left-out hops [unit]
- **WHEN** a chain says that 4 more hops exist
- **THEN** a box reads "and 4 more" and is not a link

### Requirement: Graph boxes match the rows
Boxes SHALL take their names, reasons and tooltip sentences from the rows' code, so a value read through a repeat is one source box with its path. A page part with a two-way binding on the property itself SHALL count both as a source and as a target of that property, as in the rows, and SHALL be drawn as one arrow. Values SHALL come from the caller, which hides them as the rows do.

#### Scenario: Two-way input [unit]
- **WHEN** an input writes `coupon` and the getter `total` reads `coupon`
- **THEN** the chain of `total` holds the input among what it comes from, with one arrow between the input and `coupon`

#### Scenario: Repeat item moves [unit]
- **WHEN** the item that supplies `email` moves from index 0 to 1
- **THEN** the box reads "app.users[1].email" and keeps its id

### Requirement: Graph layout
The layout SHALL place boxes in columns from source to effect. No two boxes SHALL overlap and no arrow SHALL run through a box. An arrow that closes a cycle SHALL run around the boxes, below them and back. The same model SHALL give the same layout.

#### Scenario: Fixture snapshots [unit]
- **WHEN** the snapshots of `app`, `counter` and `user-card` are laid out
- **THEN** no boxes overlap and no route crosses a foreign box

#### Scenario: Generated models [unit]
- **WHEN** models with 50, 150 and 300 boxes, among them cycles and unconnected boxes, are laid out
- **THEN** the same holds and every edge has a route

### Requirement: Opening the graph
In the Aurelia panel the Reactivity header SHALL have a "Show graph" button that opens the whole component, and each row SHALL have, at the right end of its first line, an icon button "Show graph of <property>" that opens the chain of that property; the icon SHALL appear on hover and keyboard focus. The Elements and Sources panes SHALL have neither.

#### Scenario: From a row [e2e]
- **WHEN** the user activates "Show graph of value" on the `value` row of `counter`, on both fixtures
- **THEN** the view shows the chain of `value`, and Escape returns focus to the button

#### Scenario: Collapsed or empty section [unit]
- **WHEN** the Reactivity section is collapsed or has no rows
- **THEN** its header has no "Show graph" button

#### Scenario: Shortcuts under the graph [unit]
- **WHEN** the graph is open and the user presses Ctrl+K, Alt+[ or Alt+P
- **THEN** the panel does nothing

#### Scenario: Panes [unit]
- **WHEN** the inspector renders without the `show-graph` callback
- **THEN** no "Show graph" button exists

### Requirement: Closing the graph
The graph SHALL cover the whole panel. Escape in the graph and Close SHALL close it; Escape in "Find in graph" SHALL first clear the text, then go back to the graph. Closing SHALL return focus to the control that opened it, or to the Reactivity header when that control is gone.

#### Scenario: Focus returns [e2e]
- **WHEN** the user opens the graph from the `value` row and presses Escape
- **THEN** the graph closes and "Show graph of value" has the focus

#### Scenario: Escape three times [unit]
- **WHEN** the search has a text and the user presses Escape three times
- **THEN** the text is cleared, the graph has the focus, the graph is closed

### Requirement: Boxes and arrows
Each box SHALL show its kind, its name, its current value when known, and its reason, in up to two lines, when it is not observed, dirty-checked or one time. All boxes SHALL have one shape, with a word and a dot for the kind. An arrow SHALL name a binding mode that differs from the default, and `toView` only while its chain is lit. A value hidden by the Hide values pattern SHALL be hidden in the box, the details and the accessible name.

#### Scenario: Hidden value [unit]
- **WHEN** the component has `password` and the default pattern is on
- **THEN** its box, details and accessible name hold no part of the value

#### Scenario: Hidden key inside an object [unit]
- **WHEN** the preview of `login`, an object or a Map, shows the key `token`
- **THEN** its whole value reads "[hidden]"

#### Scenario: Very long value [unit]
- **WHEN** a property holds a string of 500,000 characters
- **THEN** its box, details and accessible name hold at most its first 300 characters and "…"

#### Scenario: Reason [unit]
- **WHEN** a getter is dirty-checked
- **THEN** its box says so in words

#### Scenario: Magenta means selected [unit]
- **WHEN** the graph shows a child component and nothing is selected or focused
- **THEN** no box or arrow uses the accent colour


### Requirement: Reason in two lines
A reason in a box SHALL break at a word, and inside a name at a capital only when the whole reason fits two lines that way. What two lines cannot hold SHALL be cut, and the title of the box SHALL hold all of it.

#### Scenario: Long reason [unit]
- **WHEN** `selectedCustomerName` is not observed
- **THEN** its box reads "Not observed: changing selectedCustomerName does not update the view." in two lines, without "…"

#### Scenario: Too long for two lines [unit]
- **WHEN** `selectedCustomerName` is not read by the view, whose reason is longer than two lines
- **THEN** the second line ends with "…" and the title of the box holds the whole sentence

### Requirement: Words of an arrow stay readable
The word of an arrow SHALL stand at its own arrow, where no other arrow and no other word of the same gap is, if there is such a place. Otherwise it SHALL cover the arrows behind it with the canvas colour. No arrow SHALL be drawn over a word, also while it is dimmed.

#### Scenario: Two arrows side by side [unit]
- **WHEN** two arrows with words run through the same gap
- **THEN** no other arrow crosses the box of either word, or the word covers it with the canvas colour

### Requirement: Highlight and details
Hover and focus on a box SHALL highlight everything it comes from and everything it leads to; a focused or selected box SHALL also dim the rest, hover SHALL NOT. The details column SHALL show the box with "Comes from", "Goes to" and "Leads to", and "Show row", which closes the view and focuses the row. A choice in the header SHALL switch between the whole component and the chain of one property.

#### Scenario: Highlight [unit]
- **WHEN** a getter box gets focus
- **THEN** its direct and indirect sources and effects are highlighted and other boxes are not

#### Scenario: Show row [e2e]
- **WHEN** the user activates "Show row" for `doubled`
- **THEN** the view closes and the `doubled` row has focus

### Requirement: Zoom, pan and keyboard
The view SHALL offer zoom in, zoom out and Fit, pan by dragging and scrolling, and zoom with Ctrl and the wheel. One box SHALL be the tab stop; arrow keys SHALL move between boxes and bring the focused box into view. Each box SHALL have an accessible name with kind, name, value and reason. Movement SHALL not be animated under `prefers-reduced-motion`.

#### Scenario: Arrow keys [e2e]
- **WHEN** a box has focus and the user presses Right
- **THEN** a box in the next column has focus and is in view

#### Scenario: Every box by keyboard [unit]
- **WHEN** the user moves with the arrow keys from the first box
- **THEN** every box can be reached, and one box at a time is the tab stop

### Requirement: Live refresh of the graph
The open graph SHALL follow the snapshot of the Reactivity section and SHALL make no page call of its own. A snapshot with the same boxes and arrows, and a value pushed without a snapshot, SHALL change only texts: no layout and no new SVG nodes. Only a value that is wider than its box SHALL cause a new layout. A changed snapshot SHALL reuse the nodes of boxes that stay and keep focus, zoom and position. No refresh SHALL run while the view is closed and the section is collapsed.

#### Scenario: Unchanged structure [unit]
- **WHEN** a snapshot arrives with the same structure and a new value
- **THEN** the box elements are the same nodes, the layout ran once in total and the value text is new

#### Scenario: Longer value [unit]
- **WHEN** `value` changes from 1 to a text that does not fit its box
- **THEN** the box is wider, every box element is the same node, and focus, selection, zoom and position are unchanged

#### Scenario: Focused box gone [unit]
- **WHEN** a snapshot no longer holds the focused box
- **THEN** the nearest box has the focus

#### Scenario: Collapsed section [unit]
- **WHEN** the graph is open and the section is collapsed
- **THEN** the data loads and refreshes; after the graph closes it does not

#### Scenario: Focus and camera [e2e]
- **WHEN** a value changes while a box has focus and the graph is zoomed
- **THEN** focus, zoom and position are unchanged

### Requirement: Selection, reload and detach while open
When another component is selected the graph SHALL show that component. During a page reload it SHALL dim the last graph and then show the restored selection. When the component is gone it SHALL keep the last graph, say "This component is no longer on the page." and stop refreshing. With no component selected it SHALL dim the last graph, say so, and offer neither "Show row" nor "Select in Components".

#### Scenario: Detached [unit]
- **WHEN** the shown component is removed
- **THEN** the view says "This component is no longer on the page." and the boxes stay

#### Scenario: Reload [e2e]
- **WHEN** the page reloads while the graph is open
- **THEN** the graph shows the same component again or says that no component is selected, without an error

### Requirement: Large graphs
The whole component SHALL be drawn only up to 300 boxes. Above that the view SHALL say how many boxes there are and offer the chain of one property. A chain above the limit SHALL be cut at its farthest boxes, with one box "and <n> more" on each side that was cut. Opening a graph of 300 boxes SHALL NOT block the panel for more than 200 ms on the development machine.

#### Scenario: Above the limit [unit]
- **WHEN** the model of a component has 301 boxes
- **THEN** the view draws no whole graph and offers the choice of a property

#### Scenario: Long chain [unit]
- **WHEN** a chain of 21 boxes is cut to 9 around its middle
- **THEN** the 7 nearest boxes stay and a box "and 7 more" stands at each end

#### Scenario: At the limit [manual]
- **WHEN** QA opens a generated component with 300 boxes
- **THEN** the time to the first drawing is at most 200 ms and is reported

### Requirement: Two-way and from-view sources
A two-way binding between a source and a bindable SHALL count in both directions, so the source stands under "Comes from" and under "Goes to". A `fromView` binding SHALL be an arrow from the bindable to its source. This SHALL hold for every hop up the chain.

#### Scenario: Two-way bindable [unit]
- **WHEN** `counter` binds `value.two-way="counter"` and the graph of the child shows `value`
- **THEN** `app.counter` stands under "Comes from" and "Goes to" of `value`, with one arrow that has a head at both ends

#### Scenario: From view [unit]
- **WHEN** `selected.from-view="current"` is seen from inside the child
- **THEN** the arrow runs from `selected` to `app.current`

### Requirement: Getter values in the graph
The box of a getter SHALL show the value that the inspector already holds. The graph SHALL NOT run a getter. Without a current value the box SHALL show none: after a change of the component, also one that comes while the getters are being read, for a getter that is polled, and for one that reads an object, an array or a property nothing observes. A value that goes away SHALL NOT move a box.

#### Scenario: Known value [unit]
- **WHEN** the inspector holds 4 for the getter `doubled`
- **THEN** its box shows 4

#### Scenario: Unknown value [unit]
- **WHEN** the value of a getter is pending
- **THEN** its box has no value and the getter was not called

#### Scenario: Component changed [e2e]
- **WHEN** `doubled` shows a value and `value` changes on the page, on both fixtures
- **THEN** the box of `doubled` shows no value and no box moves

### Requirement: From the graph to the code
The details of a callback, watcher or getter SHALL offer Sources and Editor, in this order, with the calls the Reactivity rows use. A failure SHALL be said in the details. When Editor leads to Settings the graph SHALL close first.

#### Scenario: Callback [e2e]
- **WHEN** the user selects the box of `valueChanged` and activates Sources, on both fixtures
- **THEN** the Sources panel shows the method

### Requirement: Problems first in the graph
In the graph of a whole component the parts with a reason (not observed, dirty-checked, one time) SHALL be placed first, then larger parts. The order SHALL change only when the structure changes. The choice of a property SHALL say which properties have a reason.

#### Scenario: One part with a reason [unit]
- **WHEN** a component has nine parts and one of them holds a property that is not observed
- **THEN** that part is at the top left, and its option names the reason

### Requirement: Visible target of a page part
Two page parts of the same element SHALL be told apart in their boxes: the tag MAY be cut, the target word SHALL stand uncut at the start of the second line.

#### Scenario: Text and title [unit]
- **WHEN** `<span class="counter-value">` has a bound `text` and a bound `title`
- **THEN** one box shows `text` and the other `title`

### Requirement: Kinds in four role colours
The dot and border of a box SHALL use one of four role colours: source; bindable and property; getter, callback and watcher; page part, controller and child. The kind word SHALL be enough to tell the kind, also in forced colours.

#### Scenario: Forced colours [e2e]
- **WHEN** forced colours are on
- **THEN** every box shows its kind word in a system text colour

### Requirement: Opening zoom of the graph
The graph SHALL open at the top left at 100 %, or at the zoom that fits everything when its smallest text (11 px) is then at least 10 px high, which is 91 %. A chain that does not fit SHALL open with its property at the first third.

#### Scenario: Long chain [unit]
- **WHEN** a chain that would fit at 53 % is opened
- **THEN** it opens at 100 % with its property in view

### Requirement: Grid of boxes
Boxes of one column SHALL start on one line and take one of four widths. A box that alone follows another one within 20 px of its line SHALL stand on that line.

#### Scenario: Chain of getters [unit]
- **WHEN** eight getters each read the one before
- **THEN** their boxes stand on one line

#### Scenario: Value changes [unit]
- **WHEN** a value gets two characters longer and still fits its width step
- **THEN** no box moves

### Requirement: Details on demand
The details SHALL be closed until a click or Enter on a box; a click on the empty canvas or Enter on the same box SHALL close them. Neither SHALL change the zoom. The graph SHALL move only as far as needed to keep the selected chain, or in a direction it does not fit in at least the selected box, beside the details, also when another box is chosen while they are open. Closing them SHALL not move it.

#### Scenario: Details on demand [unit]
- **WHEN** the graph opens, then the user clicks a box, then the empty canvas
- **THEN** no details column is shown, then it shows the box, then it is gone, the zoom did not change, and the position only as far as the details covered the chain

#### Scenario: Details by keyboard [e2e]
- **WHEN** a box has focus and the user presses Enter twice
- **THEN** the details open and close, and the focus stays on the box

#### Scenario: Chain under the details [e2e]
- **WHEN** the user clicks a box whose chain reaches into the place where the details open
- **THEN** the boxes of the chain stand beside the details, when they fit

### Requirement: A real large graph to test with
Both test apps SHALL have a component `order-form` with 40 properties and getters that depend on each other, on a page of its own, whose graph has more than 20 and fewer than 300 boxes.

#### Scenario: Page of the form [e2e]
- **WHEN** the page of `order-form` is opened on the v2 and the v1 fixture and its graph is shown
- **THEN** the graph draws more than 60 boxes

### Requirement: Find in graph
The graph SHALL have a search row "Find in graph" under its bar: always when it has more than 20 boxes to search, otherwise once Ctrl+F, Cmd+F or / is pressed. These keys SHALL NOT reach the tab behind it. Typing SHALL mark every drawn box whose name or binding text holds the text, ignoring case, without moving or hiding a box. Values and "and n more" SHALL NOT be searched.

#### Scenario: More than 20 boxes [unit]
- **WHEN** the graph draws 21 boxes
- **THEN** the row is shown; with 20 it is not, until Ctrl+F

#### Scenario: Marks [unit]
- **WHEN** the user types "cust" and six boxes hold it
- **THEN** six boxes are marked, none has moved and the count reads "6 matches"

#### Scenario: Value [unit]
- **WHEN** the text is only in the value of a box, hidden or not
- **THEN** the count reads "No matches"

#### Scenario: Key in Chrome [e2e]
- **WHEN** the graph of `order-form` is open and the user presses Ctrl+F on both fixtures
- **THEN** "Find in graph" has the focus and the search of the tab is unchanged

### Requirement: Steps of Find in graph
Enter and Shift+Enter SHALL select the next and the previous match in the order of the boxes, wrapping, and bring it into view at the same zoom; the count SHALL read "1 of 2" and the focus SHALL stay in the field. A step SHALL NOT open the details; open details SHALL follow. A marked box SHALL never be dimmed and its mark SHALL NOT be the accent colour.

#### Scenario: Colour of a mark [unit]
- **WHEN** a box is marked, in the light and the dark theme
- **THEN** its texts have at least 4.5:1 and its dot and the border of a selected box at least 3:1 on the mark

#### Scenario: Mark in forced colours [e2e]
- **WHEN** forced colours are on
- **THEN** a marked box has the system colour `Mark` and another box has not

#### Scenario: Wrap [unit]
- **WHEN** two boxes match and Enter is pressed three times
- **THEN** the count reads "1 of 2", "2 of 2", "1 of 2"

#### Scenario: Dimmed chain [unit]
- **WHEN** a step lights the chain of one match
- **THEN** the other match keeps its mark and is not dimmed

### Requirement: Find in a graph too large to draw
Above 300 boxes, where nothing is drawn, the search SHALL cover all boxes, and Enter SHALL open a chain that holds the match, also one that is cut. Further steps SHALL go on through all matches, from chain to chain, until the user picks a chain; then only that chain is searched.

#### Scenario: Match in 400 boxes [unit]
- **WHEN** the text matches one box of 400 and the user presses Enter
- **THEN** a chain with that box is drawn and the box is selected

#### Scenario: Matches in two chains [unit]
- **WHEN** four boxes match in two chains and the user presses Enter four times
- **THEN** the count goes from "1 of 4" to "4 of 4" and both chains were shown

### Requirement: Find survives a refresh
When values or boxes change, the text, the marks, the current match and the position SHALL stay. When the current match is gone, the count SHALL read "<n> matches".

#### Scenario: Current match removed [unit]
- **WHEN** the second of three matches is removed by a refresh
- **THEN** two boxes are marked and the count reads "2 matches"
