## ADDED Requirements

### Requirement: Starred components
The inspector header SHALL offer a Star toggle (`aria-pressed`, "Star <name>" / "Unstar <name>") in the panel and the Elements pane; stars SHALL be kept per inspected origin and component name in the extension's local storage, at most 200; every tree row of a starred component SHALL carry a ★ badge with the word "starred".

#### Scenario: Toggle and badge [unit]
- **WHEN** the user presses Star on `user-card`
- **THEN** the button's `aria-pressed` is true, the store for the origin holds `user-card`, and `user-card` rows carry the starred badge

#### Scenario: Cap [unit]
- **WHEN** a 201st name is starred
- **THEN** the oldest name is dropped

#### Scenario: Stars survive reopening DevTools [e2e]
- **WHEN** the user stars `user-card` on either fixture, closes and reopens DevTools and searches `is:starred`
- **THEN** only `user-card` rows (and their ancestors) are shown

### Requirement: Components search qualifiers
The Components search SHALL read `is:starred`, `is:activating`, `has:errors`, `is:updated` and, outside regex mode, `-word` (exclude rows whose label or badge words match) as separate words, combined with the text search by AND, in one pass over the rows; an unknown `is:`/`has:` word SHALL show "Unknown filter <word>".

#### Scenario: Parser [unit]
- **WHEN** the search text is `is:starred -compose user`
- **THEN** the query has the qualifier `is:starred`, the exclusion `compose` and the text `user`

#### Scenario: Errors and updates [unit]
- **WHEN** the search is `has:errors`, then `is:updated`
- **THEN** only rows with an error badge, then only rows with an update count, match

#### Scenario: Exclusion keeps matching children [unit]
- **WHEN** the search is `-au-compose user`
- **THEN** `au-compose` rows are not matches but stay visible as ancestors of matching `user-card` rows

#### Scenario: Unknown qualifier [unit]
- **WHEN** the search is `is:foo`
- **THEN** "Unknown filter is:foo" is shown

#### Scenario: Errors in real DevTools [e2e]
- **WHEN** the user breaks `broken-widget` on the Aurelia 2 fixture and searches `has:errors`
- **THEN** the `broken-widget` row is a match
