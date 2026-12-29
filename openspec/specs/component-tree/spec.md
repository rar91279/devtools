# component-tree Specification

## Purpose

Discovers the Aurelia component hierarchy in the inspected page, including containerless elements, template controllers and shadow DOM, gives each component a stable id, and reports when components are added or removed.

## Requirements

### Requirement: Tree is built from controllers
The hook SHALL return a `ComponentTreeSnapshot` from `getComponentTreeV2()` whose nodes come from each app root controller's `children`, the views of template controllers, and `$au` refs found on elements, comment nodes and inside shadow roots under the app host. Each node's parent SHALL be its nearest ancestor component controller.

#### Scenario: Fixture containerless element has the right parent
- **WHEN** the hook is injected into the fixture page and `getComponentTreeV2()` is called
- **THEN** the snapshot contains a node for the containerless CE with `containerless: true` whose parent node is the root `app` node

#### Scenario: Template controllers appear as nodes
- **WHEN** `getComponentTreeV2()` is called on the fixture with the `if` condition true
- **THEN** the snapshot contains an `if` node of kind `template-controller` under `app` with the `if`-guarded CE as its child, and a `repeat` node under `app` whose children are one `user-card` node per user

#### Scenario: Shadow-DOM children are found
- **WHEN** `getComponentTreeV2()` is called on the fixture
- **THEN** the shadow-DOM CE node is a child of `app`, and the CE rendered inside its shadow root is its child with `inShadowRoot: true`

#### Scenario: Comment-located controller in a unit fake
- **WHEN** `buildTree` runs in happy-dom on a fake root controller whose only child is reachable solely through a comment node's `$au` ref
- **THEN** that child appears once, under the root, and no node appears twice

### Requirement: Node fields describe the component
Each `ComponentNode` SHALL carry `componentId`, `name` (definition name), `kind` (`custom-element`, `custom-attribute`, `template-controller` or `synthetic`), `containerless`, `inShadowRoot`, `appIndex` and `children`, and SHALL be JSON-serialisable.

#### Scenario: Snapshot is plain JSON
- **WHEN** a snapshot of the fixture is passed through `JSON.parse(JSON.stringify(snapshot))`
- **THEN** the result deep-equals the original snapshot and has `version: 2`

#### Scenario: Custom attribute kind
- **WHEN** a fake controller with `vmKind: 'customAttribute'` and a non-template-controller definition is in the tree
- **THEN** its node has `kind: 'custom-attribute'`

### Requirement: Component ids are stable registry ids
Node ids SHALL be `aui-N` values from the hook's WeakRef instance registry. The same controller SHALL keep the same id across snapshots, and inserting or removing a sibling SHALL NOT change any other node's id.

#### Scenario: Id survives sibling insertion
- **WHEN** a snapshot is taken, the fixture "Add User" button is clicked, and a second snapshot is taken
- **THEN** every `componentId` from the first snapshot is present in the second with the same name and parent, and exactly one new `user-card` id appears

#### Scenario: Id survives repeated snapshots
- **WHEN** `getComponentTreeV2()` is called twice without page changes
- **THEN** both snapshots have identical ids in identical order

### Requirement: Detached components are reported as gone
A component whose controller is no longer active (or has been garbage collected) SHALL NOT appear in a snapshot, and id lookups for it SHALL return nothing, including for containerless components whose host is not an element.

#### Scenario: Toggled-off if child disappears
- **WHEN** the fixture's panel toggle button is clicked so the `if` becomes false, and a new snapshot is taken
- **THEN** the `if` node has no children and the previous child's id is absent from the snapshot

#### Scenario: Re-attach of the same controller
- **WHEN** a fake controller is deactivated and later activated again
- **THEN** it reappears in the snapshot with its original id

#### Scenario: Cached inactive if view is skipped
- **WHEN** `buildTree` runs on a fake `if` template controller whose view model has an active `view` and a cached `ifView`/`elseView` whose controller has `isActive: false`
- **THEN** only the active view's CE appears under the `if` node, and the cached view adds no child

