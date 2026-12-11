import { bindable } from 'aurelia';

// Reads user only inside an if on open, for Data flow's Goes to through a template controller that does not read the value
export class FlowCard {
  @bindable user: { name: string } | null = null;
  open = true;
}
