import { bindable, customAttribute } from 'aurelia';

@customAttribute('highlight')
export class Highlight {
  @bindable({ primary: true }) color = 'gold';
}
