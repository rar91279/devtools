export class ManyItem {
  static $resource = { bindables: ['index'] };

  constructor() {
    this.index = 0;
  }
}
