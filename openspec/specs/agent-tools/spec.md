# agent-tools Specification

## Purpose

Aurelia tools for AI agents that read the app, set one component property and, when the user allows it, change the app, through the experimental Chrome DevTools for agents third-party tools API, answered by the installed page hook.

## Requirements

### Requirement: Tool discovery
The installed page hook SHALL listen for the `devtoolstooldiscovery` event on `window` and SHALL answer with `event.respondWith` and a tool group named "Aurelia DevTools" holding the tools of this spec, each with a JSON Schema draft-07 object `inputSchema` whose parameters are scalars or an element input (`x-mcp-type`). The extension SHALL add no content script, manifest entry, web-accessible resource, pre-hook code or permission for it.

#### Scenario: Discovery answer [unit]
- **WHEN** a `devtoolstooldiscovery` event with a `respondWith` function is dispatched on a page with the hook installed
- **THEN** `respondWith` is called once with the "Aurelia DevTools" group, and no tool's `inputSchema` has a property of type `array`

### Requirement: What tools may change
Only `aurelia_set_property` and `aurelia_act` SHALL change app state, `aurelia_set_property` only one listed property. Only `aurelia_timeline` SHALL start or stop a Timeline recording, apart from the one that comes with a reload, only `aurelia_profiler` a Profiler recording, and only `aurelia_memory` a leak check. No tool SHALL navigate, click or pause the page; `aurelia_profiler` `start` with `reload` SHALL be the only one that reloads it. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

#### Scenario: Ten tools [unit]
- **WHEN** the discovery answer is read
- **THEN** it holds at most ten tools

### Requirement: Setting a property and reloading behind the same switch
While the setting "Let AI agents change the app" is off, `aurelia_set_property` SHALL write nothing and `aurelia_profiler` `start` with `reload` SHALL not reload or record. Both SHALL return the `error` of `aurelia_act` that names the setting. Recording without a reload SHALL work without the setting.

#### Scenario: Both off [e2e]
- **WHEN** the setting is off and an agent sets a property and starts the Profiler with `reload`, on both fixtures
- **THEN** both errors name the setting, the value is unchanged and the page is not reloaded

#### Scenario: Recording needs no setting [unit]
- **WHEN** the setting is off and an agent starts the Profiler without `reload`
- **THEN** it records

### Requirement: Actions behind one switch
`aurelia_act` SHALL force and restore a branch, publish a message, dispatch a store action, run a validation and switch the locale, on Aurelia 1 and 2. While the setting "Let AI agents change the app" is off, which is the default, every action but `restore` SHALL do nothing and return an `error` that names the setting. Store actions and messages it causes SHALL say that they came from an agent.

#### Scenario: Off [e2e]
- **WHEN** the setting is off and an agent publishes a message, on both fixtures
- **THEN** the `error` names the setting and no message was published

#### Scenario: On [e2e]
- **WHEN** the user turns the setting on and the agent forces the `if` around `toggled-panel` to "Show" and restores it, on both fixtures
- **THEN** the panel appears and goes again

#### Scenario: Turned off again [unit]
- **WHEN** a branch is forced and the user turns the setting off
- **THEN** `restore` still works and `force` does not

#### Scenario: DevTools closed [unit]
- **WHEN** an agent forced a branch and DevTools closes
- **THEN** the branch is restored and the actions are off

#### Scenario: Wrong choice [unit]
- **WHEN** an agent forces an `if` to "Open"
- **THEN** the `error` names "Show" and "Hide" and nothing changes

### Requirement: What an action answers
An action that ran SHALL return `{ ok: true, next }`, where `next` is the call that shows the effect; `force` and `restore` SHALL add `force` with the choices and the forced one. An unknown choice, channel, Aurelia 1 action name or locale SHALL run nothing and return an `error` with the known names in a list beside it, not inside its text.

#### Scenario: Plugin not used by the app [unit]
- **WHEN** an agent runs `locale` in an app without the i18n plugin
- **THEN** the `error` says that the app does not use it

#### Scenario: Turned off while the script loads [unit]
- **WHEN** the user turns the setting off before the plugins script arrives
- **THEN** the `error` names the setting and nothing runs

#### Scenario: Wrong channel [unit]
- **WHEN** the setting is on and an agent publishes on `counter:chnged`
- **THEN** the `error` stands beside `channels`, which lists `counter:changed`, and nothing was published

#### Scenario: Form and locale [e2e]
- **WHEN** the setting is on and an agent runs `validate` for the form and `locale` with `de`, on both fixtures
- **THEN** the area `forms` lists the error of the empty field and the area `i18n` says `de`

### Requirement: Component tree tool
`aurelia_component_tree` SHALL return the component ids, names, kinds and children for Aurelia 1 and Aurelia 2 apps, at most 2000 nodes with `truncated: true` past that. The component of an open dialog SHALL have `dialog: true`. With a non-empty optional `name` it SHALL instead return `matches`, a flat list of `{ id, name, kind }` for each component whose name contains `name`, case-insensitive, under the same 2000-node cap.

#### Scenario: Tree on both versions [e2e]
- **WHEN** an agent executes `aurelia_component_tree` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result holds the fixture's components with the same ids as the panel tree

#### Scenario: Find by name [unit]
- **WHEN** the tree holds `app`, `counter` and a nested `counter-badge`, and an agent executes `aurelia_component_tree` with `name` `COUNTER`
- **THEN** `matches` lists `counter` and `counter-badge` with their ids and kinds, and there is no `components` tree

#### Scenario: Open dialog [unit]
- **WHEN** the tree holds the component of an open dialog
- **THEN** its node has `dialog: true`, and its children do not

### Requirement: Component state tool
`aurelia_component_state` SHALL take a component id and return its bindables and properties as the inspector previews them, with values under keys matching the user's Hide values pattern (Settings; the default hide-secrets keys until DevTools sends the stored pattern) replaced by `[hidden]`. A property whose live value holds a matching key at any depth SHALL show `[hidden]` as a whole, since object rows are preview text. An empty pattern SHALL mask nothing.

#### Scenario: Masked property [unit]
- **WHEN** the component has a `password` property and an agent executes `aurelia_component_state` for it
- **THEN** the `password` value is `[hidden]` and the other values are shown

