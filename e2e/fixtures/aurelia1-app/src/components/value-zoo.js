export class ValueZoo {
  constructor() {
    this.bytes = new Uint8Array(1024);
    this.samples = new Float64Array(1_000_000);
    this.buffer = new ArrayBuffer(16);
    this.cache = new WeakMap();
    this.ready = Promise.resolve(1);
    this.day = globalThis.Temporal?.PlainDate.from('2026-12-08');
    this.firstByte = 0;
  }

  readBytes() {
    this.firstByte = this.bytes[0];
  }
}