### Requirement: Controller walk is shared
`tree.ts` SHALL export `walkControllers(roots)` that yields every active controller reachable from the roots (children and template-controller views, skipping controllers with `isActive === false`) once, with its logical parent. `buildTree` SHALL use this traversal, so other hook modules get the same controller set as the tree.

#### Scenario: Walk matches the tree
- **WHEN** `walkControllers` and `buildTree` run on the same fake roots without DOM-only controllers
- **THEN** the walked controllers' ids equal the snapshot's non-synthetic node ids in the same order, and no inactive controller is yielded

### Requirement: Tree changes are pushed
While streaming is on, the hook SHALL emit a `tree-changed` `HookEvent` with payload `{ added: string[], removed: string[] }` within 300 ms after components are added to or removed from any app, including inside shadow roots. It SHALL NOT emit when nothing was added or removed, and SHALL emit nothing while streaming is off.

#### Scenario: Toggling if emits tree-changed
- **WHEN** streaming is on and the fixture's `if` toggle button is clicked
- **THEN** a `tree-changed` event arrives within 300 ms whose `removed` contains the guarded CE's id, and clicking again yields an event whose `added` contains an id for the guarded CE

#### Scenario: Text-only change does not emit
- **WHEN** streaming is on and the fixture `.increment-btn` is clicked
- **THEN** no `tree-changed` event is emitted within 300 ms

#### Scenario: Streaming off
- **WHEN** streaming is off and the `if` toggle button is clicked
- **THEN** no `tree-changed` event is posted to the window

#### Scenario: Shadow root added after the first snapshot
- **WHEN** streaming is on, a shadow-DOM CE is added after the observers were attached, and later a CE is added inside its shadow root (unit fake with fake timers)
- **THEN** the second addition also emits a `tree-changed` event whose `added` contains the inner CE's id

### Requirement: Snapshot errors are returned, not thrown
`getComponentTreeV2()` SHALL return `{ error: string }` instead of throwing when the page state cannot be read, and SHALL finish within 200 ms for a synthetic tree of 1,000 controllers in unit tests.

#### Scenario: Throwing controller getter
- **WHEN** a fake controller's `children` getter throws
- **THEN** `getComponentTreeV2()` returns an object with an `error` string

#### Scenario: Performance smoke
- **WHEN** `buildTree` runs on a synthetic tree of 1,000 fake controllers
- **THEN** it completes in under 200 ms and the JSON payload is under 1 MB

### Requirement: Aurelia v1 tree walks the view controllers
For Aurelia v1 apps, `getComponentTreeV2()` SHALL return a `version: 1` snapshot built by walking aurelia-templating controllers from each `aurelia.root`: each controller's own view and the views in its element container's ViewSlot. Template controllers SHALL be rows ("Aurelia 1 template controller rows"). A custom element on a comment anchor SHALL be `containerless`. Ids SHALL be `getInstanceId(controller)`. With no v1 root the DOM-scan adapter SHALL be used.

#### Scenario: v1 controller walk
- **WHEN** `buildV1Tree` gets a fake root whose view holds a containerless element, a `repeat` with a `user-card` view, a custom attribute and a `router-view` whose slot holds a routed page view
- **THEN** the snapshot lists `plain-note` (containerless), `repeat` with `user-card` under it, the attribute and `router-view` under the root, and the routed page under `router-view`

#### Scenario: v1 fixture containerless row
- **WHEN** the Aurelia 1 fixture is open in real DevTools
- **THEN** the Components tree lists `plain-note` with the `containerless` badge, hovering its row outlines its rendered content, and selecting it fills the inspector

#### Scenario: v1 fallback to the DOM scan
- **WHEN** no app root is a v1 controller
- **THEN** `getComponentTreeV2()` adapts the DOM-scan tree

