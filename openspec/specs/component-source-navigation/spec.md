# component-source-navigation Specification

## Purpose

Defines the inspector header's Reveal in Elements and Open in Sources actions and the Open in editor action next to every Open in Sources: the id-based eval contracts, source-map resolution, result and error handling, and when each action is available.

## Requirements

### Requirement: Reveal in Elements
The inspector header SHALL offer "Reveal in Elements" (`[<>]`, title "Reveal the host element in the Elements panel (Alt+E)", aria-label "Reveal in Elements") in the panel and the Sources pane, not in the Elements pane. It SHALL evaluate `inspect(hook.getComponentHost(id))` for every component kind and for a double-clicked panel tree row; a single click on a row SHALL NOT switch to Elements.

#### Scenario: Works for every component kind
- **WHEN** reveal is invoked for a containerless component
- **THEN** the same expression is used (the hook resolves the first rendered element)

#### Scenario: Double click reuses Reveal
- **WHEN** a component row in the panel tree is double-clicked
- **THEN** the row is selected and `debugHost.revealInElements(id)` is called once with that id, with no `highlight(null)`, whatever the follow-selection setting; a single click selects without calling it

### Requirement: Id-based eval contract
Reveal and Open evals SHALL embed the component id with `JSON.stringify`, be wrapped in `try`, and return a `SourceNavResult = boolean | HookCallError`: `true` when inspected, `false` when the hook has no host or type, and a `HookCallError` (`{ error: string }`, the `aurelia-panel-shell` type) on exception. The UI SHALL detect errors only with `isHookCallError`. The `findElementByComponentInfo`-based reveal path SHALL be removed.

#### Scenario: Reveal eval string is id-based
- **WHEN** a unit test calls reveal for id `aui-4` on `SidebarDebugHost` with a mocked `chrome.devtools.inspectedWindow.eval`
- **THEN** the evaluated string contains `getComponentHost("aui-4")` and `inspect(`, and does not contain `findElementByComponentInfo`

### Requirement: Open in Sources
The inspector header SHALL offer "Sources" (`{ }` icon and text, title "Open the component class in Sources (Alt+O)", aria-label "Open in Sources"). Activating it SHALL evaluate an expression that calls `inspect(hook.getComponentType(id))`, where the type is the component's `definition.Type`, so DevTools opens the class source.

#### Scenario: Open eval string uses getComponentType
- **WHEN** a unit test calls open-in-sources for id `aui-4`
- **THEN** the evaluated string contains `getComponentType("aui-4")` and `inspect(`

#### Scenario: Hook exposes getComponentType
- **WHEN** a Playwright test injects the hook on the fixture and evaluates `typeof hook.getComponentType(id)` for a fixture component
- **THEN** the result is `"function"`

#### Scenario: Lands on the original file (CDP e2e)
- **GIVEN** the fixture ships source maps
- **WHEN** Open in Sources is activated on `user-card` in the Components inspector of the real DevTools panel
- **THEN** Sources shows `user-card.ts`, never the bundle or `@aurelia/*`

### Requirement: Scroll into view
The inspector `⋯` menu SHALL offer "Scroll into view" (no shortcut) on both surfaces, for Aurelia 1 and 2. It SHALL call the hook's `scrollComponentIntoView(id)`, which calls `scrollIntoView({ block: 'nearest', inline: 'nearest' })` on the element `getComponentHost(id)` resolves (the host, or the first rendered element for containerless components and template controllers) and returns `true`, or returns `false` when there is no element.

#### Scenario: Containerless component scrolled into view [e2e]
- **WHEN** the page is scrolled past `plain-note` and the user picks Scroll into view for it in the real DevTools panel, on Aurelia 2 and on Aurelia 1
- **THEN** its span is inside the viewport

### Requirement: Scroll into view states
Scroll into view SHALL follow the same in-flight, unavailable (detached) and error rules as Reveal, with the error "This component has nothing rendered to scroll to.". Hover highlighting SHALL still never scroll the page.

#### Scenario: Nothing rendered [unit]
- **WHEN** the component renders no element
- **THEN** the hook returns `false` and the inspector shows "This component has nothing rendered to scroll to."

### Requirement: Navigation errors
A result of `false` or a `HookCallError` (per `isHookCallError`) from Reveal, Open or Scroll SHALL render an inline `.notice-error` (`role=alert`) under the inspector header with a sentence that names the reason and one next step, followed by a "Why?" link to the published Troubleshooting page, the same target as the not-found notice. The notice SHALL clear on the next selection.

#### Scenario: Cleared on the next selection
- **WHEN** a navigation error notice is shown and the user selects another component
- **THEN** the notice is gone

#### Scenario: Why target [unit]
- **WHEN** a navigation error notice is shown
- **THEN** "Why?" links to the not-found notice's Troubleshooting target in a new tab

### Requirement: Navigation error texts
The texts for `false` SHALL be: Open "Could not open the component class in Sources. Reload the page with DevTools open and try again."; Reveal "This component is no longer on the page."; Scroll "This component has nothing rendered to scroll to.".

#### Scenario: False result shows an error
- **WHEN** the mocked eval returns `false` for Open in Sources
- **THEN** a `.notice-error` with `role=alert` contains "Could not open the component class in Sources. Reload the page with DevTools open and try again." and a link "Why?", and it is gone after selecting another component

### Requirement: Navigation error texts for hook errors
A `HookCallError` notice SHALL name the failed action followed by ": <error>": "Could not open the component class in Sources", "Could not reveal the component in Elements", "Could not scroll the component into view"; an Open in editor failure is "Could not open the component class in your editor: <opener message>".

#### Scenario: Error object shows its message
- **WHEN** the mocked eval returns `{ error: "boom" }` for Reveal
- **THEN** the notice text contains "Could not reveal the component in Elements: boom"

### Requirement: In-flight and pre-eval behaviour
While a Reveal or Open eval is in flight the button SHALL have `aria-disabled="true"` and ignore further activation. Before evaluating, the UI SHALL clear any highlight.

