## MODIFIED Requirements

### Requirement: Narrow layout
At a tab width below 720px, the list and detail SHALL stack vertically. At every width the Record toggle SHALL show "Record" or "Stop" and Clear SHALL show "Clear"; below 480px the toolbar SHALL wrap onto more lines instead of hiding words. Below 400px, the component column SHALL be hidden (it stays in the detail and the option name), and the time column SHALL show `ss.mmm` with the full time in `title`. There SHALL be no horizontal scroll.

#### Scenario: Stacked
- **WHEN** the panel viewport is resized to 600px wide
- **THEN** the detail region is below the list, and `scrollWidth <= clientWidth` on the tab

#### Scenario: Words when narrow [e2e]
- **WHEN** the panel viewport is resized to 400px wide
- **THEN** the toolbar shows the visible words "Record" and "Clear" and `scrollWidth <= clientWidth` on the tab

#### Scenario: Very narrow
- **WHEN** the panel viewport is resized to 380px wide
- **THEN** the component column is not visible, a row's time reads `03.120` with title `12:01:03.120`, the option name still ends with `counter`, and `scrollWidth <= clientWidth` on the tab

## ADDED Requirements

### Requirement: Event section words
The Event section of the detail SHALL start with a "Type" row holding the row's type word (as in "Row type words") and, for Message rows, a "Subscribers" row with the subscriber count, "0" included. It SHALL not show the layer id or a `listeners` field.

#### Scenario: Message row [unit]
- **WHEN** a Message row with 2 subscribers is selected
- **THEN** the Event section shows "Type" "Message" and "Subscribers" "2", and no row named `layer` or `listeners`

### Requirement: Show new rows button words
While new rows arrived below the visible part of the list, the button SHALL read "Show <n> new" with `aria-label` "Show <n> new events".

#### Scenario: Three new rows [unit]
- **WHEN** three rows arrive while the list is scrolled up
- **THEN** the button reads "Show 3 new"