#### Scenario: v1 adapter
- **WHEN** the existing v1 tree fake (as used by current unit tests) is passed through the adapter
- **THEN** the result has `version: 1`, one node per v1 component with an `aui-N` id, and the same parent/child structure as `getComponentTree()`

### Requirement: Aurelia 1 router layouts
The page that an Aurelia 1 route with a layout shows SHALL be a child of the layout component, with everything below it, and SHALL be listed once. A page that a cached layout still holds from before SHALL NOT be listed. Memory, Resources and the leak check SHALL walk it too. A page whose first node the layout moved SHALL stay inspectable and editable while it is attached.

#### Scenario: Layout walk [unit]
- **WHEN** `buildV1Tree` gets a `router-view` whose slot holds a layout with the view of `home-page` among its children
- **THEN** the snapshot has `router-view` › `shell-layout` › `home-page` with the components of the page

#### Scenario: Layout route [e2e]
- **WHEN** the Aurelia 1 fixture opens `/framed?layout`
- **THEN** the tree lists `framed-page` under `shell-layout`, and the counts of Memory equal those of the tree

#### Scenario: Cached layout [unit]
- **WHEN** a layout with `view-cache` holds the unbound page `home-page` and the bound page `user-page`
- **THEN** the tree has only `user-page` below the layout, and an element of the page belongs to `user-page`

#### Scenario: Cached layout in the fixture [e2e]
- **WHEN** the Aurelia 1 fixture goes from one route with the cached layout to another and back
- **THEN** the tree has one page each time

### Requirement: Aurelia 1 names of composed classes
An Aurelia 1 component whose element name is `dynamic-element` SHALL be named after its class in kebab case, in every place that names components. A class name of one or two letters SHALL keep `dynamic-element`.

#### Scenario: Composed class [unit]
- **WHEN** the classes `EditOrder` and `Ab` are composed without a name of their own
- **THEN** they are named `edit-order` and `dynamic-element`

### Requirement: Aurelia 1 template controller rows
In the Aurelia 1 snapshot a controller whose behavior lifts content (`if`, `else`, `with`, `repeat`, `replaceable`) SHALL be a row of kind `template-controller` named after its attribute, and the components of its views SHALL be its children.

#### Scenario: repeat and if [unit]
- **WHEN** `buildV1Tree` gets a fake root with a `repeat` holding two `user-card` views and an `if` holding a `toggled-panel` view
- **THEN** the snapshot has a `repeat` row of kind `template-controller` with two `user-card` children and an `if` row with `toggled-panel`

### Requirement: Aurelia 1 shadow root mark
In the Aurelia 1 snapshot a component whose host element or anchor is inside a shadow root SHALL have `inShadowRoot: true`.

#### Scenario: Child of a shadow DOM component [unit]
- **WHEN** `buildV1Tree` gets a fake `shadow-child` whose container element sits in the shadow root of `shadow-card`
- **THEN** `shadow-child` has `inShadowRoot: true` and `shadow-card` has `inShadowRoot: false`

### Requirement: Track pending activations
While a DevTools surface streams, the hook SHALL record each Aurelia 2 custom element activation that returns a promise until it settles. Every 500 ms while any is recorded it SHALL emit `activations-pending` with the ids that have waited at least 500 ms and were not reported before, and SHALL emit `activation-settled` with the wait time when a reported activation settles. With streaming off it SHALL record nothing.

#### Scenario: Slow activation reported [unit]
- **WHEN** a component's `binding()` returns a promise that settles after 1.2 s
- **THEN** one `activations-pending` names it after 500 ms and one `activation-settled` follows with `after` ≈ 1200

#### Scenario: Fast activation not reported [unit]
- **WHEN** an activation promise settles after 100 ms
- **THEN** no event is emitted

### Requirement: Pending state and promise branch in the tree snapshot
`ComponentNode` SHALL carry `pendingSince` for a tracked activation pending at least 500 ms, `pending: true` for a controller in the activating state that is not tracked, and, for a `promise` template controller, `branch` set to "pending", "resolved" or "rejected" by the branch that is rendered.