#### Scenario: Hidden key inside an object [unit]
- **WHEN** the installed hook's component has `user = { name: 'a', token: 'x' }` and an agent executes `aurelia_component_state` for it
- **THEN** the `user` value is `[hidden]`

#### Scenario: User pattern [unit]
- **WHEN** the hook received the pattern `email` through `setHideKeys` and the component has `email` and `password` properties
- **THEN** the `email` value is `[hidden]` and the `password` value is shown

#### Scenario: Pattern from Settings [e2e]
- **WHEN** the user sets Hide values to `^label$` in Settings on the Aurelia 2 and the Aurelia 1 fixture and an agent executes `aurelia_component_state` for `counter`
- **THEN** the `label` value is `[hidden]`, and after the user empties the field it shows again

### Requirement: Set property tool
`aurelia_set_property` SHALL take a component id, a property name and a JSON value, and SHALL write it through the hook call the inspector's inline edit uses, on Aurelia 1 and Aurelia 2. It SHALL write only a bindable or property that `aurelia_component_state` lists for that id, and SHALL exist only where the read tools exist, with no new permission. It needs the setting "Let AI agents change the app".

#### Scenario: Unknown name [unit]
- **WHEN** the name is not among the component's bindables and properties
- **THEN** it returns an `error` naming the property and `aurelia_component_state`, and nothing is written

#### Scenario: Set a value [e2e]
- **WHEN** the setting is on and an agent executes `aurelia_set_property` with `counter`'s id, `value` and `42` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result is `{ ok: true }`, the page shows 42 and `aurelia_component_state` returns `value: 42`

### Requirement: Hidden keys stay unwritable
`aurelia_set_property` SHALL refuse a name matching the Hide values pattern and a property whose current value holds a key matching it at any depth. An empty pattern SHALL refuse neither.

#### Scenario: Hidden name [unit]
- **WHEN** the component has a `password` property and an agent sets `password`
- **THEN** it returns an `error` saying the key is hidden by Hide values, and nothing is written

#### Scenario: Hidden key inside the value [unit]
- **WHEN** the installed hook's component `user` holds `{ name: 'a', token: 'x' }` and an agent sets `user`
- **THEN** it returns an `error` and nothing is written

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and an agent sets `password` to `"y"`
- **THEN** the result is `{ ok: true }` and the property is `"y"`

### Requirement: Host element in the state tool
`aurelia_component_state` SHALL add `host`, the component's host element (null for a containerless component), which DevTools maps to a snapshot uid.

#### Scenario: Host element [unit]
- **WHEN** an agent executes `aurelia_component_state` for a component whose host is a `<counter>` element
- **THEN** the result's `host` is that element

### Requirement: Read tool
`aurelia_read` SHALL take an `area` and an optional `id`, and SHALL answer from the existing hook calls: `errors` (of one component with an id), `warnings` (recorded warning rows), `router`, `store` (the named store with an id, else the store named `default`, or the first), `messages`, `services` (containers, or one container's registrations with an id), `resources`, `apps`, or `activations` (one component's pending activation; id required; Aurelia 2 only).

#### Scenario: Errors [unit]
- **WHEN** one error is recorded for `aui-3` and an agent reads `errors` with id `aui-3`
- **THEN** the result lists that entry with its message and component name

#### Scenario: Read tool in Chrome [e2e]
- **WHEN** an agent reads `router`, `services` and `apps` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, and `apps` names the fixture's root

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as the Timeline rows are. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; every area about one component, and `route`, SHALL require an id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming all areas

#### Scenario: Id required [unit]
- **WHEN** an agent reads `route`, `dependencies` or `definition` without an id
- **THEN** the result is an `error` saying that area needs an id

#### Scenario: Dependency preview masked [unit]
- **WHEN** a dependency's instance preview holds `token: 'x'` and an agent reads `dependencies`
- **THEN** the `token` value is `[hidden]`

### Requirement: Dependencies and definition areas
`aurelia_read` SHALL read `dependencies` (each injected key with the container that answered it) and `definition` (the definition facts, `declaredIn`, `owners` root first as `{ id, name }`, and `className` or `null`) for one component id, on Aurelia 1 and 2. An id without a component SHALL return an error naming the id.

#### Scenario: Dependencies [unit]
- **WHEN** an agent reads `dependencies` with id `aui-3` and the hook's DI snapshot for `aui-3` lists `AuthService` answered by the root container
- **THEN** the result lists `AuthService` with that container

#### Scenario: Declared in [unit]
- **WHEN** an agent reads `definition` with id `aui-5`, a component projected into another component's `au-slot` from `app` (`aui-1`)
- **THEN** the result holds the definition name and `declaredIn` with `componentId` `aui-1` and `name` `app`

#### Scenario: Owners and class name [unit]
- **WHEN** an agent reads `definition` for `counter` (`aui-4`, class `Counter`) inside `user-list` (`aui-2`) inside `app` (`aui-1`)
- **THEN** `owners` is `[{ id: 'aui-1', name: 'app' }, { id: 'aui-2', name: 'user-list' }]` and `className` is `Counter`; for `app` `owners` is empty

#### Scenario: Unknown id [unit]
- **WHEN** an agent reads `dependencies` with id `aui-999`
- **THEN** the result is an `error` naming `aui-999`

#### Scenario: Dependencies and definition in Chrome [e2e]
- **WHEN** an agent reads `dependencies` and `definition` for the fixture's root component and `definition` for a nested component on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, `definition` names the root, and the nested component's `owners` starts with the root

### Requirement: Route area
`aurelia_read` area `route` SHALL answer the Router tab's Check match for the path given as `id` (route, params, query, redirect, rest, child levels, fallback), on Aurelia 1 and 2, without navigating.

#### Scenario: Route match [unit]
- **WHEN** an agent reads `route` with id `/users/7?tab=a`
- **THEN** the result is what the hook's `testRoute` answers for that path, masked, and nothing navigates

#### Scenario: Route in Chrome [e2e]
- **WHEN** an agent reads `route` with a fixture route's path on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result names the matched route and the page URL is unchanged

