## MODIFIED Requirements

### Requirement: Timeline control contract
The hook SHALL expose `configureTimeline(cfg)`, `getTimeline(sinceSeq?)` and `clearTimeline()` on the global hook object. All three SHALL return JSON-safe results. On failure they SHALL return `{ error: string }` instead of throwing. `configureTimeline` SHALL return the effective configuration after clamping and version checks, and SHALL ignore layer ids it does not know (such as the removed `lifecycle`).

#### Scenario: Configure returns effective config
- **WHEN** the UI calls `configureTimeline({ recording: true, layers: ['events','event-bus','lifecycle','navigation','errors'], bufferSize: 10 })` on a v2 page
- **THEN** the result is `{ recording: true, layers: ['events','event-bus','navigation','errors'], bufferSize: 50 }`, because `lifecycle` is unknown and the buffer size is clamped to the 50–5000 range

#### Scenario: Failure is returned, not thrown
- **WHEN** an internal error happens while installing a patch
- **THEN** `configureTimeline` returns `{ error: <message> }` and the reported `recording` state is unchanged

#### Scenario: Read current config without changing it
- **WHEN** the UI calls `configureTimeline()` with no argument
- **THEN** the current configuration is returned unchanged (default `{ recording: false, layers: [all four], bufferSize: 500 }`)

### Requirement: App roots from getAppRecords
The recorder SHALL take app roots from `getAppRecords()` in `src/hook/apps.ts`. It SHALL use only records with `version === 2`, with `record.aurelia.root.controller` as the root and `record.container` for `IEventAggregator`. It SHALL NOT read `pre.apps` or repeat the `$aurelia` DOM-scan fallback.

#### Scenario: App found without a pre-hook
- **GIVEN** `getAppRecords()` returns one `version: 2` record that came from the `$aurelia` DOM scan (no `pre.apps`), plus one v1 record `{ aurelia: null, container: null, host: null, version: 1 }`
- **WHEN** recording starts with the `event-bus` and `navigation` layers
- **THEN** `EventAggregator.prototype.publish` and `Controller.prototype.activate` are wrapped through the v2 record, and the v1 record is skipped without an error

### Requirement: Aurelia 1 supports Event bus, Navigation and Errors
On a v1 page, `configureTimeline` SHALL record only the `event-bus`, `navigation` and `errors` layers, and SHALL drop the other layers from the effective `layers` it returns. Event bus rows come from the same `publish` patch, applied to the `aurelia-event-aggregator` instance found by shape in the v1 container; the v1 router's `router:navigation:*` publishes are Event bus rows.

#### Scenario: v1 configure
- **WHEN** `configureTimeline({ recording: true, layers: [all four], bufferSize: 500 })` is called on a v1 page
- **THEN** the result's `layers` is `['event-bus', 'navigation', 'errors']`

## ADDED Requirements

### Requirement: Record from startup flag
When `window.__AURELIA_DEVTOOLS_RECORD_ON_START__` holds `{ layers, bufferSize }` at install, the hook SHALL delete it, start recording those layers with that buffer size and start message recording. Unknown layers SHALL be ignored. Running the hook source twice SHALL install once.

#### Scenario: Armed install (unit)
- **GIVEN** the flag `{ layers: ['lifecycle', 'errors'], bufferSize: 800 }`
- **WHEN** the hook installs
- **THEN** `getTimeline().config` is `{ recording: true, layers: ['errors'], bufferSize: 800 }`, the message log records and the flag is gone

### Requirement: Startup controller trap
With the record-on-start flag, on Aurelia 2 the hook SHALL catch the first custom-element controller through temporary `$au` and `$aurelia` setters on `Node.prototype` and patch `activate`/`deactivate` and the root event aggregator's `publish` from it, then remove both setters; it SHALL also remove them on `au-started` or `aurelia-composed`, and attach the stores then. Without the flag nothing SHALL be trapped.

#### Scenario: First activate of an app that starts after install (unit)
- **WHEN** an armed hook is installed, then a host gets `$au`, its ref gets the root controller, the host gets `$aurelia` and the controller activates
- **THEN** `Controller.prototype.activate` is wrapped and the setters are gone

### Requirement: Reload and record injection
The debug host's `reloadAndRecord(config)` SHALL call `inspectedWindow.reload({ injectedScript })` with, in the top frame only, the flag, the pre-hook source and the hook source, and SHALL not reload when either source cannot be read. The pre-hook copy SHALL return at once when the pre-hook content script already ran.

#### Scenario: Reload and record (CDP e2e)
- **WHEN** Reload and record is used on the v2 fixture at `/users/2`
- **THEN** without pressing Record the Timeline shows the first `navigation-start` and `navigation-end` rows, no `page load` row, and the Store's first row is not `@attached`; on the v1 fixture it shows the `page load /` row

## REMOVED Requirements

### Requirement: Lifecycle layer rows
**Reason**: Activation durations live in the Profiler only (user decision 2026-12-06); the Timeline links to it with "Show in Profiler".
**Migration**: Stored layer settings drop `lifecycle` on load; use the Profiler's waterfall.

### Requirement: Record from startup
**Reason**: Split into "Record from startup flag", "Startup controller trap" and "Reload and record injection" without the Lifecycle rows.
**Migration**: None.