#### Scenario: Promise branch [unit]
- **WHEN** a `promise` controller's `fulfilled` branch view is rendered
- **THEN** its node has `branch: 'resolved'`

### Requirement: Tree stays exact under churn
After many quick structural changes, the pushed tree SHALL match a freshly read tree.

#### Scenario: Toggle stress 50 times [e2e]
- **WHEN** the Aurelia 2 fixture is loaded with `?stress` and the user presses "Toggle stress" 50 times
- **THEN** once the row count is stable, the Components count equals the count after "Refresh" and no console error was logged

### Requirement: One walk per tree change
While streaming, a debounced mutation burst SHALL walk the app's controllers once: the tree observer SHALL collect ids, shadow roots and promise branches without building tree nodes, and the Timeline and Track updates patches SHALL look only at the controllers the burst added. A full walk SHALL stay on activation, on `au-started` and when a layer, Track updates or the profiler is turned on. The ids SHALL equal those of the full tree snapshot.

#### Scenario: One walk [unit]
- **GIVEN** a 200-controller tree with the Events layer and Track updates on
- **WHEN** one mutation burst adds a controller
- **THEN** the controllers are walked once and the patches visit only the added controller's bindings

#### Scenario: Same ids as the snapshot [unit]
- **WHEN** the ids-only walk and the full tree collection run on the same nested, shadow-root, promise-branch or late-composed tree
- **THEN** both give the same ids and branches

### Requirement: Cached components in the snapshot
With the cached option, the tree snapshot SHALL also yield the controllers in a template controller's deactivated, cached view, marked `inactive: true`, once, under that template controller. Cached views: an Aurelia 1 `if` with `cache` on and `showing` false; Aurelia 2 `if`/`else` (not with `cache` false), `switch` case and `promise` branch views that are not active. No other template controller, such as `repeat`, is read.

#### Scenario: Aurelia 1 cached if [unit]
- **WHEN** a v1 `if` with `cache` on has `showing` false and keeps its view, and the snapshot is asked with the cached option
- **THEN** the view's controllers are yielded with `inactive: true` under the `if`

#### Scenario: Aurelia 1 without cache [unit]
- **WHEN** the v1 `if` has `cache` false
- **THEN** nothing under it is yielded

#### Scenario: Aurelia 2 without cache [unit]
- **WHEN** a v2 `If` has `cache` false and still holds a deactivated `ifView`
- **THEN** nothing under it is yielded

#### Scenario: Aurelia 2 else showing [unit]
- **WHEN** a v2 `If` shows its `elseView` and keeps its `ifView`
- **THEN** the `ifView` controllers are yielded once with `inactive: true` and the `elseView` controllers as active

### Requirement: Cached components stay inspectable
While the last tree read listed a component as cached, the hook SHALL resolve its id for the inspector, although the controller is not active.

#### Scenario: Selecting a cached row [e2e]
- **WHEN** the setting is on and the user selects the cached `toggled-panel` row on either fixture
- **THEN** the inspector lists its properties

### Requirement: Cached controllers stay out of other walks
Without the cached option the snapshot SHALL be unchanged, and the ids walk, tree-changed, Check for leaks and Memory SHALL never include cached controllers.

#### Scenario: Option off [unit]
- **WHEN** the snapshot is asked without the cached option
- **THEN** it equals the snapshot of the starting commit for the same controllers

#### Scenario: Ids walk unchanged [unit]
- **WHEN** `collectIds` runs over an app with a cached view
- **THEN** no cached controller's id is in the result

### Requirement: Host tag of a component used under another name
The tree snapshot SHALL carry a custom element's host tag in `tag` when the template wrote it under another name than the registered one (Aurelia 1 `<require as>`, Aurelia 2 `<import as>` or `aliases`), and SHALL leave `tag` unset when the tag equals the registered name, the component is containerless, it is a root, its host is not its own (Aurelia 1 routed or composed content) or the host tag has no hyphen (`as-element`). The inspector's component info SHALL carry the same `tag`.

