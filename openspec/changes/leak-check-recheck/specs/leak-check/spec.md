## ADDED Requirements

### Requirement: Recheck after a wait
When the last `collectLeakGarbage()` call of "Collection by allocation" returns a number above 0, the panel SHALL wait 1 s and then repeat the collection rounds once, in the same way, before it finishes the check. When a call returns 0, the panel SHALL finish without waiting.

#### Scenario: No wait when nothing is left [unit]
- **WHEN** `collectLeakGarbage()` returns 2 and then 0
- **THEN** it was called twice before `finishLeakCheck` and no wait happened

#### Scenario: Recheck after a wait [unit]
- **WHEN** `collectLeakGarbage()` returns 2 five times and then 0
- **THEN** the panel waited 1 s once, called it six times, and then called `finishLeakCheck`

#### Scenario: Route round trip under load [e2e]
- **WHEN** the Aurelia 1 route round trip of "Collection by allocation" runs ten times on each of 4 workers, five times
- **THEN** every run says "No leaks found. Everything the second round trip removed was freed."
