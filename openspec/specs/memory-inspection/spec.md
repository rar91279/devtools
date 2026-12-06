# memory-inspection Specification

## Purpose

The page hook counts exactly what an Aurelia app keeps in memory (components, views, bindings, event aggregator and signal subscribers, DOM nodes under the app hosts, window and document listeners without the extension's own) and reports page memory only when Chrome measured it on a cross-origin isolated page.

## Requirements

### Requirement: Memory counts contract
The hook SHALL expose `getMemoryCounts(listeners?)` returning `MemoryCounts` with `takenAt`, `components`, `views`, `bindings`, `messageSubscribers`, `signalSubscribers`, `domNodes`, `listeners` and `pageMemory`, and `{ error }` instead of throwing. Fields it cannot count on the page SHALL be `null`.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `getMemoryCounts()` runs on a page with only an Aurelia 1 app
- **THEN** `components`, `views`, `bindings`, `messageSubscribers` and `signalSubscribers` are `null` and `domNodes` is a number

### Requirement: Exact Aurelia 2 counts
On Aurelia 2 the counts SHALL come from one walk of every app's controller tree: custom element controllers, synthetic views, bindings, event aggregator subscriptions, `ISignaler` listeners, and the elements under the app hosts including shadow roots. No instance SHALL be created by counting.

#### Scenario: One more card [unit]
- **WHEN** counts are taken before and after a `user-card` is added
- **THEN** `components` grows by 1

### Requirement: Listener counts without the extension's own
When the eval string passes `getEventListeners(window)` and `getEventListeners(document)`, `listeners` SHALL be the number of their entries minus the listeners the hook added (remembered by its listener helper) and minus the pre-hook's capture listener; without them it SHALL be `null`.

#### Scenario: Own listeners left out [unit]
- **WHEN** the passed results hold 9 hook listeners and 2 app listeners on window
- **THEN** `listeners` counts 2 for window

#### Scenario: Real DevTools [e2e]
- **WHEN** the page adds one `resize` listener on window between two snapshots
- **THEN** the Change of "Window and document listeners" is "+1"

### Requirement: Page memory only when measured
`measurePageMemory()` SHALL call `performance.measureUserAgentSpecificMemory()` only when `crossOriginIsolated` is true and report `measuring`, then `measured` with bytes or `failed` with the error, through `getMemoryCounts`. Otherwise `pageMemory` SHALL be `{ state: 'not-isolated' }`. `performance.memory` SHALL never be read.

#### Scenario: Not isolated [unit]
- **WHEN** `crossOriginIsolated` is false
- **THEN** `pageMemory` is `{ state: 'not-isolated' }` and no measurement starts
