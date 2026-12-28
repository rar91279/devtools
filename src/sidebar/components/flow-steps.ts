import { bindable } from 'aurelia';
import type { IControllerInfo, Property } from '../../shared/types';
import type { FlowStep, FlowStepList } from '../../shared/flow-chains';
import { markClass } from '../../shared/observe-text';
import { shownValue, typeClass } from '../format';

/** The nested steps of one Reactivity group; renders itself for the steps below a step */
export class FlowSteps {
  @bindable list: FlowStepList | null = null;
  /** The selected component; a "reads" step shows the value its property rows hold */
  @bindable component: IControllerInfo | null = null;
  @bindable activate: (step: FlowStep) => void = () => {};

  readonly markClass = markClass;
  readonly shownValue = shownValue;
  readonly typeClass = typeClass;

  propertyOf(name: string, bindables: Property[] | undefined, properties: Property[] | undefined): Property | null {
    if (!name) return null;
    const named = (property: Property) => property.name === name;
    return bindables?.find(named) ?? properties?.find(named) ?? null;
  }
}
