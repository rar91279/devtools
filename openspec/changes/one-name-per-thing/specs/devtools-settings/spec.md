## ADDED Requirements

### Requirement: Track updates setting
Settings > General SHALL contain a "Track updates" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and the hint "Outlines a component on the page when it re-renders, counts updates in the tree and lists them under Updates. (Alt+U)". Toggling SHALL announce "Track updates on" or "Track updates off".

#### Scenario: Checkbox [unit]
- **WHEN** the Settings page is open in the panel
- **THEN** a checkbox named "Track updates" follows "Highlight on hover", unchecked, and checking it announces "Track updates on"

## REMOVED Requirements

### Requirement: Update highlight setting in the dialog
**Reason**: One feature had four names (H3); replaced by "Track updates setting".
**Migration**: Same pref key and default.
