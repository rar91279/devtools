export class ManyItems {
  static $resource = { bindables: ['count'] };

  constructor() {
    this.count = 0;
  }

  get indices() {
    return Array.from({ length: this.count }, (_, i) => i);
  }
}
