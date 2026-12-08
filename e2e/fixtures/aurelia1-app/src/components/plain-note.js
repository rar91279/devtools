export class PlainNote {
  static $resource = { containerless: true };

  constructor() {
    this.text = 'Containerless note';
    this.createdAt = new Date(Date.UTC(2026, 11, 7, 10));
    this.bigList = Array.from({ length: 250 }, (_, i) => i);
    this.noteEl = null;
    this.login = { user: 'ann', password: 'fixture-password' };
  }
}
