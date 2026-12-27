## MODIFIED Requirements

### Requirement: Keyboard shortcuts view
The "Keyboard shortcuts" link on the Settings page SHALL open a view with the heading "Keyboard shortcuts" (`h2`, `tabindex="-1"`), a "Back to Settings" button, and every shortcut from `src/shared/shortcuts.ts`, one table per area in the order the areas first appear (caption = area, columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when the tables and the rows of the Antora `shortcuts.adoc` differ.

#### Scenario: Link opens the view [unit]
- **WHEN** the user activates "Keyboard shortcuts" on the Settings page
- **THEN** the view shows the table "Any details with the button" with the row "Alt+Shift+O" / "Open in editor", and "Back to Settings" returns to Settings
