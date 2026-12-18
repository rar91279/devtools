## ADDED Requirements

### Requirement: Event facts without repeats
The Event facts SHALL leave out every fact whose value the row already shows (type tag, title, time, component) and every `detail` value equal to the title. Labels of the extension's own keys SHALL be sentence case; app keys and values stay as they are, Subscribers 0 included.

#### Scenario: Message row without repeats [unit]
- **WHEN** an event-bus row titled `counter:changed` with `detail` `{ channel: 'counter:changed', subscribers: 0 }` is selected
- **THEN** the Event facts have "Subscribers" 0 and no Channel, Type, name or time row

### Requirement: Framework frames folded
In the shared stack trace a run of two or more consecutive frames whose URL is a framework file (`FRAMEWORK_URL` in `src/shared/stack.ts`, the rule the Memory tab uses to mark framework frames: Aurelia packages, `node_modules`, `jspm_packages`) SHALL fold into one collapsed row "<n> framework frames", a button with `aria-expanded` that lists them when expanded. A single framework frame SHALL stay a plain frame.

#### Scenario: Framework frames folded [unit]
- **WHEN** a stack has an app frame, then 7 frames from `/node_modules/.vite/deps/aurelia.js`, then an app frame
- **THEN** it shows the app frame, a collapsed "7 framework frames" button and the app frame, and expanding it lists the 7 frames

### Requirement: Folded navigation keeps its causes
A cause that names the end row of a folded navigation SHALL resolve to the folded row, so "Caused by" links still select it.

#### Scenario: Cause names the end row [unit]
- **WHEN** a navigation folded from start row `r1` and end row `r2`, and an update row whose cause names `r2`, are in the list
- **THEN** the update row's "Caused by" link selects the folded row `r1`

### Requirement: One row per navigation
The Timeline tab SHALL fold a navigation's start row into its end, cancel or error row with the same `detail.id`, for pushed, pulled and loaded rows. The start row SHALL keep its id, time and place and take the end row's title, `detail`, payload and duration; the end row SHALL not be added. Until its end arrives the start row SHALL read "Navigating to <path>…". An end row without its start SHALL be added as it is. `getTimeline()` keeps both rows.

#### Scenario: Fold [unit]
- **WHEN** a "Navigating to /users/1" row with `detail.id` 3 at 1,000 ms and then a "Navigated to /users/1" row with `detail.id` 3 and duration 8 arrive
- **THEN** the list has one row at 1,000 ms titled "Navigated to /users/1" with 8.0 ms, the Navigation chip reads "Navigation 1"

#### Scenario: Running [unit]
- **WHEN** only the start row has arrived
- **THEN** the row reads "Navigating to /users/1…"

#### Scenario: Start missing [unit]
- **WHEN** a "Navigated to /about" row arrives whose start row is not in the list
- **THEN** it is added as its own row

#### Scenario: Real DevTools [e2e]
- **WHEN** the user records on either fixture and clicks About
- **THEN** the list has one "Navigated to /about" row and no "Navigating to /about" row

## MODIFIED Requirements

### Requirement: Event detail
Selecting a row SHALL show the detail region "Event detail" with one action row (Show subscribers, Show in Router, Show in Profiler and "Select in Components" when they apply, then "More actions" with the Exclude actions), an Event facts list of the row's `detail` fields (see "Event facts without repeats") and a Payload section only when there is a payload. There SHALL be no Component section. The selection SHALL be kept by row id across new rows and filter changes.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show "Target" `button.increment` without quotes and no Type, name or time row, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "<counter> is detached"

### Requirement: Error row detail
Selecting an error row SHALL show, in the Event section, the message, source and code as properties, an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for the row's `site` that calls `openSourceSite(site)`, a docs link opening in a new tab only when the row's `detail.docs` is set, first in the action row and reading "<code> docs" ("AUR0507 docs") when the row has a code, else "Docs", and the stack as a list of frame links (see "Stack frames are links").

