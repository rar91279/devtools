## ADDED Requirements

### Requirement: Store actions as rows
While the Timeline records, each action of a store SHALL be a row of the type "Store", titled as in the Store log, at its time, with its cause when that has a row. The start entries of a store and the entries of the extension SHALL be no rows. Without a recording there SHALL be none. After a reload the first actions SHALL be read from the store log. Values SHALL follow Hide values, also in the filter. Aurelia 1 and Aurelia 2.

#### Scenario: Action of a click [unit]
- **WHEN** a recorded click dispatches `addItem`
- **THEN** a Store row "addItem" stands after the click and names it as cause

#### Scenario: Action of a timer [unit]
- **WHEN** a timer dispatches `tick` while recording
- **THEN** a Store row "tick" without a cause is there

#### Scenario: Not recording [unit]
- **WHEN** an action arrives while the Timeline does not record
- **THEN** no row is added

#### Scenario: After Stop [unit]
- **WHEN** an action that ran before Stop arrives after it, and then one that ran after Stop
- **THEN** only the first one is a row

#### Scenario: Clock of the page lags [unit]
- **WHEN** the clock of the page is a minute behind the one of the panel, and an action runs after Record and another one after Stop
- **THEN** only the first one is a row

#### Scenario: App starts again without a reload [unit]
- **WHEN** the store counts its actions from 1 again and the row of the first `add` is still listed
- **THEN** the new `add` is a row of its own, and "Show in Timeline" selects that one

#### Scenario: First actions of a reloaded page [unit]
- **WHEN** the page reloads while the Timeline records and the store log already holds `@init` and `start`
- **THEN** `start` is one row and `@init` is none

#### Scenario: Hidden value [unit]
- **WHEN** the payload holds `token: "abc"` and the filter is `abc`
- **THEN** the row shows `[hidden]` and is not found

#### Scenario: In Chrome [e2e]
- **WHEN** the user records and clicks a dispatching button, on both fixtures
- **THEN** the click and the Store row are listed

### Requirement: Store rows are rows like others
Store rows SHALL count towards the buffer, be filtered, excluded, saved and loaded like other rows, and SHALL NOT start a search for lost rows. The chip "Store" SHALL stand last, only while the page has a store or such rows, and SHALL NOT change the keys 1 to 6. The layers sent to the hook SHALL NOT hold it.

#### Scenario: Exclude an action [unit]
- **WHEN** the user presses "Exclude this event" on the action `tick`
- **THEN** later `tick` actions are no rows, and the rule stays when the hook reads the rules without it

#### Scenario: Buffer [unit]
- **WHEN** the buffer holds 500 rows and 600 actions arrive
- **THEN** 500 rows are kept

#### Scenario: Chip off [unit]
- **WHEN** the user turns "Store" off and the hook answers with its layers
- **THEN** the rows stay hidden and `configureTimeline` never names a store layer

#### Scenario: Saved file [unit]
- **WHEN** a Timeline with a Store row is saved and loaded
- **THEN** the row and its cause are there

## MODIFIED Requirements

### Requirement: Row type words
Each row SHALL show its type in a "Type" column as DOM event, Message, Navigation, Error, Warning or Store, matching the chip names. A DOM event row whose handler threw SHALL read its name followed by ": handler threw", such as "click → fail(): handler threw".

#### Scenario: Message row [unit]
- **WHEN** an event-bus row is listed
- **THEN** its type reads "Message"

### Requirement: Aurelia 1 Events chip
On Aurelia 1 the Types toolbar SHALL show the same chips as on Aurelia 2, DOM events included, and no version note.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture, which has a store
- **THEN** the Types toolbar has the chips DOM events, Messages, Navigation, Errors, Warnings and Store

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. The Store chip SHALL be kept by the panel and never sent. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Messages chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all shown chips are off (five, and Plugins and Store while they are shown)
- **THEN** the list shows "All types are off." with a "Show all" button that turns all of them back on

### Requirement: Plugins chip
The Types toolbar SHALL show a sixth chip "Plugins" (hint "Rows added by Aurelia plugins", key 6) only when a registered plugin has `timeline` (`getPlugins()` lists `hasTimeline`) or the page lists the built-in i18n or Validation plugin. It SHALL be on by default and persist like the other chips; while it is shown, "All types are off." needs it off too and Show all turns it on. Plugin rows SHALL show the plugin label as their tag.

#### Scenario: No timeline plugin [unit]
- **WHEN** no plugin has `timeline` and the page has neither the built-in i18n nor the Validation plugin
- **THEN** the toolbar has the five chips Events, Messages, Navigation, Errors and Warnings

#### Scenario: Built-in plugins [unit]
- **WHEN** `getPlugins()` lists only `au:i18n` with `hasTimeline` false
- **THEN** the toolbar shows the Plugins chip

#### Scenario: Plugin rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records and presses Add item in the Plugins tab
- **THEN** the Timeline shows the Plugins chip and a row "Item added" tagged "V1 Cart"

#### Scenario: Plugin rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records, presses Add item, then turns the Plugins chip off and presses Add item again
- **THEN** one row "Item added" tagged "Cart" is shown and the second press adds none
