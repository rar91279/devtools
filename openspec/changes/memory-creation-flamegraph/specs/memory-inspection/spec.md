## ADDED Requirements

### Requirement: Creation sampling in the hook
`startCreations()` SHALL count every Aurelia component, view, binding and subscription creation per kind and keep the trimmed JS stack of every 10th creation per kind, merged by kind and stack text with a count, until `stopCreations()`; `getCreations()` SHALL return the totals, the stacks, `capped` and the kinds whose creation point was not found. Aurelia 1 and Aurelia 2.

#### Scenario: Ten bindings sampled once [unit]
- **WHEN** recording is on and a component creates 20 bindings from one call site
- **THEN** `totals.binding` is 20 and one `binding` stack has `count` 2

#### Scenario: Aurelia 1 kinds [unit]
- **WHEN** recording is on in an Aurelia 1 fake app that composes a component with a view, bindings and a subscription
- **THEN** `totals` counts each kind and no kind is listed in `unavailable`

### Requirement: Creation sampling limits and idle cost
Before the first `startCreations()` no creation point SHALL be patched. `stopCreations()` SHALL restore every patch; a patch that another wrapper installed later still covers SHALL do one flag check and call the original. Sampling SHALL stop at 2000 distinct stacks or 20 000 samples and set `capped`, while totals keep counting; a stack SHALL keep at most 32 frames.

#### Scenario: Off is one check [unit]
- **WHEN** recording was started and stopped and 1000 bindings are added
- **THEN** no stack was captured, the totals are unchanged and every patched method is the original again

#### Scenario: Cap [unit]
- **WHEN** 2001 distinct stacks are sampled
- **THEN** `capped` is true, 2000 stacks are kept and totals still rise
