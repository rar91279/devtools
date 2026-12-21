import { bindable } from 'aurelia';

// Reads user only inside an if on open, for Data flow's Goes to through a template controller that does not read the value
export class FlowCard {
  @bindable user: { name: string } | null = null;
  open = true;
  declare readonly state: string;
}

// Not configurable, so Aurelia 2 cannot observe it and dirty-checks the title binding: the Computed row's mark
Object.defineProperty(FlowCard.prototype, 'state', {
  get(this: FlowCard) {
    return this.open ? 'open' : 'closed';
  },
  configurable: false,
});
