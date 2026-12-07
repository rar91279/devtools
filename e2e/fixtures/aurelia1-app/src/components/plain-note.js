export class PlainNote {
  static $resource = { containerless: true };

  constructor() {
    this.text = 'Containerless note';
    this.createdAt = new Date(Date.UTC(2026, 11, 7, 10));
  }
}
