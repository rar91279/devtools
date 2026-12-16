## REMOVED Requirements

### Requirement: Container tree fits its rows
**Reason**: R52-1. The measure ran before the tree had rendered its rows, so the tree was cut and scrolled; a reliable measure needs another observer and a forced layout per measure for about two rows of height.
**Migration**: None; the stacked container tree uses the stored divider ratio or the default stacked share (40 %), like every split pane. Drag the divider to size it; the position is stored.