#### Scenario: Aurelia 1 require as [unit]
- **WHEN** a v1 controller's host is `<person-card>`, owned by it (`au.controller`), and its `behavior.elementName` is `user-card`
- **THEN** its node has `name` "user-card" and `tag` "person-card"

#### Scenario: Same name or containerless [unit]
- **WHEN** the host tag equals the registered name, the controller is containerless, the host is an `as-element` `<div>` or the host belongs to another controller
- **THEN** its node has no `tag`

#### Scenario: Aurelia 2 alias [unit]
- **WHEN** an Aurelia 2 element `user-card` with the alias `person-card` is rendered as `<person-card>`
- **THEN** its node and its inspector info have `tag` "person-card", while a root, a `<user-card>` and `au-compose` content have none

### Requirement: Large tree read is measured
The HOOK_MEASURE run SHALL report, on both fixtures at `?many=5000`, the median tree read time, the serialised tree size and the time until the Components tab shows its first rows. The tree read SHALL be called slow when the median is over 100 ms, the size over 2 MB or the first rows take over 1,000 ms.

#### Scenario: Bench [unit]
- **WHEN** `TREE_BENCH=1` and the bench mounts 5,000 components
- **THEN** it prints the median read time and serialised length; without `TREE_BENCH` it is skipped

#### Scenario: Chrome measure [e2e]
- **WHEN** HOOK_MEASURE runs on both fixtures at `?many=5000`
- **THEN** it logs the tree read median, the serialised size and the first-rows time

### Requirement: Condition of an Aurelia 1 if in the snapshot
On Aurelia 1 the node of an `if` with a bound `condition` SHALL have `condition` in the same form as on Aurelia 2, read from the bindings on its own controller (user, 2026-12-25).

#### Scenario: Aurelia 1 [unit]
- **WHEN** `<p if.bind="!open">` is rendered on Aurelia 1
- **THEN** its node has the condition "!open"

### Requirement: Condition of if and switch in the snapshot
On Aurelia 2 the node of an `if` or `switch` with a bound value SHALL have `condition`, the expression as text with at most 200 characters, read from the controller the binding was created in, or, for a hidden `if` that no longer knows it, from the parent in the snapshot and its views. Parentheses around the whole expression SHALL be left out. A plain custom attribute with a bound value SHALL have no `condition`. Reading it SHALL NOT make the tree read noticeably slower.

#### Scenario: If inside a repeat [unit]
- **WHEN** `<user-card repeat.for="user of users" if.bind="user.active">` is rendered
- **THEN** every `if` node has the condition "user.active"

#### Scenario: If in a slot or a composed template [unit]
- **WHEN** an `if` lies in projected content, in the fallback content of an `au-slot` or in a template `au-compose` renders
- **THEN** its node has its condition

#### Scenario: If in a hidden, cached view [unit]
- **WHEN** the tree is read with cached components and an `if` lies in the hidden view of another `if`
- **THEN** its node has its condition

#### Scenario: No binding [unit]
- **WHEN** an `if` has a literal value or its binding is not found
- **THEN** the node has no `condition`

#### Scenario: Large tree [unit]
- **WHEN** `TREE_BENCH=1` reads 5,000 components with one `if` each, or 5,000 `if` side by side in one view
- **THEN** the median is at most 10 % above the one before the change, because the bindings of a controller are read once per tree read

### Requirement: Item text of a repeated component
The hook SHALL answer, by component id, the item text of each custom element directly in the view of a `repeat`: on Aurelia 2 the value of the repeat's key when it is a text or a number, else, and on Aurelia 1 always, its first text on the page, on one line. A text of one or two characters without a digit, such as initials, SHALL count only when there is no other. It SHALL hold at most 20 characters.

