## ADDED Requirements

### Requirement: Large tree read is measured
The HOOK_MEASURE run SHALL report, on both fixtures at `?many=5000`, the median tree read time, the serialised tree size and the time until the Components tab shows its first rows. The tree read SHALL be called slow when the median is over 100 ms, the size over 2 MB or the first rows take over 1,000 ms.

#### Scenario: Bench [unit]
- **WHEN** `TREE_BENCH=1` and the bench mounts 5,000 components
- **THEN** it prints the median read time and serialised length; without `TREE_BENCH` it is skipped

#### Scenario: Chrome measure [e2e]
- **WHEN** HOOK_MEASURE runs on both fixtures at `?many=5000`
- **THEN** it logs the tree read median, the serialised size and the first-rows time