#### Scenario: Error row detail
- **GIVEN** an error row with a stack and a site in `broken-widget.ts` line 5
- **WHEN** it is selected and "Open broken-widget.ts:5 in Sources" is activated
- **THEN** `openSourceSite` is called with that site, and no Docs link is shown

#### Scenario: Docs link first [unit]
- **WHEN** an error row with code `AUR0507` and an Aurelia docs URL is selected
- **THEN** the first control of the action row is a link "AUR0507 docs"

### Requirement: Stack frames with Sources and Editor
The shared stack trace (Timeline detail, Store "Dispatched from", Messaging "Published from") SHALL render each frame with its function name (or "(anonymous)"). Frames from the extension (`chrome-extension://`, `/build/hook.js`) SHALL be left out. More than 50 frames SHALL end with "… <n> more frames". Framework frames fold as in "Framework frames folded".

#### Scenario: Extension frames hidden [unit]
- **WHEN** the stack contains a `chrome-extension://…/build/hook.js` frame
- **THEN** that frame is not listed

### Requirement: No duplicate rows after navigations
The Timeline SHALL show each hook row at most once per document. It SHALL lower its read position only when the hook's `timeOrigin` changed.

#### Scenario: Three router navigations [unit]
- **GIVEN** a recording with the rows of seq 1 to 3
- **WHEN** a snapshot with the same `timeOrigin` and rows 1 to 7 arrives after a same-document navigation
- **THEN** the list has 7 rows and the Navigation chip reads "Navigation 7"

#### Scenario: Real DevTools [e2e]
- **WHEN** the user records on `/old-users`, then clicks About, User 1 and Home
- **THEN** the list has one "page load /old-users → /users/1" row and three "Navigated to" rows and no "Navigating to" row

### Requirement: Navigation row words
Navigation rows SHALL read "Navigating to <path>…" while the navigation runs (see "One row per navigation"), then "Navigated to <path>", "Navigated to <path> (redirected from <from>)", "Navigation to <path> cancelled" or "Navigation to <path> failed: <error>". The Component column of a "Navigated to" row SHALL show the routed component as a link that selects it in Components.

#### Scenario: User page [e2e]
- **WHEN** the user clicks "User 1" while recording
- **THEN** a row reads "Navigated to /users/1" and its Component column shows `user-detail`

### Requirement: Aurelia 1 navigation rows read like Aurelia 2
On Aurelia 1 the Timeline SHALL show router navigations with the words of "Navigation row words" and the routed component in the Component column, and SHALL show no `pushState` row for a router link and no `popstate` row for Back.

#### Scenario: Two links [e2e]
- **WHEN** the user records on the v1 fixture and clicks About, then User 1
- **THEN** the list has exactly two "Navigated to" rows, no "Navigating to" row, no `pushState` row, and "Navigated to /users/1" shows `user-detail` in the Component column; its `<user-detail>` link selects `user-detail` in Components

#### Scenario: Back [e2e]
- **WHEN** the user then goes back
- **THEN** a second "Navigated to /about" row is added and no `popstate` row

### Requirement: Show in Profiler
A selected Timeline row whose time lies inside an activity of the profile shown in the Profiler SHALL offer a text button "Show in Profiler" (`aria-label` "Show <title> in Profiler") that switches to the Profiler, selects that activity and the deepest row whose span contains the time (the navigation row for a navigation row). Other rows SHALL not render the button.

#### Scenario: Inside a profile [unit]
- **GIVEN** the Profiler shows an activity from 1,000 to 1,412 ms with a navigation row
- **WHEN** the Timeline's folded "Navigated to /users/1" row at 1,000 ms is selected
- **THEN** "Show in Profiler" is shown and selects that activity and its navigation row

#### Scenario: Outside [unit]
- **WHEN** a row at 5,000 ms, outside every activity, is selected
- **THEN** there is no "Show in Profiler" button
