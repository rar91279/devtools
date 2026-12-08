## MODIFIED Requirements

### Requirement: Request wrappers only while recording
The `fetch`, `XMLHttpRequest` and `HttpClient.fetch` wrappers, the `Response.prototype` body read wrappers and the observer SHALL be installed at Record and removed at Stop, each restored only while it still holds our wrapper; a wrapper kept by the app (captured `fetch`) SHALL do no work beyond one flag check.

#### Scenario: Restored [unit]
- **WHEN** recording stops
- **THEN** `window.fetch`, `XMLHttpRequest.prototype.send` and `Response.prototype.json` are the originals

## ADDED Requirements

### Requirement: Body read time
While profiling, a body read (`json`, `text`, `arrayBuffer`, `blob`, `formData`) on a recorded `fetch` or `HttpClient` response SHALL add `read: { start, end }` (call to settle) to the request, pass the page's result or error on unchanged, and end the request at the read if later. Unrecorded responses, reads after Stop and XHR SHALL add nothing. Saved profiles SHALL load with or without `read`.

#### Scenario: Read recorded [unit]
- **WHEN** a recorded fetch's response is read with `json()` that settles after `responseEnd`
- **THEN** the request has `read` with the call time as `start` and the settle time as `end`, and its span ends at `read.end`

#### Scenario: Not recorded [unit]
- **WHEN** a response from an unrecorded request is read, or a read happens after Stop
- **THEN** nothing is recorded

### Requirement: Activity waits for a body read
An activity SHALL stay open while a recorded body read is pending, up to its existing 30 s cut; a read that settles after the activity closed SHALL NOT be added.

#### Scenario: Activity waits for the read [unit]
- **WHEN** the activity's last hook ends while a recorded read is pending
- **THEN** the activity stays open until the read settles

#### Scenario: Never settles [unit]
- **WHEN** a recorded read never settles
- **THEN** the activity is cut at 30 s as before
