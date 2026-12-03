export class PlainNote {
  static get $resource() {
    return { containerless: true, bindables: ['text'] };
  }
}
