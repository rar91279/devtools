import { containerless } from 'aurelia';

@containerless
export class PlainNote {
  text = 'Containerless note';
  createdAt = new Date(Date.UTC(2026, 11, 7, 10));
  bigList = Array.from({ length: 250 }, (_, i) => i);
  noteEl: HTMLElement | null = null;
  login = { user: 'ann', password: 'fixture-password' };
}
