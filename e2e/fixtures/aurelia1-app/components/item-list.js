export class ItemList {
  static get $resource() {
    return { bindables: ['items'] };
  }
}
