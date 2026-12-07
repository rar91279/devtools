import { containerless } from 'aurelia';

@containerless
export class PlainNote {
  text = 'Containerless note';
  createdAt = new Date(Date.UTC(2026, 11, 7, 10));
}
