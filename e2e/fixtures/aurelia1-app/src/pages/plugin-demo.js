import { observable } from 'aurelia-binding';
import { NewInstance } from 'aurelia-dependency-injection';
import { DialogService } from 'aurelia-dialog';
import { PLATFORM } from 'aurelia-pal';
import { ValidationController, ValidationRules } from 'aurelia-validation';

export class PluginDemo {
  static inject = [DialogService, NewInstance.of(ValidationController)];

  constructor(dialogService, controller) {
    this.dialogService = dialogService;
    this.controller = controller;
    this.name = '';
    ValidationRules.ensure('name').required().on(this);
  }

  openDialog() {
    void this.dialogService.open({ viewModel: PLATFORM.moduleName('components/fixture-dialog'), lock: true });
  }
}

observable('name')(PluginDemo);
