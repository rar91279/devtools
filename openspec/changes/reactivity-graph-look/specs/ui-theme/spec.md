## ADDED Requirements

### Requirement: Graph look
Graphs SHALL use the DevTools neutrals and `--graph-surface`, 1 px borders with the radius `--graph-radius`, at most four role colours, and the Aurelia magenta only for selection, focus and the lit chain, without gradients, glow or shadows. Text SHALL reach 4.5:1 and dots and arrows 3:1 in both themes; the thin border of a box may be weaker, because the dot and the word say the kind.

#### Scenario: Contrast [unit]
- **WHEN** the graph colours of both themes are read from the tokens
- **THEN** every text pair is at least 4.5:1 and every dot and arrow at least 3:1
