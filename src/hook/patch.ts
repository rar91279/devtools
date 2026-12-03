const MARK = Symbol.for('au-devtools:timeline');

// One patching mechanism for the whole hook: a prototype method is wrapped at most once, whichever module asks first
export function wrapOnce(proto: any, method: string, wrap: (orig: (...args: any[]) => any) => (...args: any[]) => any): void {
  const marks: Set<string> = Object.prototype.hasOwnProperty.call(proto, MARK) ? proto[MARK] : (proto[MARK] = new Set());
  if (marks.has(method) || typeof proto[method] !== 'function') return;
  proto[method] = wrap(proto[method]);
  marks.add(method);
}

// App bundlers usually mangle class names, so a known instance's method owner is the fallback for protoOf
export function methodOwner(obj: any, method: string): any {
  for (let p = obj && Object.getPrototypeOf(obj); p; p = Object.getPrototypeOf(p)) {
    if (Object.prototype.hasOwnProperty.call(p, method)) return p;
  }
  return undefined;
}
