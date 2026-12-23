import { bindable } from 'aurelia';
import type { FlowStep, FlowStepList } from '../flow-chains';

/** The nested steps of one Reactivity group; renders itself for the steps below a step */
export class FlowSteps {
  @bindable list: FlowStepList | null = null;
  @bindable activate: (step: FlowStep) => void = () => {};
}
