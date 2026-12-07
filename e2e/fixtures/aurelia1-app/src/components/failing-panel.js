export class FailingPanel {
  attached() {
    throw new Error('Fixture attached failure');
  }
}