#### Scenario: Text [unit]
- **WHEN** `user-card` in a `repeat` without a key renders "J" and then "John Doe"
- **THEN** its item text is "John Doe"

#### Scenario: Key [unit]
- **WHEN** the `repeat` on Aurelia 2 has `key: id` and the item's id is 7
- **THEN** the item text is "7"

#### Scenario: Not repeated [unit]
- **WHEN** a component stands outside a `repeat`, or behind an `if` inside it
- **THEN** it has no item text

### Requirement: Item texts that tell nothing apart
When two or more items of one `repeat` have an item text and all of these texts are the same, the hook SHALL give none of them. The texts are compared as shown, after the cut to 20 characters. A single item SHALL keep its text, and an item whose text Hide values leaves out does not count. The panel and the agent tools SHALL both follow it. Aurelia 1 and Aurelia 2.

#### Scenario: Label first [unit]
- **WHEN** three `order-card` of a repeat start with "Type:"
- **THEN** none of them has an item text

#### Scenario: One differs [unit]
- **WHEN** two cards read "Open" and one reads "Paid"
- **THEN** all three keep their text

#### Scenario: One item [unit]
- **WHEN** the repeat has one item, also with two components in it
- **THEN** it keeps its text

#### Scenario: Two repeats [unit]
- **WHEN** one repeat has only "Type:" and another has names
- **THEN** only the texts of the first are left out

### Requirement: Item texts are a read of their own
The tree snapshot SHALL carry no item text, so that a long list delays no row. The read SHALL run no getter that Aurelia does not already run, and one component that cannot be read SHALL leave the others their texts.

#### Scenario: Getter of the app [unit]
- **WHEN** a repeated item has a getter that no binding reads
- **THEN** reading the texts does not run it

### Requirement: Hide values and item texts
A component SHALL have no item text when the name of the repeat's key is a hidden key, or when its text, the key's value included, holds the value of a property with a hidden name, or a part of that value with at least four characters. A hidden name whose value only a getter knows, or whose value is an object, SHALL also leave the text out. New keys SHALL make the panel read the tree again.

#### Scenario: Hidden property [unit]
- **WHEN** the component's text is the value of its property `token` and Hide values holds `token`
- **THEN** it has no item text

#### Scenario: Hidden value of the item [unit]
- **WHEN** `name-card` shows `user.token` through its bindable `name`
- **THEN** it has no item text

#### Scenario: Hidden value deep in the item [unit]
- **WHEN** the component shows `entry.auth.password`
- **THEN** it has no item text

#### Scenario: Hidden value of a component inside [unit]
- **WHEN** `wrap-row` shows its text through a `token-row` in its template, whose property `token` holds it
- **THEN** it has no item text

#### Scenario: Part of a hidden value [unit]
- **WHEN** the component shows the first ten characters of its property `token`
- **THEN** it has no item text

#### Scenario: Key with a hidden value [unit]
- **WHEN** the `repeat` has `key: id`, and the item's `id` and `token` are both "abc-1"
- **THEN** the component has no item text

### Requirement: Where hidden values are looked for
For item texts, hidden values SHALL be looked for in the repeated item, the repeat's local, every component whose template can be read around the repeat, the component and every component rendered inside it, and in the objects, lists and Maps in them, five levels deep. An instance of a class in a component's property SHALL NOT be entered, because it is often a service. An object with more than 100 hidden values below it SHALL leave the text out.

#### Scenario: Service in a property [unit]
- **WHEN** a component's property holds an instance of a class with a property `session`, and Hide values holds `session`
- **THEN** the component keeps its item text

#### Scenario: Passed under another name [unit]
- **WHEN** a parent with the property `password` passes it to a repeated component as `label.bind="password"`, and the component shows it
- **THEN** the component has no item text, for the panel and for an agent

### Requirement: Component of an open dialog
The tree snapshot SHALL list the component of each open dialog of `@aurelia/dialog` and `aurelia-dialog`, with everything below it, as a child of the root of the app that owns the dialog service, marked `dialog: true`. An app without a dialog service SHALL get the same snapshot as before.

