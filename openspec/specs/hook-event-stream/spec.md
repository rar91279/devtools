# hook-event-stream Specification

## Purpose

Pushes `HookEvent`s from the page hook to the DevTools UI in batches, only while streaming is on, and only to the DevTools of the inspected tab.

## Requirements

### Requirement: Events are pushed in batches
While streaming is on, the hook SHALL post emitted events with `window.postMessage` as a `HookBatchMessage` (`source: 'aurelia-devtools-hook'`, `v: 1`, `events`, `dropped`). A batch SHALL be posted at most 100 ms after its first event, or as soon as 50 events are queued. Each event SHALL carry a `seq` that increases by 1 and is never reset.

#### Scenario: Time-based flush
- **WHEN** streaming is on and one event is emitted
- **THEN** exactly one batch containing that event is posted 100 ms later (fake timers), and none before

#### Scenario: Size-based flush
- **WHEN** streaming is on and 50 events are emitted within 10 ms
- **THEN** one batch with 50 events is posted without waiting for the timer

### Requirement: Queue is capped and drops are counted
The hook SHALL queue at most 500 unposted events. Above that, the oldest event SHALL be dropped and counted, and the next posted batch SHALL report the count in `dropped`, after which the count resets to 0. A batch that reports drops and has no `tree-changed` event SHALL count as a tree change in the UI, because the dropped events may have held one.

#### Scenario: Overflow
- **WHEN** streaming is on and 501 events are emitted before a flush can run
- **THEN** the oldest event is not posted and the first posted batch has `dropped: 1`

#### Scenario: Dropped tree change [unit]
- **WHEN** a batch with `dropped: 3` and only timeline events arrives
- **THEN** the tree listeners are told once

### Requirement: Nothing is posted while streaming is off
`setStreaming(false)` SHALL clear the queue and the flush timer. While streaming is off, `emit` SHALL neither queue nor post.

#### Scenario: Streaming off
- **WHEN** streaming is off and events are emitted
- **THEN** no `message` with `source: 'aurelia-devtools-hook'` is posted to the window, and turning streaming on later posts none of them

### Requirement: Content script forwards batches unchanged
The content script SHALL forward each window message from the same window whose `data.source` is `aurelia-devtools-hook`, `data.v` is `1` and `data.events` is an array as `chrome.runtime.sendMessage({ type: 'au-devtools:events', batch })` with the batch unchanged, and SHALL ignore every other message.

#### Scenario: Valid batch forwarded
- **WHEN** the page posts a `HookBatchMessage`
- **THEN** `chrome.runtime.sendMessage` is called once with `type: 'au-devtools:events'` and the same batch

#### Scenario: Foreign message ignored
- **WHEN** the page posts a message with another `source` or another `v`
- **THEN** nothing is forwarded

### Requirement: UI accepts batches only from the inspected tab's top frame
`SidebarDebugHost` SHALL pass `au-devtools:events` batches to its consumer only when `sender.tab.id` equals `chrome.devtools.inspectedWindow.tabId` and the batch comes from the selected frame: with no iframe selected, `sender.frameId` is `0`; with an iframe selected, `sender.url` without its hash equals the selected frame URL without its hash, or `sender.frameId` equals the frame id of an earlier accepted batch (`iframe-apps`).

#### Scenario: Other tab dropped
- **WHEN** a batch arrives whose sender tab id differs from the inspected tab id
- **THEN** the consumer receives nothing

#### Scenario: Iframe dropped
- **WHEN** no iframe is selected or read and a batch arrives from the inspected tab with `frameId: 1`
- **THEN** the consumer receives nothing

#### Scenario: Selected iframe accepted
- **WHEN** the iframe `http://localhost:4173/` is selected and a batch arrives with `frameId: 3` and `url: 'http://localhost:4173/#/users'`
- **THEN** the consumer receives it, and a batch from `frameId: 0` is not passed as events