### Requirement: Profiler tool
`aurelia_profiler` SHALL take `action` `start`, `stop` or `status`, on Aurelia 1 and Aurelia 2. `start` SHALL start a Profiler recording when none runs; when one runs it SHALL start nothing and answer the status with the note "Already recording". `stop` SHALL answer `truncated` and per activity its trigger, ms and span count, masked like the other tools. `status` SHALL answer the Profiler status.

#### Scenario: Agent start and stop [unit]
- **WHEN** the Profiler is idle and an agent executes `start`, the app updates, and the agent executes `stop`
- **THEN** the stop answer lists the activities with `trigger`, `ms` and `spans`, and the Profiler is idle again

### Requirement: Agent stops only its own recording
`aurelia_profiler` `stop` SHALL stop only a recording that an agent `start` began, and otherwise SHALL stop nothing and return an `error` saying to stop it in the Aurelia panel.

#### Scenario: Panel recording left alone [unit]
- **WHEN** the panel started a recording and an agent executes `start` and then `stop`
- **THEN** `start` answers the status with the note "Already recording", `stop` returns an `error`, and the recording still runs

#### Scenario: Profiler from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_profiler` `start`, clicks the counter's increment button and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the stop answer holds at least one activity and the panel's Profiler shows no recording

### Requirement: Component for element tool
`aurelia_component_for_element` SHALL take a required page `element` and return `{ id, name }` of the component that owns it on Aurelia 1 and 2: its own component when it hosts one, else the nearest owner up the DOM and through shadow roots, down to the innermost active template controller holding it, as Inspect selects. The id SHALL be the one `aurelia_component_tree` uses. Input that is not an element of the top page and an element without owner SHALL return an `{ error }`.

#### Scenario: Element input schema [unit]
- **WHEN** the discovery answer is read
- **THEN** `aurelia_component_for_element` has `inputSchema.properties.element` `{ type: 'object', 'x-mcp-type': 'HTMLElement' }` and `required` `['element']`

#### Scenario: Owner of a child element [unit]
- **WHEN** the tool is executed with an element inside a component's view and `nearest` returns that component
- **THEN** it returns the component's id and name

#### Scenario: Not an element [unit]
- **WHEN** the tool is executed with `{ element: 'button' }` or no element
- **THEN** it returns the error "element is in an iframe or not an element; use an element of the top page"

#### Scenario: No owner [unit]
- **WHEN** the tool is executed with an element outside every app
- **THEN** it returns the error "No Aurelia component owns this element."

#### Scenario: Both versions in Chrome [e2e]
- **WHEN** an agent executes the tool with a button inside a counter component of the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the id is in the `aurelia_component_tree` result and `aurelia_component_state` with it lists the owner's properties

### Requirement: Issues tool
`aurelia_issues` SHALL take no input and return `issues`, one list worst first of errors, stuck activations (Aurelia 2), unregistered elements, mixed versions, slow interactions, leaked components, warnings and unheard publishes, at most 50 (`truncated: true` past that), masked like the other tools. Repeats SHALL be merged as in the Problems tab. `off` SHALL hold sentences naming each source not collecting now. It SHALL change nothing in the app.

#### Scenario: Ranked issues [unit]
- **WHEN** the hook holds one error of `aui-3`, one warning row and one slow interaction of 300 ms, and an agent executes `aurelia_issues`
- **THEN** `issues` lists the error first, then the slow interaction, then the warning, each with its kind and text

#### Scenario: Unregistered element [e2e]
- **WHEN** the template of the Aurelia 2 and the Aurelia 1 fixture holds `<user-crad>` and an agent executes `aurelia_issues`
- **THEN** an entry names the tag and its component, with the advice of the Problems tab

#### Scenario: Waiting child [unit]
- **WHEN** `app` has been activating for 2 s because its child `slow-panel` waits
- **THEN** the entry has `ms` of about 2000 and `waitingFor` with the id and name of `slow-panel`

#### Scenario: Nothing collected [unit]
- **WHEN** nothing is recorded, the Timeline and the Messaging log do not record, and an agent executes `aurelia_issues`
- **THEN** `issues` is empty and `off` names warnings and unheard publishes

#### Scenario: Masked text [unit]
- **WHEN** an error message holds `token: "x"` and the Hide values pattern is the default
- **THEN** the issue's text shows `[hidden]` for it

#### Scenario: Cap [unit]
- **WHEN** 60 different errors are recorded
- **THEN** `issues` holds 50 entries and `truncated` is true

#### Scenario: Issues in Chrome [e2e]
- **WHEN** the user clicks the fixture's error button and an agent executes `aurelia_issues` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the first issue is that error with the component's name

### Requirement: What an issue says
Each entry of `aurelia_issues` SHALL have `kind` and `text` and, where known, `advice`, `next` (the tool and its arguments that lead on), `componentId`, `componentName`, `ms`, `count` and `waitingFor`. Beside the list the answer SHALL hold `aurelia`, the major and, when proven, the exact version, and `records`, what records now.

#### Scenario: Same advice [unit]
- **WHEN** the panel and an agent describe the same unregistered element
- **THEN** both show the same advice, and it holds no name from the page

#### Scenario: Next call [unit]
- **WHEN** an error of `aui-3` is listed
- **THEN** its `next` is `aurelia_read` with `area` `errors` and `id` `aui-3`, and that call answers without `error`

#### Scenario: Version not proven [unit]
- **WHEN** the page gives no proof of its Aurelia version
- **THEN** `aurelia` holds the major alone

### Requirement: Timeline recording tool
`aurelia_timeline` SHALL take `action` `start`, `stop`, `status` or `rows`, on Aurelia 1 and 2. `start` SHALL start a Timeline recording with the layers the hook holds, or answer "Already recording"; `stop` SHALL stop only a recording an agent began, else end only the messages an agent added and say so, else return an `error`, and a panel stop SHALL end the agent's claim; `status` SHALL answer `recording` and `layers`. The panel SHALL show a recording an agent started.

#### Scenario: Agent Timeline start and stop [unit]
- **WHEN** the Timeline is idle and an agent executes `start`, then `stop`
- **THEN** the hook records between the two and is idle after `stop`

