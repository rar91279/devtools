const Temporal = (globalThis as { Temporal?: { PlainDate: { from(text: string): unknown } } }).Temporal;

export class ValueZoo {
  bytes = new Uint8Array(1024);
  samples = new Float64Array(1_000_000);
  buffer = new ArrayBuffer(16);
  cache = new WeakMap();
  ready = Promise.resolve(1);
  day = Temporal?.PlainDate.from('2026-12-08');
  firstByte = 0;

  readBytes(): void {
    this.firstByte = this.bytes[0];
  }
}