### Requirement: Selected frame follows its URL
An accepted batch from a selected iframe SHALL update the selected frame URL to `sender.url`, so evals keep finding the frame after pushState and hash changes inside it.

#### Scenario: Selected iframe navigated [unit]
- **WHEN** a batch from `frameId: 3` was accepted and the next one arrives from `frameId: 3` with `url: 'http://localhost:4173/users'`
- **THEN** the consumer receives it and evals target `http://localhost:4173/users`

### Requirement: Payload copies are bounded
`sanitizeForTransport` SHALL visit at most 2000 objects, arrays, Maps and Sets per call; past that budget each further one SHALL be copied as the string `[Too large]`. A shared, non-circular object reached by several paths SHALL count once per visit and SHALL NOT be marked `[Circular]`.

#### Scenario: Shared graph [unit]
- **WHEN** a graph of depth 5 where every level is one shared object with 30 keys pointing to a shared 50-item array is copied
- **THEN** the copy finishes in under 50 ms and holds `[Too large]` where the budget ran out

#### Scenario: Small payload unchanged [unit]
- **WHEN** `{ user: { name: 'Ann', tags: ['a', 'b'] } }` is copied
- **THEN** the copy equals the input

### Requirement: Payload copies are always transportable
`sanitizeForTransport` SHALL copy a symbol as its `String()` text, a BigInt as its digits followed by `n`, a Map as an object of its entries keyed by `String(key)` and a Set as an array of its values, both capped like objects and arrays. `serializePropertyValue` SHALL copy symbols and BigInts as the same text and keep the types `symbol` and `bigint`.

#### Scenario: Structured clone [unit]
- **WHEN** `structuredClone(sanitizeForTransport({ a: Symbol('id'), b: [10n], m: new Map([[1, 2]]), s: new Set(['x']) }))` runs
- **THEN** it does not throw and gives `{ a: 'Symbol(id)', b: ['10n'], m: { '1': 2 }, s: ['x'] }`

### Requirement: Flush survives a post error
When posting a batch throws, the stream SHALL count the batch's events as dropped and SHALL keep flushing the events still queued.

#### Scenario: Post throws once [unit]
- **WHEN** the first post throws and three more events are queued
- **THEN** a later batch is posted with the three events and reports the lost events as dropped

### Requirement: Connections from other tabs do not re-install the hook
The DevTools page SHALL re-run the hook install on a `chrome.runtime.onConnect` port only when `port.sender.tab.id` is the inspected tab. A port from another tab, or without a tab, SHALL cause no eval in the inspected page.

#### Scenario: Port from another tab [unit]
- **WHEN** a port connects whose `sender.tab.id` is not `chrome.devtools.inspectedWindow.tabId`
- **THEN** `chrome.devtools.inspectedWindow.eval` is not called

#### Scenario: Port from the inspected tab [unit]
- **WHEN** a port connects from an iframe of the inspected tab
- **THEN** the hook presence check runs in the active frames as before

### Requirement: Tree changes of the other frames the panel reads
From the other frames the panel reads (the top frame while an iframe is selected, and its expanded frame rows, matched by `sender.url` without its hash), `SidebarDebugHost` SHALL pass only that a tree changed, as `onFrameTreeChanged(frame)` (null for the top frame).

#### Scenario: Tree changes of the other read frames [unit]
- **WHEN** the panel has selected `http://localhost:4173/`, reads `http://localhost:4174/`, and batches with a `tree-changed` event arrive from `http://localhost:4174/#/x` and from `frameId: 0`
- **THEN** `onFrameTreeChanged` is called with `http://localhost:4174/` and with `null`, and `onHookEvents` is not called for them

### Requirement: Error values keep their cause
`sanitizeForTransport` SHALL copy an Error with its `cause`, when it has one, copied like any nested value (depth cap, `[Circular]`).

#### Scenario: Error value keeps its cause [unit]
- **WHEN** `sanitizeForTransport(new Error('a', { cause: new Error('b') }))` runs
- **THEN** the copy has `message` "a" and `cause.message` "b"