#### Scenario: Double activation
- **WHEN** the button is clicked twice before the first eval callback runs
- **THEN** only one eval is sent, preceded by `highlight(null)`

### Requirement: Unavailable actions stay focusable
Unavailable actions SHALL use `aria-disabled="true"` (not `disabled`) so they stay focusable with a reason in the title, and activating them (click or shortcut) SHALL send no eval. For a stale (detached) component both buttons are unavailable.

#### Scenario: Keyboard shortcut respects availability
- **WHEN** Alt+O is pressed while `[{}]` is `aria-disabled`
- **THEN** no eval is sent

### Requirement: Open in editor action
Every place that offers Open in Sources (inspector header and Errors rows, Router route detail, Messaging subscriber rows, Timeline event detail) SHALL also offer "Open in editor" with the same availability rules. Without a project root (Vite needs none) the action SHALL stay enabled with the title "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json." and activating it SHALL open Settings at the Project root field.

#### Scenario: No project root [unit]
- **WHEN** the editor is not "Dev server (Vite)" and the inspector menu opens with an empty project root and nothing detected
- **THEN** "Open in editor" has that title and activating it opens Settings at the Project root field

### Requirement: Source resolution through scripts and source maps
For a function target, the debug host SHALL take the function's source text from the page, find it in the page's scripts from `chrome.devtools.inspectedWindow.getResources()`, map the generated position through the script's source map (inline `data:` or fetched) and resolve the original source path. For a stack-site target it SHALL map the site's URL, line and column the same way. Script texts and decoded maps SHALL be cached per page and dropped on navigation.

#### Scenario: Component class
- **WHEN** the project root is set, the template is a test URL and the user chooses "Open in editor" for `user-card` on the v2 fixture
- **THEN** the opened URL contains `src/components/user-card.ts` and the class's line

#### Scenario: Messaging subscriber site
- **WHEN** the user chooses "Open in editor" on the `counter:changed` page subscriber
- **THEN** the opened URL points into the fixture's original subscriber file, not the bundle

#### Scenario: VLQ mapping [unit]
- **WHEN** `originalPositionFor` is asked for a generated position covered by a hand-written map
- **THEN** it returns the expected source, line and column

### Requirement: Fallback by component name
When the function text is not found in any script, the debug host SHALL match the component's name (inspector components and Router route components) (`user-card`) and class name (`UserCard`) against the basenames of the cached maps' sources and open the single match at line 1.

#### Scenario: Several matches [unit]
- **WHEN** two sources are named `user-card.ts`
- **THEN** nothing is opened and the message "Several files are named user-card. Pick one:" is shown with both files as choices

### Requirement: Paths stay inside the project root
The debug host SHALL put only paths inside the configured project root into an editor URL; a resolved path outside it SHALL give "The source file is outside the project root." and open nothing.

#### Scenario: Escape attempt [unit]
- **WHEN** a map source resolves to `../../../secret.txt` relative to the root
- **THEN** no URL is built and the message is shown

### Requirement: Opening and feedback
An `http(s)` editor URL SHALL be requested with `fetch` ("Editor answer is checked"), any other scheme handed to the custom-scheme opener. When the file is not opened, the absolute path SHALL be copied and the message SHALL say why, ending with "The path is copied." (left out when copying fails). A custom-scheme open SHALL be announced as sent, not opened: Chrome does not report whether an app took the link.

#### Scenario: Opened [unit]
- **WHEN** the URL for `src/components/user-card.ts` line 12 is opened with the VS Code preset
- **THEN** "Sent src/components/user-card.ts:12 to VS Code. If nothing opens, check that VS Code is installed." is announced

#### Scenario: Clipboard fallback [unit]
- **WHEN** the VS Code URL cannot be opened
- **THEN** `<absolute path>:12:1` is copied and "Your editor did not answer. The path is copied." is announced

#### Scenario: Code not found [unit]
- **WHEN** no script contains the function text and the name fallback finds nothing
- **THEN** "Could not find this code in the page's scripts." is shown

#### Scenario: Index map [unit]
- **WHEN** the map has `sections` and a section's `url` cannot be loaded
- **THEN** "Unsupported source map (index map)" is shown

#### Scenario: Missing map [unit]
- **WHEN** the script holding the function has neither a `sourceMappingURL` comment nor a `SourceMap` header
- **THEN** "No source map for <script file>. Turn on source maps in your build to open the original file." is shown and nothing is opened

#### Scenario: JetBrains confirmed [unit]
- **WHEN** the JetBrains preset's `/api/file` answers 200 for `src/components/user-card.ts` line 12
- **THEN** "Opened src/components/user-card.ts:12 in WebStorm" is announced

### Requirement: Stack sites open the original file first
For a stack site (error, Timeline row, Messaging subscriber, page lookup returning a site), the debug host SHALL map the site through the page's source map and call `chrome.devtools.panels.openResource` with the original source URL first. When the site has no map, the original is not found, or `openResource` reports `isError`, it SHALL open the bundle position. It SHALL never pass a `file:` URL to `openResource`.

#### Scenario: Original URL first [unit]
- **WHEN** a site in `assets/index.js` line 3 column 10 maps to `../../src/components/broken-widget.ts` line 12
- **THEN** `openResource` is called once with `http://localhost:4173/src/components/broken-widget.ts`, line 11 and the mapped 0-based column

#### Scenario: Error status falls back to the bundle [unit]
- **WHEN** the first `openResource` callback receives `{ isError: true, code: 'E_NOTFOUND' }`
- **THEN** `openResource` is called a second time with the bundle URL and 0-based position

#### Scenario: Webpack originals named as DevTools names them [unit]
- **WHEN** the map names `webpack://fixture/./src/components/message-log.js`
- **THEN** `webpack://fixture/src/components/message-log.js` (dot segments removed, as DevTools does) is passed to `openResource`

