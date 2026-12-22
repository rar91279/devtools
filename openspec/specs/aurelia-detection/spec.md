# aurelia-detection Specification

## Purpose

Decides whether a page runs Aurelia 1 or 2, and reports it to the toolbar icon, the popup and the DevTools detection reply from signals that exist in production builds.

## Requirements

### Requirement: Detection does not use au-started attribute selectors
Detection code in the detector, the content script and the DevTools page SHALL NOT query for an `au-started` attribute, because Aurelia 2 only fires an `au-started` event and never sets that attribute.

#### Scenario: Source contains no attribute selector
- **WHEN** `src/detector`, `src/contentscript` and `src/devtools` are searched for `[au-started]` and `*[au-started]`
- **THEN** there are no matches

### Requirement: Toolbar icon reflects Aurelia 2 detection with DevTools closed
When an Aurelia 2 app starts on a page, the extension SHALL switch that tab's toolbar icon to the coloured icon and its popup to the v2 popup, without DevTools being opened. This SHALL also work when the app sets `refs.hideProp = true` and in minified production builds.

#### Scenario: Fixture turns the icon colour
- **WHEN** the production-built fixture is loaded and no DevTools window is open
- **THEN** within 5 seconds the extension service worker reports `chrome.action.getPopup({ tabId })` ending in `popups/enabled-v2.html` for that tab

#### Scenario: hideProp fixture turns the icon colour
- **WHEN** the fixture is loaded with `?hideProp`
- **THEN** the tab's popup is `popups/enabled-v2.html`, and the page-world `__AURELIA_DEVTOOLS_DETECTED_VERSION__` is 2

#### Scenario: Non-Aurelia page stays grey
- **WHEN** `about:blank` or a page without Aurelia is loaded
- **THEN** the tab's popup stays `popups/missing.html`, and `__AURELIA_DEVTOOLS_DETECTED_VERSION__` is null or undefined

### Requirement: Detection globals live in the page world
The detected version and detection state (`__AURELIA_DEVTOOLS_DETECTED_VERSION__`, `__AURELIA_DEVTOOLS_DETECTION_STATE__`) SHALL be readable from the page's MAIN world, which is where DevTools evaluations and `page.evaluate` run. These two SHALL be the only detection globals: the extension SHALL NOT write or read `__AURELIA_DEVTOOLS_VERSION__`. Readers SHALL take the hook's `version` first and `__AURELIA_DEVTOOLS_DETECTED_VERSION__` before the hook exists.

#### Scenario: Version readable via page.evaluate
- **WHEN** the fixture app has started
- **THEN** `page.evaluate(() => window.__AURELIA_DEVTOOLS_DETECTED_VERSION__)` returns 2 and the detection state is `detected`

#### Scenario: No third version global
- **WHEN** the fixture app has started and DevTools with the Aurelia panel is open
- **THEN** `page.evaluate(() => '__AURELIA_DEVTOOLS_VERSION__' in window)` returns false

### Requirement: Late-starting apps are detected without reload
An app that starts after page load, for example from lazy boot or a micro-frontend, SHALL be detected when its `au-started` event fires, with no reload and no DevTools action.

#### Scenario: Delayed start
- **WHEN** the fixture is loaded with `?delayStart=2000`, so `main.ts` waits two seconds after load before calling `start()`
- **THEN** the detection state changes from `not-found` (or `checking`) to `detected` with version 2, and the toolbar popup becomes `popups/enabled-v2.html`

### Requirement: Isolated-world fallback defers to the pre-hook
The detector's isolated-world `au-started`/`aurelia-composed` fallback listeners SHALL act only when no pre-hook message (`ready`, `detected` or `disabled`) has been received in that frame, because the isolated world cannot read the page's global opt-out flags.

#### Scenario: Global opt-out keeps the icon grey
- **WHEN** the fixture is loaded with `?optout=global` and the app starts
- **THEN** the tab's popup stays `popups/missing.html` and no `aureliaDetected` runtime message is sent

#### Scenario: Fallback without the pre-hook
- **WHEN** no pre-hook message was received and an `au-started` event reaches `window`
- **THEN** the detector sends one `aureliaDetected` runtime message with version 2

### Requirement: Detection reply reports pre-hook presence and early events
The DevTools detection reply SHALL include `state`, `version` (1, 2 or null), `hasPreHook` (true when the hook global carries the pre-hook marker) and `earlyEvents` with `count` and `dropped`. All fields SHALL be plain JSON.

#### Scenario: Reply on the fixture
- **WHEN** the detection reply is evaluated on the started fixture
- **THEN** it equals `{ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: n, dropped: 0 } }` with `n >= 1`

#### Scenario: Reply without pre-hook
- **WHEN** the hook global is absent or lacks the pre-hook marker, and the page is not opted out
- **THEN** `hasPreHook` is false and `earlyEvents` is `{ count: 0, dropped: 0 }`

#### Scenario: Reply on an opted-out page
- **WHEN** the page opted out
- **THEN** `state` is `disabled`, `version` is null, and `hasPreHook` is false

### Requirement: v2 popup no longer asks for a reload
The Aurelia 2 popup SHALL NOT tell the user to reload the page.

