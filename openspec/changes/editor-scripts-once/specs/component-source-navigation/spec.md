## MODIFIED Requirements

### Requirement: Code is looked for again after a reload
When the kept scripts do not lead Open in editor to the file of a class or function, the extension SHALL read the scripts of the page anew and look once more before it says that the code was not found. When that look fails too, on a loaded page, it SHALL NOT read them again for that code until a reload or another script. The class file that an agent asks for SHALL be found the same way. It SHALL NOT do so for places of a stack, the template of a selected component or a click that finds its code.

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

#### Scenario: Second click without a source map [unit]
- **WHEN** the script of a class has no source map and *Editor* is clicked twice
- **THEN** the scripts are read once more at the first click and not at the second

#### Scenario: New script [unit]
- **WHEN** the page loads one more script after that
- **THEN** the next click reads the scripts once more

#### Scenario: Another class or a reloaded iframe [unit]
- **WHEN** the click is for another class, for one that a hot reload changed, or comes after only the selected iframe reloaded
- **THEN** the scripts are read once more

#### Scenario: Click while the page loads [unit]
- **WHEN** a look fails before the page is loaded
- **THEN** the next click reads the scripts once more