#### Scenario: Error row opens the original [e2e]
- **WHEN** the broken widget error is recorded and the user picks Open in Sources on its Timeline row in the real DevTools panel
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`, not `assets/index-*.js`

#### Scenario: Workspace file wins [e2e]
- **GIVEN** the temp profile has the v2 fixture folder in `devtools.file_system_paths`
- **WHEN** the user picks Open in Sources on `user-card` in the inspector and on the broken widget error row
- **THEN** Sources shows a `file:///…/aurelia-app/src/components/…` URL both times

### Requirement: Site open outcome is announced
Every site open SHALL announce one of: "Opened <relative path>:<line> in Sources"; "Opened <bundle file>:<line> in Sources. This is compiled code: the script has no source map."; "Opened <bundle file>:<line> in Sources. This is compiled code: the source map could not be loaded."; "Opened <bundle file>:<line> in Sources. This is compiled code: DevTools has not loaded the original file."; "Could not open <file>:<line> in Sources. Reload the page with DevTools open and try again.".

#### Scenario: Failure reported [unit]
- **WHEN** both `openResource` calls receive an error status
- **THEN** the result is `{ ok: false }` with the "Could not open …" message, never success

#### Scenario: No map [unit]
- **WHEN** the bundle has no `sourceMappingURL`
- **THEN** the bundle opens and the "the script has no source map" message is announced

#### Scenario: Map cannot be loaded [unit]
- **WHEN** the bundle names a source map that cannot be fetched or read
- **THEN** the bundle opens and the "the source map could not be loaded" message is announced

### Requirement: Open disabled when the class is unknown
When the component's definition reports `hasType: false`, the inspector's Open in Sources and Open in editor SHALL stay focusable with `aria-disabled="true"` and the title "This Aurelia version does not report the component class, so there is nothing to open.", and activating them SHALL do nothing.

#### Scenario: No type [unit]
- **WHEN** `getDefinition` returns `hasType: false` for an Aurelia 2 component
- **THEN** both buttons have `aria-disabled="true"` and that title, and no eval is made on click

