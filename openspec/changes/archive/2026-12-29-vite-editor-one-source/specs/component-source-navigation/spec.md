## ADDED Requirements

### Requirement: One rule for the Vite dev server
Which editor counts when nobody chose one, how a served path becomes a file and how Vite is asked SHALL stand in one shared module, used by Open in editor and by DevTools links. Both SHALL send the same request for the same place.

#### Scenario: Same request [unit]
- **WHEN** `src/counter.ts` line 3 of a page with the base `/app/` is opened with Editor and with a DevTools link
- **THEN** both ask for the same address

#### Scenario: Same default [unit]
- **WHEN** nobody chose an editor
- **THEN** both take Vite on a page served by Vite on `localhost`, and JetBrains IDEs else

### Requirement: Code is looked for again after a reload
When the kept scripts do not lead Open in editor to the file of a class or function, the extension SHALL read the scripts of the page anew and look once more before it says that the code was not found. The class file that an agent asks for SHALL be found the same way. It SHALL NOT do so for places of a stack, for the template of a selected component or for a click that finds its code.

#### Scenario: Text of the first moment [unit]
- **WHEN** the first list of scripts gives a text without the class and the next one gives the served text
- **THEN** the first click finds the class

#### Scenario: Text of the source [unit]
- **WHEN** the first text holds the class but names no source map, and the next one is the served text
- **THEN** the first click finds the file

#### Scenario: Not there [unit]
- **WHEN** the class is in no script
- **THEN** the scripts are read once more and the sentence stays as it is

#### Scenario: Two clicks at once [unit]
- **WHEN** two clicks do not find their code in the kept scripts
- **THEN** the scripts are read once more for both

#### Scenario: Reload with Vite [e2e]
- **WHEN** the Vite page is reloaded once with DevTools open and Editor is pressed
- **THEN** the stub gets the file, without a second reload
