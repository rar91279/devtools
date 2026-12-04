export class PlainNote {
  static $resource = { containerless: true };

  constructor() {
    this.text = 'Containerless note';
  }
}
