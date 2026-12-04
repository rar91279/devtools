import { bindable, customElement } from 'aurelia';

@customElement({ name: 'many-item', template: '<span if.bind="true" class="many-item">${index}</span>' })
export class ManyItem {
  @bindable index = 0;
}

@customElement({ name: 'last-item', template: '<span class="last-item">last</span>' })
export class LastItem {}

export class ManyItems {
  @bindable count = 0;

  get indices(): number[] {
    return Array.from({ length: this.count }, (_, i) => i);
  }
}
