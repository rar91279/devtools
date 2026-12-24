## ADDED Requirements

### Requirement: Timeline toolbar in a narrow pane
When the Timeline toolbar has no room for all its buttons on one line (below 400 px of its own width), Save and Load SHALL stand in a "More actions" menu in their place after Clear instead of in the toolbar. Each SHALL be reachable by keyboard and SHALL exist once in the tab order. No control SHALL overlap another: the toolbar, the layers and the exclude chips SHALL NOT be squeezed below their own height.

#### Scenario: At 280 px [e2e]
- **WHEN** the Timeline is 280 px wide and has rows
- **THEN** Record, Reload and Clear show, "More actions" holds Save and Load, and no two controls overlap
- **AND** the reload button keeps the name "Reload and record"

#### Scenario: Loaded file [unit]
- **WHEN** a saved Timeline is loaded
- **THEN** Load stays a button and there is no menu

#### Scenario: Wide [e2e]
- **WHEN** the Timeline is 1,000 px wide
- **THEN** Save and Load are buttons and no "More actions" button is in the toolbar

### Requirement: Duration leaves before the name is cut
Where, with the default column widths, the Name column would fall below 12 characters, the Timeline SHALL hide the Duration column first. The width that counts SHALL be the list's own, not the tab's. Where the user has hidden the Component column, its room SHALL count for Name, so that Duration stays at every width at which Component would otherwise show.

#### Scenario: Widths [e2e]
- **WHEN** the Timeline is 280, 360, 480 and 600 px wide
- **THEN** Duration shows at 360 and 600 px only, and Name has room for 12 characters at each width

#### Scenario: Component is hidden [e2e]
- **WHEN** the Timeline is 480 px wide and the user hides Component in the Columns menu
- **THEN** Duration shows, Name keeps room for 12 characters, and the menu entry Duration hides and shows the column

## MODIFIED Requirements

### Requirement: Narrow layout
At a tab width below 720px, the list and detail SHALL stack vertically. At every width the Record toggle SHALL show "Record" or "Stop" and Clear SHALL show "Clear"; what does not fit follows "Timeline toolbar in a narrow pane". Below 425px of list width, the component column SHALL be hidden (it stays in the detail and the option name), and the time column SHALL show `ss.mmm` with the full time in `title`. There SHALL be no horizontal scroll.

#### Scenario: Stacked
- **WHEN** the panel viewport is resized to 600px wide
- **THEN** the detail region is below the list, and `scrollWidth <= clientWidth` on the tab

#### Scenario: Words when narrow [e2e]
- **WHEN** the panel viewport is resized to 400px wide
- **THEN** the toolbar shows the visible words "Record" and "Clear" and `scrollWidth <= clientWidth` on the tab

#### Scenario: Very narrow
- **WHEN** the panel viewport is resized to 380px wide
- **THEN** the component column is not visible, a row's time reads `03.120` with title `12:01:03.120`, the option name still ends with `counter`, and `scrollWidth <= clientWidth` on the tab
