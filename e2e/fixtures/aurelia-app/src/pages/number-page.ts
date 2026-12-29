import { computed } from 'aurelia';

export class NumberPage {
  amount = 3;

  // Nothing reads these two, so Aurelia never observes them: Open in Sources has to find them anyway
  @computed({ deps: ['amount'] })
  get half() {
    return this.amount / 2;
  }

  @computed({ flush: 'sync' })
  get squared() {
    return this.amount ** 2;
  }
}