### Requirement: Project root from the dev server
For a local origin (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`) the debug host SHALL read `/.well-known/appspecific/com.chrome.devtools.json` once per origin and page load (on attach, navigation and frame change) and accept `workspace.root` only when it is an absolute folder path of at most 1,024 characters without `.`/`..` segments, not a drive root, `/` or a UNC path, from a file of at most 16 KB. Other origins SHALL never be fetched.

#### Scenario: Invalid roots ignored [unit]
- **WHEN** the JSON has `root` `C:\`, `/`, `relative/path`, `C:\dev\..\x`, `\\server\share` or a 2,000-character string
- **THEN** no root is detected

#### Scenario: Remote origin not fetched [unit]
- **WHEN** the inspected origin is `https://example.com`
- **THEN** `fetchText` is not called

### Requirement: Open in editor uses the detected root
Open in editor SHALL use the saved project root, else the root detected from the dev server, and SHALL NOT save the detected one on its own. An open through the detected root SHALL announce "Opened <path>:<line> in <editor> (project folder from your dev server)".

#### Scenario: Detected root opens the file [e2e]
- **GIVEN** no saved project root and a Custom URL template pointing at a local test server
- **WHEN** the user picks Open in editor on `user-card` on the v2 fixture in real DevTools
- **THEN** the requested `{path}` is the fixture folder followed by `src/components/user-card.ts`, the announcement ends with "(project folder from your dev server)" and the stored root stays empty

#### Scenario: Aurelia 1 detected root [e2e]
- **WHEN** the same is done for the `message-log` subscriber on the v1 fixture
- **THEN** the `{path}` is the v1 fixture folder followed by `src/components/message-log.js`

#### Scenario: Saved root wins [unit]
- **WHEN** a root is saved and a different one is detected
- **THEN** the editor URL uses the saved root

### Requirement: Editor messages name a next step
Open in editor SHALL use these texts: no root "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json."; not found "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build.".

#### Scenario: No root and nothing detected [unit]
- **WHEN** the editor is not "Dev server (Vite)", the root is empty and no root is detected
- **THEN** the action stays enabled with the no-root title, and activating it opens Settings at the Project root field

### Requirement: Editor messages for files and source maps
Open in editor SHALL use these texts: several matches "Several files are named <name>. Pick one:" with the files as choices; no map "No source map for <script file>. Turn on source maps in your build to open the original file."; outside root "The file <path> is outside the project folder <root>. Check the project root in Settings.".

#### Scenario: File outside the project folder
- **WHEN** the original file `C:/other/app.ts` is outside the project root `C:/work/app`
- **THEN** the message reads "The file C:/other/app.ts is outside the project folder C:/work/app. Check the project root in Settings."

### Requirement: Lifecycle hook source lookup
The hook SHALL expose `getLifecycleHookSource(componentKey, hook)` that returns the view-model's own function property `hook` or, failing that, the first own function `hook` on its prototype chain below `Object.prototype`, for Aurelia 1 and 2. It SHALL return `{ error: 'Hook not implemented' }` when there is none and SHALL accept only lifecycle hook names.

#### Scenario: Inherited hook [unit]
- **WHEN** `attached` is defined only on the base class of the component
- **THEN** the lookup returns the base class's `attached`

#### Scenario: Unknown name rejected [unit]
- **WHEN** the lookup is called with `constructor` or `toString`
- **THEN** it returns an error and no function

### Requirement: Open lifecycle hooks in Sources and editor
Open in Sources for a hook SHALL evaluate `inspect(hook.getLifecycleHookSource(id, name))`; Open in editor SHALL resolve the hook's function text through the page's scripts and source maps like a component class, without the name fallback.

#### Scenario: v2 hook in Sources [e2e]
- **WHEN** the user picks Open in Sources on the `binding` row of `broken-widget` in the real DevTools panel
- **THEN** Sources shows `broken-widget.ts`, never the bundle

#### Scenario: v1 hook in editor [e2e]
- **WHEN** the user picks Open in editor on the `attached` row of `message-log` on the v1 fixture with a Custom URL template
- **THEN** the requested URL contains `src/components/message-log.js` and the line of `attached()`

### Requirement: Choose among same-named files
When Open in editor finds no exact location and several project files match the component name, the result SHALL carry every match as a choice (`path`, `absolute`) with the message "Several files are named <name>. Pick one:". Opening a choice SHALL open that file at line 1 in the configured editor with the usual outcome message.

#### Scenario: Choices returned [unit]
- **WHEN** the locator finds `src/a/user-card.ts` and `src/b/user-card.ts` for `user-card`
- **THEN** `openInEditor` returns `ok: false`, the message "Several files are named user-card. Pick one:" and both choices

#### Scenario: Open a choice [unit]
- **WHEN** `openFileInEditor` receives the choice `src/b/user-card.ts` with the JetBrains preset
- **THEN** the editor URL for that file at line 1 is opened and "Opened src/b/user-card.ts:1 in your JetBrains IDE" is returned

### Requirement: Aurelia 1 component class
For an Aurelia 1 controller, `getComponentType` SHALL return `behavior.target` when it is a function, else `viewModel.constructor` when it is a function other than `Object`, else `null`; `definitionInfo` SHALL set `hasType` to whether that class exists. Custom elements and custom attributes alike.

#### Scenario: behavior.target [unit]
- **WHEN** a v1 controller's `behavior.target` is the class `Counter`
- **THEN** `getComponentType` returns `Counter` and `hasType` is true

#### Scenario: Fallback [unit]
- **WHEN** `behavior.target` is missing and the view-model is a `Counter` instance
- **THEN** `getComponentType` returns `Counter`

#### Scenario: Plain object [unit]
- **WHEN** `behavior.target` is missing and the view-model is a plain object
- **THEN** `getComponentType` returns `null` and `hasType` is false

### Requirement: Header actions on Aurelia 1
On Aurelia 1, Open in Sources and Open in editor SHALL be rendered in the inspector header and the More actions menu, with Alt+O and Alt+Shift+O, exactly as on Aurelia 2, whenever `hasType` is not false. Reveal in Elements SHALL keep working.

#### Scenario: Header [unit]
- **WHEN** the selected component is from an Aurelia 1 app with `hasType: true`
- **THEN** the header has "Elements", "Sources" and "Editor"

#### Scenario: Open in Sources [e2e]
- **WHEN** in real DevTools on the v1 fixture the user selects `counter` and presses Sources
- **THEN** the Sources panel opens `counter.js` at the `Counter` class

### Requirement: Hook source through profiler wrappers
`getLifecycleHookSource(componentKey, hook)` SHALL return the user's original function when a profiler wrapper is installed on that hook, and SHALL accept the router hook names `canLoad`, `loading`, `loaded`, `canUnload` and `unloading` for Aurelia 2 components.

#### Scenario: While recording [unit]
- **WHEN** profiling has wrapped `Base.prototype.binding` and the source of `binding` is asked for a `Child`
- **THEN** the original `Base.prototype.binding` is returned

#### Scenario: Router hook in Sources [e2e]
- **WHEN** the user opens `loading` of `user-detail` in Sources from the inspector while the Profiler records
- **THEN** Sources shows `user-detail.ts`

### Requirement: Editor answer is checked
For http(s) editor URLs the extension SHALL send the request without a referrer and without credentials, read the status and report "Opened <file>:<line> in <IDE>" only for a 2xx answer.

#### Scenario: Refused [unit]
- **WHEN** the IDE answers 404 to the file request
- **THEN** no message starts with "Opened" and the path `C:/dev/app/src/user-card.ts:12:3` is copied

#### Scenario: No referrer [unit]
- **WHEN** Open in editor runs with the JetBrains preset
- **THEN** the fetch has `referrerPolicy: 'no-referrer'` and `credentials: 'omit'`

### Requirement: JetBrains link when the IDE has no open-file service
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404, for a file inside the project root, Open in editor SHALL hand `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` to the custom-scheme opener and announce it with the project name and both causes if it does not open (project root, or the "IDE Remote Control" plugin on 2026 IDEs).

#### Scenario: WebStorm 2026.3 [unit]
- **GIVEN** the project root `C:/dev/app`, `/api/about` answers 200 with `productName` "WebStorm" and `/api/file` answers 404
- **WHEN** Open in editor runs for `src/a.ts` line 12, column 3
- **THEN** the stubbed opener receives one `jetbrains://web-storm/navigate/reference?project=app&path=src/a.ts:11:2` link (the tag `idea` for IntelliJ IDEA and unknown IDEs), `window.open` is not called, and the message is "WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link for the project "app". If it does not open, set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied."

#### Scenario: Plugin installed [unit]
- **GIVEN** `/api/about` and `/api/file` both answer 200
- **WHEN** Open in editor runs
- **THEN** the opener is not called and the message starts with "Opened"

#### Scenario: Stub IDE without the service [e2e]
- **GIVEN** a stub server answers `/api/about` with 200 and `/api/file` with 404, and the panel's custom-scheme opener is a recording stub
- **WHEN** the user presses Open in editor for `counter` on the v1 fixture and for `user-card` on the v2 fixture
- **THEN** the stub recorded one `jetbrains://web-storm/navigate/reference?project=fixture&path=src/components/<name>.<js|ts>:<line>:<column>` link, `window.open` was not called and the inspector announces the link message naming the project "fixture"

#### Scenario: Detected dev-server root [unit]
- **GIVEN** no saved root and the detected root `C:/dev/WebstormProjects/AureliaDevTools/e2e/fixtures/aurelia-app`
- **WHEN** the IDE has no open-file service and the link cannot be handed over
- **THEN** the opener received `project=aurelia-app` and the message names the project "aurelia-app" and tells to set the project root to the folder the IDE has open

### Requirement: No open-file service and no link
When a JetBrains IDE answers `/api/about` with 2xx and the file request with 403 or 404 and the opener fails, the message SHALL say that the IDE has no open-file service for the browser, that the link for the named project could not be opened, and name both causes (project root, "IDE Remote Control" plugin on 2026 IDEs), and SHALL NOT say "could not find". A file outside the project root never reaches the IDE: the existing outside-the-project-folder message is shown before any request.

#### Scenario: Outside the root [unit]
- **GIVEN** the file is `C:/other/b.ts` outside the root `C:/dev/app`
- **WHEN** Open in editor runs
- **THEN** nothing is fetched, the opener is not called and the message is "The file C:/other/b.ts is outside the project folder C:/dev/app. Check the project root in Settings."

#### Scenario: Opener fails [unit]
- **WHEN** `/api/about` answers 200 without a product name, `/api/file` answers 403 for a file inside the root `C:/dev/WebstormProjects/AureliaDevTools/e2e/fixtures/aurelia-app` and the opener returns false
- **THEN** the message is "Your JetBrains IDE has no open-file service for the browser and the jetbrains:// link for the project "aurelia-app" could not be opened. Set the project root in Settings to the folder your JetBrains IDE has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied."

### Requirement: JetBrains refusal names the setting
When a JetBrains IDE refuses the file request and its `/api/about` is refused too, the message SHALL read "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied." (the refused `/api/about` gives no product name).

#### Scenario: WebStorm [unit]
- **GIVEN** WebStorm refuses unsigned requests, so `/api/about` and the file request both answer 404
- **WHEN** Open in editor runs
- **THEN** the message is "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied."

#### Scenario: Stub IDE [e2e]
- **GIVEN** a local stub server on a test port answers 404 on `/api/about` and on `/api/file`
- **WHEN** the user presses Open in editor with a Custom URL `http://127.0.0.1:<port>/api/file/{path}:{line}:{column}` for that port
- **THEN** the inspector shows the refusal message

### Requirement: No IDE answer
When the JetBrains request gets no answer within 3 s the message SHALL read "No JetBrains IDE answers on port <port>. Start the IDE, or choose another IDE in Settings. The path is copied." followed by "<IDE> answers on port <p>." for each other port from 63342 to 63352 whose `/api/about` answers, at most 3.

#### Scenario: RustRover on the next port [unit]
- **GIVEN** nothing answers on 63342 and RustRover answers `/api/about` on 63343
- **WHEN** Open in editor runs
- **THEN** the message is "No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied. RustRover answers on port 63343."

### Requirement: JetBrains hint in Settings
With the JetBrains preset chosen, Settings SHALL show under the editor fields "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342."

#### Scenario: Hint [unit]
- **WHEN** the editor preset is JetBrains IDEs
- **THEN** the hint text is shown and it is not shown for VS Code

### Requirement: Open a lifecycle hook class method
Open in Sources and Open in editor on a lifecycle hook class sub-row SHALL open that class's hook method, found through the class entry's instance, by the same lookup and messages as a component's own hook.

#### Scenario: Class source [unit]
- **WHEN** `lifecycleHookSource(controller, 'loading', 0)` runs for a controller whose first `loading` entry is `AuditHooks`
- **THEN** it returns `AuditHooks`' `loading` method

#### Scenario: Open in Sources [e2e]
- **WHEN** the user presses Open in Sources on the `AuditHooks.loading()` sub-row of `user-detail` on the v2 fixture
- **THEN** Sources opens `audit-hooks.ts`

### Requirement: Open the component template
The More menu SHALL offer **Open template in editor**, and Definition a **Template** row with its actions at its right end, when the template file is found among the source-map sources; both open it at line 1. **Open template in Sources** (entry and row action) SHALL be offered only when DevTools has the template's original HTML. The lookup SHALL run at most once per selected component, only once More actions or Definition opens, never for a custom attribute.

#### Scenario: Hidden without a template [unit]
- **WHEN** the template lookup for the selected component finds nothing
- **THEN** neither entry and no Template row is rendered

#### Scenario: Compiled module only [unit]
- **WHEN** the page's only resource at the template URL is a JS module (`export const template = …`, `CustomElement.define`)
- **THEN** no Open template in Sources entry or row action is rendered and Open template in editor is

#### Scenario: Open template in Sources [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 2 fixture (either build) and opens More actions
- **THEN** Open template in Sources is offered only if Sources would show HTML, and when offered Sources shows a document starting with `<div class="user-card`

#### Scenario: Open template in editor [e2e]
- **WHEN** the user presses Open template in editor for `user-card` on the Aurelia 2 production build
- **THEN** the editor link is built for `src/components/user-card.html` at line 1

#### Scenario: Aurelia 1 webpack build [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 1 fixture, whose webpack source maps hold no view file
- **THEN** no template entry is shown

### Requirement: Template lookup
The template SHALL be the `.html` source next to the located class file, else the one source named `<component-name>.html`; the Aurelia Vite plugin's build name `<name>.$au.ts` SHALL count as that `.html` file for the editor, which opens the `.html` path. Sources SHALL get a template URL only when the resource there is not a JS module. No other path SHALL be guessed.

#### Scenario: Aurelia 2 sibling [unit]
- **WHEN** the sources hold `src/components/user-card.ts` and `src/components/user-card.html` and the class was located in the first
- **THEN** the template is `src/components/user-card.html`

#### Scenario: Vite build name [unit]
- **WHEN** the sources hold `src/components/user-card.$au.ts` next to the located `src/components/user-card.ts`
- **THEN** the editor gets `src/components/user-card.html`, and Sources gets no URL while DevTools holds the compiled module at `user-card.$au.ts`

#### Scenario: Ambiguous name [unit]
- **WHEN** two sources are named `user-card.html` and no class file was located
- **THEN** no template is found

### Requirement: Index source maps
Source resolution SHALL read index maps (`sections`) by offsetting each section's mappings and sources, and SHALL fetch a section's `url` once per page.

#### Scenario: Two sections [unit]
- **WHEN** an index map has two sections at line offsets 0 and 40 with different sources
- **THEN** a position on line 2 maps into the first section's source and one on line 45 into the second's

#### Scenario: Section url fetched once [unit]
- **WHEN** a section names `url: "part.js.map"` and two positions in it are located
- **THEN** `part.js.map` is fetched once and both positions map

#### Scenario: Index-mapped function [e2e]
- **WHEN** on the v2 fixture the user chooses Open in editor for a function from the index-mapped script (test URL template)
- **THEN** the opened URL names its original source file

### Requirement: Source map from the response header
When a script has no `sourceMappingURL` comment, source resolution SHALL use its `SourceMap` or `X-SourceMap` response header, requesting the script at most once per page and not at all while a comment exists.

#### Scenario: SourceMap header [unit]
- **WHEN** `app.js` has no comment and its response carries `SourceMap: app.js.map`, or only `X-SourceMap: app.js.map`
- **THEN** `app.js.map` is loaded and the position maps

#### Scenario: No request while a comment exists [unit]
- **WHEN** `app.js` from `getResources` has a `sourceMappingURL` comment
- **THEN** the script itself is not requested

### Requirement: Inline script sources
Source resolution SHALL find code in the inline `<script>` blocks of the inspected document at its line and column in the HTML, and SHALL map it through a `sourceMappingURL` comment inside the block.

#### Scenario: Inline script block [unit]
- **WHEN** a function's text is in the second inline `<script>` of the document, starting on line 30, with an inline `sourceMappingURL` data URL
- **THEN** it is found at its line in the HTML and mapped through that map to its original file

#### Scenario: Inline script function [e2e]
- **WHEN** on the v2 fixture the user opens a stack site in the fixture's inline script
- **THEN** the original file of that inline script is opened, not the HTML page

### Requirement: Odd source maps keep navigation working
Source lookups SHALL skip map sources that are not strings and SHALL keep a source path that does not URI-decode as it is. A mapping segment with 2 or 3 fields SHALL map its column only and SHALL NOT change the original line of later segments.

#### Scenario: Null and percent sources [unit]
- **WHEN** a map's sources are `[null, 'src/50%.ts', 'src/user-card.ts']` and `byName('user-card')` runs
- **THEN** it returns one path, `src/user-card.ts`

#### Scenario: Short segment [unit]
- **WHEN** a map's mappings hold a 2-field segment on line 1 and a 4-field segment on line 2
- **THEN** the line 2 position maps to its original line, not `NaN`

### Requirement: Framework frames by package path
A stack frame SHALL count as framework code only when its URL is under `@aurelia/`, under an Aurelia 1 package's `dist/` or `src/` (`aurelia-<name>/` with an optional `@version`), under `node_modules` or `jspm_packages`, or in the extension. App code whose path merely contains `aurelia-` SHALL count as app code.

#### Scenario: App path named aurelia [unit]
- **WHEN** a stack's first frame is `https://example.test/aurelia-admin/assets/index.js:10:5`
- **THEN** `appFrameFirst` keeps it as the app frame

#### Scenario: Aurelia 1 and 2 packages [unit]
- **WHEN** frames are `/node_modules/aurelia-binding/dist/native-modules/aurelia-binding.js`, `https://cdn.test/aurelia-templating@1.11.1/dist/amd/aurelia-templating.js`, `/node_modules/.vite/deps/@aurelia_runtime.js`, `/@aurelia/runtime/dist/esm/index.mjs` and `/jspm_packages/npm/aurelia-binding@1.7.3/aurelia-binding.js`
- **THEN** each counts as framework code

### Requirement: Sources on other sites need no grant
Open in editor, Open template and Open in Sources SHALL find the original files on a page served from a host outside `host_permissions` with no optional host permission granted, because Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages. The extension SHALL NOT call `chrome.permissions.request`.

#### Scenario: Sources found on another host [e2e]
- **GIVEN** the fixtures are opened as `http://aurelia.test:<port>/` and `chrome.permissions.contains` answers `false` for `http://aurelia.test/*`
- **WHEN** Open in editor runs on the `attached` hook of the Aurelia 1 `message-log`, Open in editor and Open template run on the Aurelia 2 `user-card`, and Open in Sources runs on the `counter:changed` page subscriber in Messaging
- **THEN** the opened URLs name `src/components/message-log.js` (line 11), `src/components/user-card.ts` and `src/components/user-card.html`, and Sources shows `about-page.ts` at `onCounterChanged`, as on localhost

### Requirement: Custom-scheme editor links open through the inspected tab
Open in editor on every surface SHALL hand a link that is not `http(s)` to one shared custom-scheme opener, the inspected-tab update, that SHALL NOT change the page URL, leave a new tab behind or call `window.open`. A page's `beforeunload` guard runs first; this limit is recorded in the `editor-handoff-audit` design Results. Tests SHALL stub the opener, or run headless and dismiss the guard's dialog.

#### Scenario: No window.open [unit]
- **GIVEN** the Zed preset and a project root
- **WHEN** Open in editor runs for `user-card` and then for a second component
- **THEN** the stubbed custom-scheme opener receives two `zed://file/…` links, one per component, and `window.open` is never called

#### Scenario: VS Code the same way [unit]
- **WHEN** Open in editor runs with the VS Code preset
- **THEN** the opener receives a `vscode://file/…` link and `window.open` is never called

#### Scenario: Two opens in real DevTools [e2e]
- **GIVEN** the panel's custom-scheme opener is replaced by a recording stub and the Editor select is set to "Zed" through a real `change` event
- **WHEN** the user presses Open in editor for the first `user-card`, then selects the second component and presses Open in editor again
- **THEN** the stub recorded two `zed://file/…` links, the browser context has the same number of pages as before, and the inspector announces "Sent … to Zed" both times

#### Scenario: Page with a Leave site guard [e2e]
- **GIVEN** a fixture page with a `beforeunload` handler that calls `preventDefault`, one click on the page, the VS Code preset and the real (not stubbed) opener in headless Chrome
- **WHEN** the user presses Open in editor for `counter` on the v1 fixture and for `user-card` on the v2 fixture, once normally and once while the page is paused at a breakpoint and then resumed, and a DevTools link to an original file is opened with Link handling set to AureliaDevTools, and each dialog is dismissed
- **THEN** one `beforeunload` dialog is shown and the guard is called once, the page URL is unchanged, the browser context has the same number of pages 2 s later and the inspector announces "Sent … to VS Code"

### Requirement: Component class on an unbundled dev server
Open in editor for a component class SHALL find the class when the page is served by a Vite dev server (one script per module, inline source maps, `?t=` and `?import` query URLs), on every surface (panel, Elements pane, Sources pane), and SHALL NOT show "Could not find this code in the page's scripts" when the class text is in a served module.

#### Scenario: Vite dev server [e2e]
- **GIVEN** the v2 fixture served by a Vite dev server on port 4193 with a stand-in for `/__open-in-editor`, a project root set, and the panel's custom-scheme opener replaced by a recording stub
- **WHEN** the user presses Open in editor for `user-card` and then for `app`
- **THEN** the stub records one link containing `src/components/user-card.ts` and one containing `src/app.ts`, and the inspector announces "Opened" both times

#### Scenario: After a reload [e2e]
- **WHEN** the page is reloaded with DevTools open and Open in editor runs for `user-card` again
- **THEN** the stub records a link containing `src/components/user-card.ts`

#### Scenario: Measured dev-server shapes [unit]
- **GIVEN** the script list, resource types, module texts and inline map `sources` recorded from the dev server in the design Results
- **WHEN** the locator looks up the `user-card` class text
- **THEN** it returns `src/components/user-card.ts` with the class's line

### Requirement: Ambiguous function text falls back
When the function text of an Open in editor target is found more than once (twice in one script or in two scripts), the locator SHALL return no position, so the name fallback or the "Could not find this code in the page's scripts." message applies; it SHALL NOT open the first copy.

#### Scenario: Same hook text in two scripts [unit]
- **GIVEN** two scripts both contain `detaching() { this.sub.dispose(); }`
- **WHEN** `findFunction` is asked for that text
- **THEN** it returns `null`

#### Scenario: Twice in one script [unit]
- **WHEN** one script contains the text twice
- **THEN** `findFunction` returns `null`

### Requirement: A broken source-map reference stays local
A script whose `sourceMappingURL` cannot be read (a malformed `data:` URL or a reference `new URL` rejects) SHALL give "Could not load the source map for <script file>." for that script only; later lookups in other scripts on the same page SHALL keep working.

#### Scenario: Malformed reference [unit]
- **GIVEN** script A ends with a malformed base64 `data:` map reference, or with `//# sourceMappingURL=http://[bad`, and script B has a valid map
- **WHEN** components are looked up by name, a position in A is located, and names are looked up again
- **THEN** B's sources are found both times and A gives the load error naming its file

### Requirement: Decoded source maps stay compact
A decoded source map SHALL keep one `Int32Array` per generated line (four numbers per segment) and SHALL return the same original positions as before.

#### Scenario: Same lookups [unit]
- **WHEN** the existing source-map tests and a generated map with 2 million segments are decoded
- **THEN** every `originalPositionFor` answer is unchanged and each decoded line is an `Int32Array`

### Requirement: Open in Sources wording
Every place that names the action of opening code in DevTools Sources SHALL write it as "in Sources", with the DevTools panel name capitalised (see `devtools-panel` "Wording rules"; "Open in Sources", "Open template in Sources"). The nav-action button label "Sources", phrases that name the Sources panel and Chrome's own "Reveal in Sources panel" SHALL stay.

#### Scenario: Inspector menu [unit]
- **WHEN** the inspector's More menu is rendered for a component with a template file
- **THEN** it has the items "Open in Sources" and "Open template in Sources" and no text "in sources"

#### Scenario: No old phrase left [unit]
- **WHEN** a test scans every text file under `src/` and `docs/` except `docs/team/` and `docs/store/release-notes-2.0.0-rc.1.md` for `\b[Oo]pen(ed|s|ing)?\b(?:[^.\n]|\.(?=\S)){0,60}\bin sources\b`
- **THEN** there is no match

#### Scenario: Shortcut list parity [unit]
- **WHEN** the in-app shortcut list is compared with `shortcuts.adoc`
- **THEN** both read "Open in Sources" and the rows are equal

#### Scenario: Panel menu [e2e]
- **WHEN** a component is selected in the panel and its More menu is opened
- **THEN** the menu item reads "Open in Sources" and the nav button still reads "Sources"

### Requirement: Editor title names the program
The title of every Editor button SHALL name the program it opens, such as "Open the component class in JetBrains IDEs (Alt+Shift+O)". As long as the user has chosen no editor, it SHALL end with ". Change it in Settings > Editor." A custom URL and the Vite dev server, which picks the editor, read "your editor". An action that is unavailable SHALL keep its reason as the title.

#### Scenario: Nothing chosen [unit]
- **WHEN** no editor is stored and the default is JetBrains IDEs
- **THEN** the title names JetBrains IDEs and Settings > Editor

#### Scenario: Chosen [unit]
- **WHEN** the user chose VS Code
- **THEN** the title reads "Open the component class in VS Code (Alt+Shift+O)"

### Requirement: A shown line is a line of your file
A place in code shown as "<file>:<line>" (Published from, Dispatched from, Problems and its stack, Errors, creation frames) SHALL use the lookup that its click uses. Until the answer is there, and when a source map exists but cannot be read or does not hold the place, only the file name SHALL show. A file without a source map SHALL show its own line. Only rows on the screen, and warnings, SHALL ask, and one file SHALL be asked for once. A warning follows "A warning points at your code".

#### Scenario: Mapped line [unit]
- **WHEN** a site is line 73 of the generated `counter.ts` and line 23 of the original
- **THEN** the text is `counter.ts` first and then `counter.ts:23`, and never `counter.ts:73`

#### Scenario: Map not readable [unit]
- **WHEN** the source map of the file cannot be loaded
- **THEN** the text stays `counter.ts`

#### Scenario: No source map [unit]
- **WHEN** the file has no source map
- **THEN** the text is the file with its own line

#### Scenario: Line in Chrome [e2e]
- **WHEN** a message is published from `counter.ts` on both fixtures
- **THEN** the shown line is the line of the publish call in the source file

### Requirement: Framework frames fold by the original file
Once the original file of a stack frame is known, whether it is a framework frame SHALL be decided by that file.

#### Scenario: Frame of the framework in a bundle [unit]
- **WHEN** a frame of `app.js` maps to a file below `node_modules/aurelia-framework`
- **THEN** it folds with the other framework frames

### Requirement: Subscribers show the line of your file
In Messaging, a subscriber that is named by the place where it subscribed, the "Subscribed at" column and the title of its Sources button SHALL follow the requirement "A shown line is a line of your file".

#### Scenario: Arrow function [unit]
- **WHEN** an arrow function subscribed on line 41 of the generated `app.ts`, which is line 12 of the original
- **THEN** its name is `app.ts` first and then `app.ts:12`

### Requirement: A failed Editor click is visible in every tab
When Open in editor fails in the panel, the left of the status bar SHALL read "Could not open <file> in your editor: <reason>" until the next click, key or change of tab. A hand-over whose result is unknown SHALL stand there for 6 seconds. An "Opened …" result SHALL show nothing. A tab that shows the failure in a line of its own SHALL NOT show it twice. Below a 600 px panel width the message SHALL stand without the totals. Aurelia 1 and Aurelia 2.

#### Scenario: Wrong port [unit]
- **WHEN** no IDE answers and the user presses Editor for `counter.ts` in Problems
- **THEN** the status bar reads "Could not open counter.ts in your editor: …" with the reason, and the next click removes it

#### Scenario: Sent to VS Code [unit]
- **WHEN** Open in editor answers "Sent …"
- **THEN** the message stands in the status bar and is gone after 6 s

#### Scenario: Opened [unit]
- **WHEN** the IDE opened the file
- **THEN** the status bar is as before

#### Scenario: In Chrome [e2e]
- **WHEN** the editor setting names a port where nothing listens and Editor is pressed in the Timeline, on both fixtures
- **THEN** the sentence is visible

### Requirement: Open through the Vite dev server
With "Dev server (Vite)", Open in editor SHALL ask `<base>__open-in-editor?file=<path>:<line>:<column>` of the page's own origin and show "Sent <file>:<line> to the dev server. Nothing opened? Settings > Editor" for 6 seconds. Another status, an HTML page or no answer SHALL be a failure. Without a project folder the path SHALL be sent as served, without the base. It SHALL need no new permission: only `http://localhost` and `http://127.0.0.1` are asked.

#### Scenario: Sent [unit]
- **WHEN** `counter.ts` line 3 is opened and the server answers 200 with nothing
- **THEN** the request names the file with line and column and the sentence is shown

#### Scenario: Base path [unit]
- **WHEN** the client is `/app/@vite/client` and the file is served as `/app/src/a.ts`
- **THEN** the request goes to `/app/__open-in-editor` and names `src/a.ts`

#### Scenario: No Vite [unit]
- **WHEN** the entry is chosen and the page has no Vite client
- **THEN** no request is sent and the failure is "This page does not come from a Vite dev server."

#### Scenario: Another address [unit]
- **WHEN** the entry is chosen and Vite serves the page over `https`
- **THEN** no request is sent and the failure names the two addresses that can be asked

#### Scenario: Own server [e2e]
- **WHEN** a test server fakes the client and the address and the user presses Editor
- **THEN** that server receives file and line, and no program is started

### Requirement: One rule for the Vite dev server
Which editor counts when nobody chose one, how a served path becomes a file and how Vite is asked SHALL stand in one shared module, used by Open in editor and by DevTools links. Both SHALL send the same request for the same place.

#### Scenario: Same request [unit]
- **WHEN** `src/counter.ts` line 3 of a page with the base `/app/` is opened with Editor and with a DevTools link
- **THEN** both ask for the same address

#### Scenario: Same default [unit]
- **WHEN** nobody chose an editor
- **THEN** both take Vite on a page served by Vite on `localhost`, and JetBrains IDEs else

### Requirement: Code is looked for again after a reload
When the kept scripts do not lead Open in editor to the file of a class or function, the extension SHALL read the scripts of the page anew and look once more before it says that the code was not found. When that look fails too, on a loaded page, it SHALL NOT read them again for that code until a reload or another script. The class file that an agent asks for SHALL be found the same way. It SHALL NOT do so for places of a stack, the template of a selected component or a click that finds its code.

#### Scenario: Text of the first moment [unit]
- **WHEN** the first list of scripts gives a text without the class and the next one gives the served text
- **THEN** the first click finds the class

#### Scenario: Text of the source [unit]
- **WHEN** the first text holds the class but names no source map, and the next one is the served text
- **THEN** the first click finds the file

#### Scenario: Not there [unit]
- **WHEN** the class is in no script
- **THEN** the scripts are read once more and the sentence stays as it is

#### Scenario: Two clicks at once [unit]
- **WHEN** two clicks do not find their code in the kept scripts
- **THEN** the scripts are read once more for both

#### Scenario: Reload with Vite [e2e]
- **WHEN** the Vite page is reloaded once with DevTools open and Editor is pressed
- **THEN** the stub gets the file, without a second reload

#### Scenario: Second click without a source map [unit]
- **WHEN** the script of a class has no source map and *Editor* is clicked twice
- **THEN** the scripts are read once more at the first click and not at the second

#### Scenario: New script [unit]
- **WHEN** the page loads one more script after that
- **THEN** the next click reads the scripts once more

#### Scenario: Another class or a reloaded iframe [unit]
- **WHEN** the click is for another class, for one that a hot reload changed, or comes after only the selected iframe reloaded
- **THEN** the scripts are read once more

#### Scenario: Click while the page loads [unit]
- **WHEN** a look fails before the page is loaded
- **THEN** the next click reads the scripts once more
