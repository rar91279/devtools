export class BrokenWidget {
  binding(): void {
    throw new Error('AUR0000: fixture failure');
  }
}
