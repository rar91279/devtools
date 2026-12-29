import { Container } from 'aurelia-dependency-injection';
import { DialogService } from 'aurelia-dialog';
import { EventAggregator } from 'aurelia-event-aggregator';
import { PLATFORM } from 'aurelia-pal';
import { pluginOn } from '../plugin';

// ?layout: the router puts this page into the slot of shell-layout
export class FramedPage {
  static inject = [Container, EventAggregator];

  constructor(container, ea) {
    this.ea = ea;
    this.heading = 'Framed page';
    this.value = 1;
    this.cardOn = true;
    this.dialogService = pluginOn ? container.get(DialogService) : null;
  }

  rename() {
    this.heading += '!';
  }

  publish() {
    this.ea.publish('framed:saved', { id: 7 });
  }

  openDialog() {
    void this.dialogService.open({ viewModel: PLATFORM.moduleName('components/form-dialog'), lock: true });
  }
}