#### Scenario: Popup copy
- **WHEN** `popups/enabled-v2.html` is opened
- **THEN** its text does not contain "reload"

### Requirement: App that starts after the pre-hook stood down
An app that starts after the pre-hook stood down (3 s after load on a page where nothing was seen) SHALL still be detected and inspectable with DevTools open; its Store SHALL work without time travel.

#### Scenario: Start after 5 seconds [e2e]
- **WHEN** the Aurelia 2 fixture is loaded with `?delayStart=5000` and DevTools open
- **THEN** the Components tree lists `user-card` and the Store tab shows "Time travel is off: this store does not keep past states."

### Requirement: Compat run against new Aurelia 2 releases
A separate command, `AURELIA_TAG=<npm dist-tag or version> bun x playwright test --config=e2e/compat/playwright.config.ts` (default `latest`), SHALL install that Aurelia 2 release into `e2e/fixtures/aurelia-app-compat`, build the v2 fixture's sources with it and run a smoke set: tree, inspector edit, Timeline navigation, Store action, Profiler activity, Warnings layer. The default e2e run SHALL NOT include it or use the network.

#### Scenario: Smoke set [e2e, compat]
- **WHEN** the compat command runs with `AURELIA_TAG=latest`
- **THEN** the tree lists `user-card` and editing `users[0].name` changes the first card

#### Scenario: Unknown tag [compat]
- **WHEN** the command runs with a tag npm does not have, such as `next` (the newest `aurelia` builds are tagged `dev`)
- **THEN** it stops before installing and lists npm's tags with their versions

### Requirement: Detection only from the inspected tab
The devtools page SHALL accept an Aurelia detection message only when it comes from the top frame of the inspected tab (`sender.tab.id` equals `chrome.devtools.inspectedWindow.tabId`).

#### Scenario: Other tab reports Aurelia [unit]
- **WHEN** a detection message with `version: 2` arrives from a tab whose id is not the inspected tab's
- **THEN** no eval runs and the detection state is unchanged

### Requirement: Detected version is a number in the eval
The devtools page SHALL write the detected version into the inspected page as `1`, `2` or `null`, never as text taken from the message.

#### Scenario: Version with code [unit]
- **WHEN** a detection message from the inspected tab carries `version: '2;alert(1)'`
- **THEN** the evaluated expression sets the version to `null` and contains no `alert`

### Requirement: Hydrated apps are found
When no Aurelia 2 app started through `start()` on the page, the hook's app list SHALL also hold each element whose custom-element controller (`$au`) has no parent and is hosted on that element, as made by `Aurelia.hydrate()`, which sets no `$aurelia` and fires no `au-started`. Such an app SHALL show in the Components tree, the Overview and `getApps` like a started one. Aurelia 1 has no `hydrate()`: not supported in this version.

#### Scenario: Root without start [unit]
- **WHEN** the page has an element whose `$au` controller has no parent, no `$aurelia`, and the pre-hook has no app
- **THEN** `getAppRecords` returns one version 2 record with that host and `aurelia.root.controller` the controller

#### Scenario: Child controllers are not apps [unit]
- **WHEN** that root has child custom elements with their own `$au`
- **THEN** no record is added for them

#### Scenario: Hydrated fixture in Chrome [e2e]
- **WHEN** DevTools opens on the fixture's `hydrate.html`
- **THEN** the Aurelia panel is detected as Aurelia 2 and the Components tree shows `ssr-app` with `ssr-child`, and editing `count` in the inspector changes the page text

### Requirement: Measured detection time
An opt-in measurement (`RELIABILITY_MEASURE=1`) SHALL report, on each fixture that supports a delayed start, the time from the app's start to the first Components tree row in the panel on a `?delayStart=5000` page. The bar SHALL be at most 1,000 ms.

#### Scenario: Detection run [e2e]
- **WHEN** QA runs the measurement on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** it prints the detection time per fixture and fails one over 1,000 ms

### Requirement: Measured idle cost
The same measurement SHALL report, with DevTools open on an idle app, the script time per minute of the panel, the Elements pane and the page hook, and the panel's JS heap growth over 5 minutes. The bars SHALL be 300 ms, 100 ms and 50 ms of script per minute and 2 MB of heap growth. QA SHALL run it in a round that changes detection, the stream or the panel's polling, and record the numbers.

#### Scenario: Idle run [e2e]
- **WHEN** QA runs the measurement on both fixtures
- **THEN** it prints the three script times per minute and the heap growth, and fails a measure over its bar

### Requirement: Detection follows the app start
When an app starts after the panel, the Elements pane or the Sources pane is open, the surface SHALL read the detection state as soon as the start reaches it, not only on its 2 s poll. Aurelia 1 and Aurelia 2.

#### Scenario: Late start [unit]
- **GIVEN** the panel shows "checking"
- **WHEN** an `app-started` event arrives (Aurelia 1 sends none; there the first `tree-changed` event does the same)
- **THEN** the shell reads the detection state at once and shows the app as detected

#### Scenario: Late start in Chrome [e2e]
- **WHEN** QA runs `RELIABILITY_MEASURE=1` on the Aurelia 2 fixture with `?delayStart=5000`
- **THEN** the first Components row comes at most 1,000 ms after the start
