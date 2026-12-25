## MODIFIED Requirements

### Requirement: Leak check contract
The hook SHALL expose `startLeakCheck()`, `nextLeakCheck()`, `finishLeakCheck(gc)`, `cancelLeakCheck()` and `getLeakCheckStatus()` on Aurelia 1 and Aurelia 2 pages, returning `{ step }` or a `LeakReport` and `{ error }` instead of throwing.

A check that an agent began SHALL report `agent: true`. The panel's Start SHALL then answer an `error` that says so, and its Cancel SHALL leave that check alone.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startLeakCheck()` runs on a page with only an Aurelia 1 app
- **THEN** it returns `{ step: 'first-trip' }`

#### Scenario: Agent's check [unit]
- **WHEN** an agent has begun a check and the panel calls `startLeakCheck()` or `cancelLeakCheck()`
- **THEN** the first returns an `error` and the agent's check goes on

### Requirement: Check guide words
Step 1 SHALL read "Go to the page you want to start from, for example Home."; step 2 "Now open the view you want to check and come back to where you started. This first round trip fills Aurelia's caches, so it does not count."; step 3 "Do the same round trip once more." An agent SHALL get the same texts with its next call.

#### Scenario: Step 2 [unit]
- **WHEN** the user presses "Check for leaks" and "Start"
- **THEN** step 2 reads the text above