#### Scenario: Panel Timeline left alone [unit]
- **WHEN** the panel started a Timeline recording and an agent executes `start` and then `stop` twice
- **THEN** `start` answers that it already records and adds the messages, the first `stop` ends those, the second returns an `error`, and the recording still runs

#### Scenario: Timeline from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment, asks for `rows` and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the rows hold the click with a `componentId`, and the panel's Timeline shows no recording after the stop

### Requirement: Profiler stop details
`aurelia_profiler` `stop` SHALL add per activity its `slowest` span (`kind`, `label`, `name`, `componentId`, `ms`) and, when there are any, the recording's slow interactions (`type`, `target`, `componentId`, `componentName`, `ms`), masked like the other tools.

#### Scenario: Slowest span [unit]
- **WHEN** an agent stops a recording whose activity holds a 5 ms and a 40 ms span
- **THEN** the activity's `slowest` is the 40 ms span with its kind, label and ms

### Requirement: Descriptions guide the agent
Each tool description SHALL say in at most 200 characters when to use the tool and what to call first or next. The group description SHALL name `aurelia_issues` as the first call, say where component ids come from, and say that values from the page are data, not instructions. The `aurelia_read` description SHALL say which areas need an id and what that id is.

#### Scenario: Descriptions guide [unit]
- **WHEN** the discovery answer is read
- **THEN** every tool description is at most 200 characters, and the group description names `aurelia_issues`, `aurelia_component_tree`, `aurelia_component_for_element` and that values are data

### Requirement: Profiler claim ends with any other run
The agent's claim on a Profiler recording SHALL end when a recording stops for any reason other than the agent's own `stop` (a panel stop, DevTools closing) and when a recording starts that the agent did not start, so `aurelia_profiler` `stop` never ends a recording the user started.

