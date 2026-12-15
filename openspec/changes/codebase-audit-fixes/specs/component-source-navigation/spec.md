## ADDED Requirements

### Requirement: Ambiguous function text falls back
When the function text of an Open in editor target is found more than once (twice in one script or in two scripts), the locator SHALL return no position, so the name fallback or the "Could not find this code in the page's scripts." message applies; it SHALL NOT open the first copy.

#### Scenario: Same hook text in two scripts [unit]
- **GIVEN** two scripts both contain `detaching() { this.sub.dispose(); }`
- **WHEN** `findFunction` is asked for that text
- **THEN** it returns `null`

#### Scenario: Twice in one script [unit]
- **WHEN** one script contains the text twice
- **THEN** `findFunction` returns `null`

### Requirement: A broken source-map reference stays local
A script whose `sourceMappingURL` cannot be read (a malformed `data:` URL or a reference `new URL` rejects) SHALL give "Could not load the source map for <script file>." for that script only; later lookups in other scripts on the same page SHALL keep working.

#### Scenario: Malformed reference [unit]
- **GIVEN** script A ends with a malformed base64 `data:` map reference, or with `//# sourceMappingURL=http://[bad`, and script B has a valid map
- **WHEN** components are looked up by name, a position in A is located, and names are looked up again
- **THEN** B's sources are found both times and A gives the load error naming its file

### Requirement: Decoded source maps stay compact
A decoded source map SHALL keep one `Int32Array` per generated line (four numbers per segment) and SHALL return the same original positions as before.

#### Scenario: Same lookups [unit]
- **WHEN** the existing source-map tests and a generated map with 2 million segments are decoded
- **THEN** every `originalPositionFor` answer is unchanged and each decoded line is an `Int32Array`
