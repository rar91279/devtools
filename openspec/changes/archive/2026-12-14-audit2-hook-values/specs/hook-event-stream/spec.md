## ADDED Requirements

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