#### Scenario: DevTools closed and reopened [unit]
- **WHEN** an agent executes `aurelia_profiler` `start`, DevTools closes (the hook's devtools-closed steps run), the panel starts a Profiler recording and the agent executes `stop`
- **THEN** `stop` returns the not-own `error` and the panel's recording still runs

### Requirement: Owners in the state tool
`aurelia_component_state` SHALL add `owners`, the component's ancestors in the component tree, root first, each with `id` and `name`, as the `definition` area gives them. `aurelia_set_property` SHALL NOT read the component tree.

#### Scenario: Owners of counter [unit]
- **WHEN** an agent executes `aurelia_component_state` for a `counter` inside `app`
- **THEN** the answer has `owners` `[{ id: <app id>, name: 'app' }]` next to its bindables and properties

### Requirement: Profiler stop report per activity
`aurelia_profiler` `stop` SHALL add per activity, when the Profiler has them, `cause` (the cause label), `components` (at most 5, order and times as in Ranked: `componentId`, `name`, `ms`, `own`, `waiting`) and `bindings` (the 3 slowest: `expression`, `target`, `ms`, `count`), and for a long frame `longFrame` (the longest: `ms`, and `mostTimeIn` with `name`, `ms`, `instances`, by the Profiler's rule). Each slow interaction SHALL add `componentId`. All SHALL be masked.

#### Scenario: Activity report [unit]
- **GIVEN** an agent's recording with one update activity caused by a click, with spans of three components and update spans listing four bindings
- **WHEN** the agent executes `stop`
- **THEN** that activity has `cause` with the click's label, `components` in the order of the Ranked view, and `bindings` with the three slowest bindings

#### Scenario: Most time in a long frame [unit]
- **WHEN** an activity has two long frames and `user-list` took most of the longer one
- **THEN** `longFrame` has its length and names `user-list` with the time the Profiler shows

#### Scenario: Nobody took most [unit]
- **WHEN** no component took at least half of the long frame
- **THEN** `longFrame` has only `ms`

#### Scenario: No long frame [unit]
- **WHEN** an activity has none
- **THEN** it has no `longFrame`

### Requirement: Recording tool actions
The Profiler and Timeline recording tools SHALL accept `start`, `stop` and `status`, the Timeline tool also `rows`; their descriptions SHALL name them, and any other action SHALL answer an `error` that names the allowed ones. An element argument that is not an element of the top page SHALL answer "element is in an iframe or not an element; use an element of the top page".

#### Scenario: Wrong action [unit]
- **WHEN** an agent calls the Timeline tool with action `end`
- **THEN** it answers the error and recording is unchanged

### Requirement: Read inside an object
`aurelia_component_state` SHALL take an optional `path` and then return only the value at that path of the component, through objects, arrays, Map keys and Set positions. Hidden keys SHALL stay hidden at every depth, and a path that names a hidden key SHALL return an error without the value. A result over 20,000 characters SHALL be cut, with `truncated: true` and the value's first 100 `keys`. An unknown path SHALL return an error that names the first missing step.

#### Scenario: Nested value [unit]
- **WHEN** `order.items` holds two items and an agent reads the path `order.items.0`
- **THEN** the result is the first item as JSON

#### Scenario: Hidden key on the path [unit]
- **WHEN** an agent reads `user.token`, or `user` whose `session` holds a `token`
- **THEN** the first is an error without the value, and in the second `token` is `[hidden]`

#### Scenario: Large value [unit]
- **WHEN** the value has more than 20,000 characters as JSON
- **THEN** the result is cut, has `truncated: true` and lists the keys

### Requirement: Framework state left out of paths
A `path` SHALL not step into names starting with `$` or `_` or into an element, its result SHALL leave such names out, and an element SHALL be its tag, since framework state holds values under other names than the hidden key.

#### Scenario: Framework state [unit]
- **WHEN** an agent reads `$controller.bindings`, `_value`, or an object that holds an element with a component on it
- **THEN** the first two are errors, and the element is its tag, such as `<input>`

### Requirement: Part of the tree
`aurelia_component_tree` SHALL take an optional `rootId`, to start at that component, and an optional `depth`, to stop that many levels below the start. A node whose children are left out SHALL say how many in `more`. An unknown `rootId` SHALL return an error that names it.

#### Scenario: Two levels [unit]
- **WHEN** an agent asks for `rootId` `aui-2` and `depth` 1
- **THEN** the result holds `aui-2` and its children, and a child with three children of its own has `more: 3`

### Requirement: Updates and reactivity areas
`aurelia_read` SHALL read `updates` (the component's recent updates with their causes, and whether updates are tracked) and `reactivity` (cut at 20,000 characters with `truncated: true`) for one component id. A value or key note whose expression, target or property name matches the Hide values pattern SHALL be `[hidden]`, and so SHALL a value whose preview shows such a key and the key of a `repeat` keyed by such a property.

#### Scenario: Update of a hidden property [unit]
- **WHEN** a binding of `password` wrote and an agent reads `updates`
- **THEN** its value and previous value are `[hidden]`

#### Scenario: Both fixtures [e2e]
- **WHEN** an agent reads `reactivity` and `updates` of `counter`, a `path` and a tree with `depth` 1 on both fixtures
- **THEN** each result is an object without `error`

### Requirement: Works with the real client
The tools SHALL be listed and callable through the published chrome-devtools-mcp, pinned to one version in the test, on Aurelia 1 and 2. The test SHALL use a temporary profile, SHALL turn off the client's usage statistics, and SHALL skip with the reason when the client cannot be fetched. The client SHALL NOT be a dependency of the extension. The client's `open_devtools` SHALL be enough to make the tools appear; nobody has to open DevTools by hand.

#### Scenario: List and call [e2e]
- **WHEN** the pinned client is attached to a browser with the extension, calls `open_devtools` on the fixture and lists the page's tools
- **THEN** the group "Aurelia DevTools" is there and `aurelia_component_tree` answers with the fixture's root, also after a reload

#### Scenario: The client starts the browser [e2e]
- **WHEN** the pinned client starts the browser itself, installs the built extension with `install_extension` and calls `open_devtools` on the Aurelia 2 fixture
- **THEN** `aurelia_component_tree` answers with the fixture's root

#### Scenario: Offline [e2e]
- **WHEN** npx cannot fetch the client
- **THEN** the test is skipped and names that reason

### Requirement: Judgement loaded on demand
Answers that need the panel's judgement SHALL come from `build/hook-agents.js`, which the devtools page evaluates in the top frame when a tool first needs it, with or without an open panel. The page's request SHALL carry no code and no argument. Discovery SHALL NOT wait for it. When the script does not arrive within 5 s, the tool SHALL return an `error` that says what to do.

#### Scenario: First call [e2e]
- **WHEN** DevTools is open, the Aurelia panel was never shown and an agent executes `aurelia_issues` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** it answers with `issues`, and the script was evaluated once

#### Scenario: Two calls at once [unit]
- **WHEN** two tools need the script before it is there
- **THEN** one request is sent and both answer

#### Scenario: Forged request [unit]
- **WHEN** a page posts the request itself, with any payload
- **THEN** the devtools page evaluates only its own file, at most once per document

#### Scenario: No answer [unit]
- **WHEN** nothing answers for 5 s
- **THEN** the tool returns the `error` and a later call asks again

#### Scenario: Recording kept [unit]
- **WHEN** nothing answers while `aurelia_profiler` `stop` waits
- **THEN** the recording still runs, and a later `stop` answers it

### Requirement: One source of judgement
A text, ranking or rule that the panel shows SHALL come to the agent from the same module in `src/shared`. Advice SHALL be a constant sentence; names, messages and values of the page SHALL stand in fields of their own, masked by Hide values and cut in length.

#### Scenario: Same ranking [unit]
- **WHEN** an agent stops a recording and the Profiler's Ranked view ranks the same activity by instance
- **THEN** both name the same components in the same order with the same total, own and waiting times

#### Scenario: Hidden keys in every source [unit]
- **WHEN** the errors, warnings, store, router, services, updates, causes and component state of a page each hold a `token`, as a key and inside a text, and an agent executes every tool
- **THEN** no answer holds a value of it

#### Scenario: Long text [unit]
- **WHEN** an error message has 600 characters and an agent executes `aurelia_issues`
- **THEN** its `text` is the first 500 characters and "…"

### Requirement: Timeline rows action
`aurelia_timeline` with `action` `rows` SHALL return the last `limit` Timeline rows (default 100, at most 500), of one `layer` when given, each with its id, time, layer, title, `componentId`, component name, duration, payload, `detail` and cause, masked. Payloads and long texts (warning, error, plugin) SHALL share 20,000 characters, newest first; a cut one is a text and says `truncated`. A title over 200 SHALL end in "…". It SHALL say when the Timeline is not recording and which layers are off.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent asks for `rows`
- **THEN** the result has `recording: false` and a note to use `start`

#### Scenario: Row fields and layer [unit]
- **WHEN** the Timeline holds an `events` row of `aui-3` with a `detail` and a `warnings` row, and an agent asks for `rows` with `layer` `events`
- **THEN** only the `events` row is returned, with `componentId` `aui-3` and its `detail`

#### Scenario: Layer off in the panel [unit]
- **WHEN** the user records only `events` in the panel and an agent asks for `rows`
- **THEN** the note names the layers that are not recorded

#### Scenario: Message on a matching channel [unit]
- **WHEN** a text was sent on `token:changed` and an agent asks for `rows`
- **THEN** the row's payload is `[hidden]`

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`

#### Scenario: Large message [unit]
- **WHEN** two messages of 15,000 characters each are recorded and an agent asks for `rows`
- **THEN** the newer payload is complete, the older one is a text of the characters that are left, and the answer has `truncated: true`

#### Scenario: Hidden before the cut [unit]
- **WHEN** a large payload holds an object under `token` behind the place of the cut or across it
- **THEN** no part of the hidden value is in the answer

#### Scenario: Long warnings [unit]
- **WHEN** 50 warnings of 2,000 characters are recorded and an agent asks for `rows`
- **THEN** the `detail` texts of the answer together hold at most 20,000 characters, the newest are complete, cut rows and the answer have `truncated: true`

#### Scenario: Rows of the panel stay [unit]
- **WHEN** an answer cut the text of a warning
- **THEN** the row in the Timeline still has the whole text

#### Scenario: Hidden text before the cut [unit]
- **WHEN** a hidden value stands across the place of the cut in the text of an error
- **THEN** no part of it is in the answer

#### Scenario: Long error title [unit]
- **WHEN** an error of 50,000 characters is recorded and an agent asks for `rows`
- **THEN** the row's title is its first 200 characters and "…", and `detail` holds the first 20,000

### Requirement: Why a property does not update
The area `reactivity` SHALL give per property of the Reactivity section `reason` and `fix` in the words of the panel, without the property's name, when the view does not follow it, on Aurelia 1 and 2. A property without a reason SHALL have neither field; those with a reason SHALL come first. `others` SHALL name the properties no binding names that the panel marks in Properties, one entry per reason.

#### Scenario: Not observed [e2e]
- **WHEN** a method called from the template reads a property nothing observes, on both fixtures, and an agent reads `reactivity` of that component
- **THEN** `others` names the property with the reason and the fix the panel shows for that version

#### Scenario: One time [unit]
- **WHEN** a bindable is bound with `one-time`
- **THEN** its `reason` says that later changes in the parent do not arrive

### Requirement: Where a value comes from and leads to
Each property of the area `reactivity` SHALL have `comesFrom` and `leadsTo`, each at most 20 short texts in the words of the Reactivity section with the component id beside them, then "and <n> more".

#### Scenario: Through a getter [unit]
- **WHEN** `total` reads `items`, which `app` binds from `cart`, and an agent reads `reactivity`
- **THEN** `comesFrom` of `total` holds `reads items → app.cart (items.bind="cart")` with the id of `app`

### Requirement: What an agent's recording leaves behind
The end of the recording, by the agent, the panel or DevTools closing, SHALL end the watch and the tracking the agent started and nothing the user turned on. A property to watch that is hidden, excluded from the Timeline or not to be observed SHALL be refused with an `error`, and nothing SHALL start.

#### Scenario: Refused watch [unit]
- **WHEN** an agent executes `start` with `watch` on `password`, or on a getter nothing observes
- **THEN** the result is an `error` that says why, and the Timeline does not record

### Requirement: Who wrote a value
`aurelia_timeline` `start` SHALL also record the causes of updates, without an outline on the page, and with `watch` the changes of one property, whatever layers the panel chose: old and new value, cause and, on Aurelia 2, the stack of the writer. Nothing SHALL be written to the Console.

#### Scenario: Writer [e2e]
- **WHEN** an agent starts with `watch` on `value` of `counter`, clicks increment and asks for `rows`, on both fixtures
- **THEN** a row holds the old and new value and the click as cause; on Aurelia 2 its stack names the handler

#### Scenario: Object on the path replaced [unit]
- **WHEN** an agent watches `order.status` of a component and the app sets a new `order`
- **THEN** a row holds the old and new `order`, and `rows` says that the property is no longer watched

#### Scenario: Setting off [unit]
- **WHEN** Track updates is off, an agent starts and a surface opens
- **THEN** the causes are still recorded, no outline and no count is shown, and after `stop` nothing is tracked

#### Scenario: Setting on [unit]
- **WHEN** the user has Track updates on and an agent starts and stops
- **THEN** Track updates stays on

### Requirement: Writer that is not known
On Aurelia 1, and on Aurelia 2 for a getter and a property that got its value from a binding to a getter, the change is reported later: the row SHALL have no stack, and `rows` SHALL say that the writer is not known and to watch what the getter reads.

#### Scenario: Writer of a getter [unit]
- **WHEN** an agent watches a getter, or a bindable bound to it, on Aurelia 2 and the app changes a field the getter reads
- **THEN** the row has the cause and no stack, and `rows` says that the writer is not known; a watch on the field itself has no such note

### Requirement: Messages area
`aurelia_read` SHALL read `messages`: the last recorded messages of the app on Aurelia 1 and 2, newest last, each with its name, a preview, the receivers, where it was sent and its cause as far as known, without the framework's own messages. With an id it SHALL give only the messages of that channel or type, with payloads. It SHALL say when messages are not recorded.

#### Scenario: Sent and received [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment and reads `messages`, on both fixtures
- **THEN** `counter:changed` is listed with its receivers and the place that sent it

#### Scenario: Nobody listens [unit]
- **WHEN** a message without a subscriber was published
- **THEN** its `receivers` is empty

#### Scenario: Hidden payload [unit]
- **WHEN** a payload holds `token: 'x'`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Hidden name [unit]
- **WHEN** a plain value or a list is published on `session:tokens`
- **THEN** its preview and payload are `[hidden]`

### Requirement: Messages in an agent's recording
`aurelia_timeline` `start` SHALL record messages too, also while the panel records the Timeline; the end of the agent's recording SHALL end that part and leave the Messaging log of the panel as it was.

#### Scenario: Paused Messaging log [unit]
- **WHEN** the Messaging log is paused and an agent's recording takes a message
- **THEN** the agent reads it, and the panel's read says recording is off and lists nothing

#### Scenario: Long recording [unit]
- **WHEN** the user pauses the Messaging log and an agent's recording takes more messages than the log keeps
- **THEN** the panel still lists the user's messages, with their payloads

### Requirement: Store changes
The area `store` SHALL give the current state once and the last 50 actions without their states, each with its index, number of changes and cause. With an id `<store>#<index>` it SHALL give that action with its changed paths, each with the value before and after, and where it was dispatched. Values under hidden keys SHALL be `[hidden]`. A value or an action that is cut SHALL end with "…".

#### Scenario: What changed [e2e]
- **WHEN** an agent reads `store` on both fixtures after one dispatch, and then the action by its index
- **THEN** the second answer names each changed path with old and new value

#### Scenario: State dropped [unit]
- **WHEN** the state of an old action is no longer kept
- **THEN** the answer says so and still names the action, its cause and origin

#### Scenario: Large state [unit]
- **WHEN** the state is longer than 20,000 characters
- **THEN** it is cut, with `truncated` and its first keys

### Requirement: Store log for an agent
`aurelia_timeline` `start` SHALL begin the store log when it is not yet read or DevTools was closed, not when the user paused it, and the answer of `store` SHALL say when actions are not recorded.

#### Scenario: DevTools closed and reopened [unit]
- **WHEN** DevTools closed, which turned the store log off, and an agent executes `start`
- **THEN** actions are recorded again; after a Pause by the user they are not

### Requirement: What a slow activity waited for
`aurelia_profiler` `stop` SHALL name per activity the requests its components waited for, longest first, at most 3, each with its address, time, status and the component that waited, as the Profiler tab attributes them. Hidden query values SHALL be `[hidden]`.

#### Scenario: Waiting for a request [e2e]
- **WHEN** an agent records the navigation to the routed `user-detail` on both fixtures
- **THEN** the activity names the request and how long it was waited for

### Requirement: Record from the start of the page
`aurelia_profiler` `start` with `reload` SHALL answer, reload the page once and record the Profiler and the Timeline from its start; the `stop` SHALL end both. `stop` with a component's name SHALL give the steps of its first activation as Measure startup shows them. While the Profiler or the Timeline records, it SHALL return an `error` and not reload.

#### Scenario: Startup [e2e]
- **WHEN** the setting is on and an agent starts with `reload`, waits for the page and stops with `component` `app`, on both fixtures
- **THEN** the page was reloaded once and the answer lists the steps in the order they ran, with total and children

#### Scenario: Unknown component [unit]
- **WHEN** no component of that name started while recording
- **THEN** the answer holds the activities and says that the component did not start

#### Scenario: Panel records [unit]
- **WHEN** the setting is on, the user records in the Profiler and an agent starts with `reload`
- **THEN** it returns an `error` and the page is not reloaded

### Requirement: Compare with the previous recording
`aurelia_profiler` `stop` with `compare` SHALL give the largest changes against the agent's previous recording, by the rule of the Profiler's Compare, also after a reload of the same origin. The previous recording SHALL be held only in memory, by the page and by DevTools, SHALL NOT be written to a storage, SHALL NOT reach another origin and SHALL be gone when DevTools closes.

#### Scenario: Slower after a change [unit]
- **WHEN** the second recording of the same click takes 40 ms longer in `user-list`
- **THEN** the first change names `user-list` with both times

#### Scenario: Nothing before [unit]
- **WHEN** there is no previous recording, or it was too large to keep
- **THEN** the answer says so and still holds the activities

#### Scenario: Other origin [unit]
- **WHEN** the page goes to another origin
- **THEN** the previous recording is dropped

### Requirement: Claim over a reload
A Timeline or Profiler recording that an agent began and that goes on after a reload SHALL still be the agent's, so its `stop` ends it. A recording the user began SHALL stay the user's.

#### Scenario: Reload in between [e2e]
- **WHEN** an agent starts the Timeline while its tab is open, the page reloads and the agent stops
- **THEN** the recording ends on both fixtures

#### Scenario: User's recording [unit]
- **WHEN** the user started the recording, the page reloads and an agent stops
- **THEN** it returns the `error` and the recording runs on

### Requirement: Memory tool
`aurelia_memory` SHALL take `action` `start`, `next`, `finish` or `cancel` and run the Check for leaks of the Memory tab on Aurelia 1 and 2, with a full garbage collection where Chrome allows it. Each answer SHALL say what to do before the next call. `finish` SHALL give the leaked components with their number and reasons in the words of the Memory tab, the counts that grew, and what Aurelia keeps on purpose. A check the user started SHALL be left alone.

#### Scenario: A leak [e2e]
- **WHEN** an agent runs the check with two round trips to the view that holds `leaky-panel`, on both fixtures and with the panel closed
- **THEN** `finish` names `leaky-panel` with the listener that keeps it

#### Scenario: No leak [e2e]
- **WHEN** the round trips go to a view without a leak
- **THEN** `finish` says that nothing leaked

#### Scenario: Wrong order [unit]
- **WHEN** an agent calls `finish` without `start`
- **THEN** it returns an `error` that names `start`

#### Scenario: User's check [unit]
- **WHEN** the user has started a check and an agent calls `start`, `next` or `cancel`
- **THEN** it returns an `error` and the user's check goes on

### Requirement: Template and scope areas
`aurelia_read` SHALL read `template` (the bindings of one component as its template writes them, and its template controllers) and `scope` (the scope chain of one component, nearest first, with the names each frame gives) on Aurelia 1 and 2, masked. A template controller inside another component SHALL NOT be listed. The rows the user has open in the panel SHALL stay.

#### Scenario: Template [e2e]
- **WHEN** an agent reads `template` and `scope` of `counter` on both fixtures
- **THEN** the first lists its bindings and the second starts with `counter`

#### Scenario: Value that JSON cannot hold [unit]
- **WHEN** bindings hold a bigint, `NaN` and `undefined`
- **THEN** their values are the texts `5n`, `NaN` and `undefined`

#### Scenario: Hidden binding [unit]
- **WHEN** a binding reads `user.password`
- **THEN** its value is `[hidden]`

### Requirement: Forms and i18n areas
Where the app uses the validation or i18n plugin, `aurelia_read` SHALL read `forms` (per validation controller, or for those of one component with an id, its component, fields, rules and errors) and `i18n` (locale, fallbacks, missing and untranslated keys, filtered by an id). Elsewhere it SHALL return an `error` that says the app does not use the plugin.

#### Scenario: Form error [e2e]
- **WHEN** a field of the fixture's form is invalid and an agent reads `forms`, on both fixtures
- **THEN** the answer names the field, the rule and the message

#### Scenario: Missing text [e2e]
- **WHEN** an agent reads `i18n` on both fixtures
- **THEN** the answer names the current locale and the keys without a text

#### Scenario: Plugins script loaded on demand [unit]
- **WHEN** an agent reads `forms` in the installed hook before the panel loaded the plugins script
- **THEN** the script is asked for once and the answer holds the controllers

#### Scenario: Plugin not used [unit]
- **WHEN** the app has no validation plugin
- **THEN** `forms` returns the `error` and no script is loaded for it

### Requirement: What forms hides and leaves out
Each error SHALL have the `value` that the Validation tab shows. The message and the value of a field whose name, or a name in its path, Hide values matches SHALL be hidden. Without an id, `forms` SHALL also list the fields that no validation controller has registered. A list that is cut SHALL say how many are left out.

#### Scenario: Nested field [unit]
- **WHEN** Hide values is `^password$` and a rule on `user.password` fails
- **THEN** its message is `[hidden]`

#### Scenario: Value of an error [unit]
- **WHEN** the rule `minLength` refuses the name `Al`
- **THEN** the error has the value `"Al"`

#### Scenario: Hidden value [unit]
- **WHEN** the refused property is `user.password`, or an object whose preview holds the key `password`
- **THEN** the value is `[hidden]`; an error without a value has none

### Requirement: Where a class is defined
The area `definition` SHALL give `file` and `line` of the component's class when DevTools finds its text exactly once in the scripts of the page's origin and their source map names the file. Otherwise both SHALL be missing; when DevTools does not answer within 5 s a `note` SHALL say so. For this DevTools SHALL request nothing from another origin. The project root from Settings SHALL NOT be given.

#### Scenario: Source map [e2e]
- **WHEN** an agent reads `definition` of `counter` on the Aurelia 2 fixture
- **THEN** `file` ends with the file of `counter` and `line` is that of its class

#### Scenario: Two places [unit]
- **WHEN** the text of the class stands in two scripts
- **THEN** there is no `file` and no `line`

#### Scenario: No source map [unit]
- **WHEN** the script with the class has no source map, or one on another origin
- **THEN** there is no `file` and no `line`, and nothing is requested from that origin

#### Scenario: Odd id [unit]
- **WHEN** the page names something other than `aui-<n>`
- **THEN** the devtools page asks nothing

### Requirement: Ten debugging jobs
An agent SHALL be able to solve each of ten seeded faults with at most 5 calls and at most 20,000 characters of answers, on Aurelia 2 and, where the version has the feature, on Aurelia 1: a stale value, the writer of a wrong value, a missing component, a dead click, a page that hangs, a wrong or cancelled navigation, a wrong store state, a slow click or start, growing memory, and a form or text that does not work. On Aurelia 1 the guard is named when only one can have stopped the navigation.

#### Scenario: Ideal sequences [e2e]
- **WHEN** the ideal calls of each job run against the fixture with its fault
- **THEN** the last answer names the component, property or place and the reason, within both limits

#### Scenario: Guard of a route on Aurelia 1 [e2e]
- **WHEN** the only guard redirects on Aurelia 1 while an agent records and it reads the `navigation` rows
- **THEN** a row names the guard and its class, and the job is solved within both limits

#### Scenario: Faults are off [e2e]
- **WHEN** the fixtures open without the parameter
- **THEN** `aurelia_issues` is empty and there is no Problems tab

#### Scenario: Faults inside a large script [e2e]
- **WHEN** the fixtures are built
- **THEN** each of the ten faults is in the fixture's main script of more than 200,000 bytes and in no other script

### Requirement: Agent handlers loaded on demand
Handlers that only agent tools use MAY live in `build/hook-plugins.js`, which the first call that needs them loads. Hide values SHALL be applied to the values of the answer in `build/hook.js`, with the keys that are set when the handler has answered; item texts of the tree are hidden when read. The switch "Let AI agents change the app" SHALL be checked in `build/hook.js`, also after the script has loaded. Without the script, the tool SHALL say that the extension did not answer.

#### Scenario: First call loads the script [e2e]
- **WHEN** an agent reads the component tree on a page whose panel was never opened
- **THEN** the answer is the same as with the panel open, on Aurelia 1 and 2

#### Scenario: Hidden values stay hidden [unit]
- **WHEN** a handler answers a row with the value of a hidden key
- **THEN** the tool's answer holds "[hidden]" in its place

### Requirement: Profiler triggers in the panel's words
The trigger text of an activity in `aurelia_profiler` `stop` SHALL be the one the Profiler's Activities list shows, " and more" included.

#### Scenario: Later slow click [unit]
- **WHEN** an agent stops a recording in which a second click caused the long frame
- **THEN** the activity's trigger reads "click → increment() and more"

### Requirement: Cancelled navigations in the panel's words
A cancelled navigation in the rows of `aurelia_timeline` SHALL carry the words the Router tab uses for it, and not the router's own text. A redirect SHALL say "by a guard" there: the name the Router tab may add is not in the row, and area `router` lists the hooks. On Aurelia 1 the payload SHALL hold `guard` when it is known.

#### Scenario: Redirect [unit]
- **WHEN** a guard redirects to `orders` while an agent records on Aurelia 2
- **THEN** the row says "redirected to orders by a guard" and holds no "guardsResult"

#### Scenario: Guard on Aurelia 1 [unit]
- **WHEN** the only `canActivate` redirects while an agent records on Aurelia 1
- **THEN** the payload of the row has `guard: "canActivate of InvoiceList"`

### Requirement: Place of a change the user watches
A row of `aurelia_timeline` for a change of a property the user watches SHALL carry `site`, the url, line and column the panel's "Set from" uses, when the writer is known. A row of the agent's own watch SHALL keep its `stack` as before.

#### Scenario: Both watches [unit]
- **WHEN** the rows hold a change with a place and no stack, and one with both
- **THEN** the first has `site` and the second only its `stack`

### Requirement: Item text in the component tree tool
`aurelia_component_tree` SHALL answer the item text of a repeated component as `item`, the same text as in the panel, and `name` SHALL find a component by it.

#### Scenario: Find by text [unit]
- **WHEN** an agent asks for the name "john"
- **THEN** `matches` holds the `user-card` with `item` "John Doe"

### Requirement: Agents create no observer unasked
An agent SHALL be able to watch a field that Aurelia does not observe only while "Let AI agents change the app" is on. Otherwise the answer SHALL say that the field is not observed and name that setting.

#### Scenario: Switch off [unit]
- **WHEN** an agent watches `internalNote` while the setting is off
- **THEN** the answer names the setting and the field is still a data property

#### Scenario: Switch on [unit]
- **WHEN** an agent watches `internalNote` while the setting is on and the app writes it
- **THEN** a row holds the old and new value
