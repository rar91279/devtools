import { NewInstance } from 'aurelia-dependency-injection';
import { DialogController } from 'aurelia-dialog';
import { ValidationController, ValidationRules } from 'aurelia-validation';

export class FormDialog {
  static inject = [DialogController, NewInstance.of(ValidationController)];

  constructor(controller, validation) {
    this.controller = controller;
    this.validation = validation;
    this.name = '';
    this.cardOn = true;
    ValidationRules.ensure('name').required().on(this);
  }

  activate() {}
}
