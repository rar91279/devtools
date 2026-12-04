const CE = 'au:resource:custom-element';
const KEYS = ['$au', '$aurelia'];

// Aurelia 2 sets node.$au when it creates a controller and host.$aurelia in start(), both before the first activate
export function trapFirstController(win: any, found: (controller: any) => void): () => void {
  const proto = win.Node.prototype;
  if (KEYS.some((key) => Object.getOwnPropertyDescriptor(proto, key))) return () => {};
  const refs: any[] = [];
  let trapped = true;
  const untrap = () => {
    if (!trapped) return;
    trapped = false;
    for (const key of KEYS) delete proto[key];
  };
  for (const key of KEYS) {
    Object.defineProperty(proto, key, {
      configurable: true,
      get: () => undefined,
      set(this: any, value: any) {
        Object.defineProperty(this, key, { value, writable: true, enumerable: true, configurable: true });
        if (key === '$au' && value) refs.push(value);
        const controller = refs.map((ref) => ref[CE]).find(Boolean);
        if (!controller) return;
        untrap();
        found(controller);
      },
    });
  }
  return untrap;
}
