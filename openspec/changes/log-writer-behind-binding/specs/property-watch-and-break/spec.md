## ADDED Requirements

### Requirement: Log names the writer behind a binding
When a binding wrote a watched property on Aurelia 2 and the app code that changed the source of the binding is on the stack, the Console line SHALL read "<component>.<property>: <old> → <new> through a binding" and end with the frame of that code as in "Log names the line that wrote", the words before the place and before the hint of a pause. This holds over several bindings in a row. It is certain only when nothing but the calls of bindings stands between the change and the setter of the source. In a bundle that holds Aurelia and the app in one file, a plain function behind that setter is not certain either, because it can be Aurelia's own. When no such line is found, or it is not certain, the line SHALL have neither the words nor a place.

#### Scenario: Parent writes the source [e2e]
- **WHEN** `counter.value` is bound to `app.counter`, Log changes is on for `value`, and `App.increment` changes `counter`
- **THEN** the Console shows "counter.value: 3 → 4 through a binding" and below it "at App.increment (app.ts:<line>:<column>)"

#### Scenario: Same name in parent and child [unit]
- **WHEN** `value.bind="value"` and a method of the parent sets its `value`
- **THEN** the line names that method of the parent

#### Scenario: No app line [unit]
- **WHEN** the stack holds only framework frames behind the setter of the source
- **THEN** the line reads "<component>.<property>: <old> → <new>" and nothing more

#### Scenario: Callback in between [unit]
- **WHEN** a callback changes a list whose length is bound, and only a setter further out is on the stack
- **THEN** the line has neither the words nor a place

#### Scenario: A template sets the source in a bundle [unit]
- **WHEN** Aurelia and the app share one file and a field with `value.bind` sets the source
- **THEN** the line has neither the words nor a place

## MODIFIED Requirements

### Requirement: Log names the line that wrote
When the app code that set a watched property is on the stack, the Console line SHALL end with that frame below the values, "at <function> (<file>:<line>:<column>)", in the line of a pause before its hint. The writer is the first app frame behind the property's setter, only when that setter raised the change itself; for a value that came through a binding see "Log names the writer behind a binding". When it is not known (Aurelia 1, a getter, a write inside `batch`, an edit in the inspector), the line SHALL have no place.

#### Scenario: Write from app code [e2e]
- **WHEN** Log changes is on for `value` and `Counter.increment` sets it from 0 to 1, on the built fixture and on a Vite dev server
- **THEN** the Console shows "counter.value: 0 → 1", below it "at Counter.increment (counter.ts:<line>:<column>)", and the link opens the line `this.value++;` of `counter.ts`

#### Scenario: Getter [unit]
- **WHEN** a watched getter reports a change after its sources changed
- **THEN** the line has no place

#### Scenario: Aurelia 1 [e2e]
- **WHEN** a watched property changes on Aurelia 1
- **THEN** the line has no place
