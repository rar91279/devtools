# memory-inspection Specification

## Purpose

The page hook counts exactly what an Aurelia app keeps in memory (components, views, bindings, event aggregator and signal subscribers, DOM nodes under the app hosts, window and document listeners without the extension's own) and reports page memory only when Chrome measured it on a cross-origin isolated page.

## Requirements

### Requirement: Memory counts contract
The hook SHALL expose `getMemoryCounts(listeners?)` returning `MemoryCounts` with `takenAt`, `components`, `componentNames` (custom elements on the page counted by name), `views`, `bindings`, `messageSubscribers`, `signalSubscribers`, `domNodes`, `listeners` and `pageMemory`, and `{ error }` instead of throwing, on Aurelia 1 and Aurelia 2 pages. Fields it cannot count on the page SHALL be `null`.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `getMemoryCounts()` runs on a page with only an Aurelia 1 app
- **THEN** `components`, `views`, `bindings`, `messageSubscribers`, `signalSubscribers` and `domNodes` are numbers

#### Scenario: Names [unit]
- **WHEN** the page shows an app with two `user-card` elements
- **THEN** `componentNames['user-card']` is 2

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

### Requirement: Exact Aurelia 1 counts
On Aurelia 1 the counts SHALL come from one walk of every app's bound controller tree: custom element controllers, views of template controllers, `view.bindings`, the event aggregator's channel and class handlers, and the `BindingSignaler`'s signal bindings when one exists. No instance SHALL be created by counting.

#### Scenario: v1 counts [unit]
- **GIVEN** a v1 app with two bound custom elements, a `repeat` with 3 views, 10 bindings, 2 channel handlers, 1 class handler and 1 signal binding
- **WHEN** `getMemoryCounts()` runs
- **THEN** it returns `components` 2, `views` 3, `bindings` 10, `messageSubscribers` 3 and `signalSubscribers` 1

### Requirement: Creation sampling in the hook
`startCreations()` SHALL count every Aurelia component, view, binding and subscription creation per kind and keep the trimmed JS stack of every creation, merged by kind and stack text with a count, until `stopCreations()`; `getCreations()` SHALL return the totals, the stacks, `capped` and the kinds whose creation point was not found. Aurelia 1 and Aurelia 2.

#### Scenario: Every binding kept [unit]
- **WHEN** recording is on and a component creates 20 bindings from one call site
- **THEN** `totals.binding` is 20 and one `binding` stack has `count` 20

#### Scenario: Every view kept [unit]
- **WHEN** recording is on and 4 views are created
- **THEN** `totals.view` is 4 and the `view` stacks' counts sum to 4

#### Scenario: Aurelia 1 kinds [unit]
- **WHEN** recording is on in an Aurelia 1 fake app that composes a component with a view, bindings and a subscription
- **THEN** `totals` counts each kind and no kind is listed in `unavailable`

### Requirement: Creation recording on demand
The three creation methods SHALL be part of the on-demand `build/hook-plugins.js`: the first start loads it, opening the Memory tab does not, a second evaluation keeps a running recording and closing DevTools stops it.

#### Scenario: Loaded by the first start [unit]
- **WHEN** the Memory tab asks whether a page records that lacks the on-demand script
- **THEN** the answer is off and the script is not loaded; Record creations then loads it once

#### Scenario: Second evaluation and DevTools close [unit]
- **WHEN** a recording runs and the script is evaluated again, then DevTools closes
- **THEN** the recording still runs after the evaluation, and after the close every patched method is the original again

### Requirement: Creation sampling limits and idle cost
Before the first `startCreations()` no creation point SHALL be patched. `stopCreations()` SHALL restore every patch; a patch that another wrapper installed later still covers SHALL do one flag check and call the original. Sampling SHALL stop at 2000 distinct stacks or 20 000 samples and set `capped`, while totals keep counting; a stack SHALL keep at most 32 frames.

#### Scenario: Off is one check [unit]
- **WHEN** recording was started and stopped and 1000 bindings are added
- **THEN** no stack was captured, the totals are unchanged and every patched method is the original again

#### Scenario: Cap [unit]
- **WHEN** 2001 distinct stacks are sampled
- **THEN** `capped` is true, 2000 stacks are kept and totals still rise
