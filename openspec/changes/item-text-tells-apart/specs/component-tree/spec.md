## ADDED Requirements

### Requirement: Item texts that tell nothing apart
When two or more items of one `repeat` have an item text and all of these texts are the same, the hook SHALL give none of them. The texts are compared as shown, after the cut to 20 characters. A single item SHALL keep its text, and an item whose text Hide values leaves out does not count. The panel and the agent tools SHALL both follow it. Aurelia 1 and Aurelia 2.

#### Scenario: Label first [unit]
- **WHEN** three `order-card` of a repeat start with "Type:"
- **THEN** none of them has an item text

#### Scenario: One differs [unit]
- **WHEN** two cards read "Open" and one reads "Paid"
- **THEN** all three keep their text

#### Scenario: One item [unit]
- **WHEN** the repeat has one item, also with two components in it
- **THEN** it keeps its text

#### Scenario: Two repeats [unit]
- **WHEN** one repeat has only "Type:" and another has names
- **THEN** only the texts of the first are left out
