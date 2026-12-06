## ADDED Requirements

### Requirement: Exact Aurelia 1 counts
On Aurelia 1 the counts SHALL come from one walk of every app's bound controller tree: custom element controllers, views of template controllers, `view.bindings`, the event aggregator's channel and class handlers, and the `BindingSignaler`'s signal bindings when one exists. No instance SHALL be created by counting.

#### Scenario: v1 counts [unit]
- **GIVEN** a v1 app with two bound custom elements, a `repeat` with 3 views, 10 bindings, 2 channel handlers, 1 class handler and 1 signal binding
- **WHEN** `getMemoryCounts()` runs
- **THEN** it returns `components` 2, `views` 3, `bindings` 10, `messageSubscribers` 3 and `signalSubscribers` 1

## MODIFIED Requirements

### Requirement: Memory counts contract
The hook SHALL expose `getMemoryCounts(listeners?)` returning `MemoryCounts` with `takenAt`, `components`, `views`, `bindings`, `messageSubscribers`, `signalSubscribers`, `domNodes`, `listeners` and `pageMemory`, and `{ error }` instead of throwing, on Aurelia 1 and Aurelia 2 pages. Fields it cannot count on the page SHALL be `null`.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `getMemoryCounts()` runs on a page with only an Aurelia 1 app
- **THEN** `components`, `views`, `bindings`, `messageSubscribers`, `signalSubscribers` and `domNodes` are numbers