#### Scenario: Dialog open [unit]
- **WHEN** the dialog service of an Aurelia 2 app holds one open dialog with `fixture-dialog`
- **THEN** the snapshot has `fixture-dialog` under the app root with `dialog: true`, and closing the dialog removes it

#### Scenario: Aurelia 1 [unit]
- **WHEN** the dialog service of an Aurelia 1 app holds one open dialog
- **THEN** its component is listed in the same way

#### Scenario: Picker [e2e]
- **WHEN** the user picks the text inside the open fixture dialog, on either fixture
- **THEN** the component in the dialog, or the one inside it that owns the text, is selected in the tree

### Requirement: Aurelia 1 dialogs in the other tabs
On Aurelia 1 Memory, Resources, Validation and the leak check SHALL include the components of open dialogs. A component that a cached `if` in a dialog keeps SHALL count as kept for reuse.

#### Scenario: Counts with a dialog [e2e]
- **WHEN** the Aurelia 1 fixture has an open dialog with a `user-card` and a `plain-note`
- **THEN** the counts of Memory equal those of the tree, Resources counts them as rendered and Validation lists the controller of the dialog

### Requirement: Tree change of a dialog
Opening and closing a dialog SHALL push a tree change like any other component. A dialog that the app puts into an element outside its own host and not into the body SHALL be listed with the next tree read.

#### Scenario: Listed after its transition [unit]
- **WHEN** the dialog service lists a dialog 300 ms after its host came into the body
- **THEN** a tree change with its component follows

### Requirement: Hidden services around a repeat
When hidden values for item texts are looked for in a component around the repeat, an instance of a class under a hidden name SHALL NOT leave the texts out by itself, because it is often a service. The hidden values in it, also those in an object under a hidden name in it, SHALL be compared like any other.

#### Scenario: Service with a hidden name around the repeat [unit]
- **WHEN** the component whose template has the repeat holds an instance of a class in `sessionService`, and Hide values holds `session`
- **THEN** the repeated components keep their item texts

#### Scenario: Hidden value in such an instance [unit]
- **WHEN** that component passes `session.token` to a repeated component as `label.bind="session.token"`, `session` is an instance of a class, and Hide values holds `session` and `token`
- **THEN** the component that shows the token has no item text, and one that shows `session.user` keeps its text

### Requirement: Default content of an Aurelia 1 slot
The components in the default content that an Aurelia 1 `<slot>` shows SHALL be children of the component whose template has the slot, once each, with their bindings and owner. When the slot is filled, or Aurelia does not show them because the slot hands its content on to a slot of another component, they SHALL NOT be listed. Memory, Resources and the leak check SHALL walk them too.

#### Scenario: Default content [unit]
- **WHEN** `info-panel` shows its slot with the default `<help-text>`
- **THEN** the tree has `info-panel` › `help-text`

#### Scenario: Filled slot [unit]
- **WHEN** the slot is filled by the parent
- **THEN** no default component is listed and the filled one is listed once

#### Scenario: Slot that hands its content on [unit]
- **WHEN** a component passes its `<slot>` as content into another component
- **THEN** the default content of that slot, which Aurelia makes but never shows, is not listed

#### Scenario: Cached default content [unit]
- **WHEN** a hidden `if` with cache holds a slot with default content
- **THEN** its components are listed as inactive like the others, and the leak check counts them as kept

#### Scenario: Bindings of a component around it [unit]
- **WHEN** a component stands in the default content
- **THEN** "Its bindings" of an element around the slot and the owner of the bindings of `info-panel` are the same as before, and the bindings into `help-text` belong to `info-panel`

#### Scenario: In the fixture [e2e]
- **WHEN** the Aurelia 1 fixture shows a slot with default content
- **THEN** the tree lists its component and the counts of Memory equal those of the tree
