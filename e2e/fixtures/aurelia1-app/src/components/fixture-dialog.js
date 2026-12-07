import { DialogController } from 'aurelia-dialog';

export class FixtureDialog {
  static inject = [DialogController];

  constructor(controller) {
    this.controller = controller;
  }
}
