import { describe, expect, it } from 'bun:test';
import { FRAMEWORK_URL, appFrameFirst, frameworkArea, parseStack, writerFrame } from '@/shared/stack';

describe('parseStack', () => {
  it('reads named, anonymous, async and new frames with line and column', () => {
    const stack = [
      'Error: boom',
      '    at Widget.binding (http://localhost:4173/src/widget.ts?t=1:12:11)',
      '    at http://localhost:4173/src/main.ts:3:5',
      '    at async loadAll (http://localhost:4173/src/load.ts:7:2)',
      '    at async http://localhost:4173/src/boot.ts:1:1',
      '    at new Store (webpack://app/src/store.js:4:9)',
    ].join('\n');
    expect(parseStack(stack).map(({ fn, site }) => ({ fn, site }))).toEqual([
      { fn: 'Widget.binding', site: { url: 'http://localhost:4173/src/widget.ts?t=1', line: 12, column: 11 } },
      { fn: null, site: { url: 'http://localhost:4173/src/main.ts', line: 3, column: 5 } },
      { fn: 'loadAll', site: { url: 'http://localhost:4173/src/load.ts', line: 7, column: 2 } },
      { fn: null, site: { url: 'http://localhost:4173/src/boot.ts', line: 1, column: 1 } },
      { fn: 'new Store', site: { url: 'webpack://app/src/store.js', line: 4, column: 9 } },
    ]);
  });

  it('keeps frames without a URL as text and skips the message lines', () => {
    const stack = 'Error: two\nlines\n    at Array.map (<anonymous>)\n    at eval (eval at run (http://x/a.js:1:2), <anonymous>:1:1)';
    expect(parseStack(stack)).toEqual([
      { fn: 'Array.map', site: null, raw: 'at Array.map (<anonymous>)' },
      { fn: 'eval', site: null, raw: 'at eval (eval at run (http://x/a.js:1:2), <anonymous>:1:1)' },
    ]);
  });

  it('returns nothing for an empty or missing stack', () => {
    expect(parseStack('')).toEqual([]);
    expect(parseStack(undefined)).toEqual([]);
  });
});

describe('frameworkArea', () => {
  it('names the area of Aurelia 2 packages, Aurelia 1 packages and a linked checkout', () => {
    const cases: Array<[string, string | null]> = [
      ['http://localhost:4174/node_modules/@aurelia/runtime-html/dist/esm/index.mjs', 'templating'],
      ['http://localhost:4173/node_modules/@aurelia/template-compiler/src/utilities.ts', 'templating'],
      ['http://localhost:4174/node_modules/@aurelia/runtime/dist/esm/index.mjs', 'binding'],
      ['http://localhost:4173/node_modules/@aurelia/expression-parser/src/ast.ts', 'binding'],
      ['http://localhost:4174/node_modules/@aurelia/kernel/dist/esm/index.mjs', 'DI'],
      ['http://localhost:4174/node_modules/@aurelia/router/dist/esm/index.mjs', 'router'],
      ['webpack://app/./node_modules/aurelia-templating-resources/dist/native-modules/aurelia-templating-resources.js', 'templating'],
      ['webpack://app/./node_modules/aurelia-templating-binding/dist/native-modules/aurelia-templating-binding.js', 'binding'],
      ['webpack://app/./node_modules/aurelia-binding/dist/native-modules/aurelia-binding.js', 'binding'],
      ['webpack://app/./node_modules/aurelia-dependency-injection/dist/native-modules/index.js', 'DI'],
      ['webpack://app/./node_modules/aurelia-router/dist/native-modules/aurelia-router.js', 'router'],
      ['http://localhost:5173/@fs/C:/Code/aurelia-core/packages/runtime-html/dist/esm/index.dev.mjs', 'templating'],
      ['webpack://app/./node_modules/aurelia-task-queue/dist/native-modules/aurelia-task-queue.js', null],
      ['http://localhost:4173/node_modules/.vite/deps/chunk-OXGKXWHN.js', null],
    ];
    expect(cases.map(([url]) => [url, frameworkArea(url)])).toEqual(cases);
  });

  it('marks a linked Aurelia checkout as framework', () => {
    expect(FRAMEWORK_URL.test('http://localhost:5173/@fs/C:/Code/aurelia-core/packages/runtime-html/dist/esm/index.dev.mjs')).toBe(true);
    expect(FRAMEWORK_URL.test('http://localhost:5173/packages/shop/dist/index.js')).toBe(false);
  });
});

describe('writerFrame', () => {
  // as V8 prints them; the app and Aurelia share one file in a bundle
  const url = 'http://localhost:4174/assets/index.js';
  const notify = [`at h.notify (${url}:4:4096)`, `at gs.setValue (${url}:4:15870)`];
  const writer = (key: string, ...frames: string[]) => writerFrame([...notify, ...frames].join('\n'), key);

  it('finds the frame that set the property, also in a minified bundle', () => {
    expect(writer('value', `at Ue.set [as value] (${url}:4:16292)`, `at Ue.increment (${url}:6:185)`, `at ${url}:6:572`))
      .toEqual({ fn: 'Ue.increment', site: { url, line: 6, column: 185 }, raw: `at Ue.increment (${url}:6:185)` });
    expect(writer('name', `at Object.set [as name] (${url}:4:16292)`, 'at Object.assign (<anonymous>)', `at ${url}:6:624`)?.raw).toBe(`at ${url}:6:624`);
  });

  it('leaves out the setter of another property and framework files', () => {
    expect(writer('total', `at Ue.set [as value] (${url}:4:1)`, `at Ue.increment (${url}:6:185)`)).toBeUndefined();
    expect(writer('value', `at App.set [as value] (http://x/node_modules/@aurelia/runtime/dist/esm/index.mjs:1:1)`, 'at astAssign (http://x/node_modules/@aurelia/runtime/dist/esm/index.mjs:2:2)')).toBeUndefined();
  });

  describe.each([
    ['separate files', 'http://x/node_modules/@aurelia/runtime/dist/esm/index.mjs', 'http://x/src/app.ts'],
    ['one bundle', url, url],
  ])('a value set by a binding: %s', (_, aurelia, app) => {
    // the frames of Aurelia 2.0.0-rc.2, whose private method names are minified
    const frames = (...names: string[]) => names.map((name) => `at ${name} (${aurelia}:1:1)`);
    const observer = frames('SubscriberRecord.notify', 'SetterObserver.setValue');
    const link = [...observer, ...frames('PropertyBinding.updateTarget', 'PropertyBinding.$', 'PropertyBinding.handleChange')];
    const source = (name: string) => [...observer, ...frames(`App.set [as ${name}]`)];
    const APP = `at App.increment (${app}:9:5)`;
    const found = (...stack: string[]) => {
      const frame = writerFrame(stack.join('\n'), 'value');
      return frame && [frame.raw, frame.bound];
    };

    it.each(['value', 'counter'])('names the code that set the source %s', (name) => {
      expect(found(...link, ...source(name), APP)).toEqual([APP, true]);
    });

    it('follows bindings over several components, an interpolation and the frames of a development build', () => {
      expect(found(...link, ...link, ...source('counter'), APP)).toEqual([APP, true]);
      const interpolation = frames('InterpolationBinding.updateTarget', 'InterpolationBinding.q', 'InterpolationPartBinding.updateTarget', 'InterpolationPartBinding.handleChange');
      expect(found(...observer, ...interpolation, ...source('counter'), APP)).toEqual([APP, true]);
      expect(found(...observer, ...frames('PropertyBinding.updateTarget', 'PropertyBinding.handleChange'), ...source('counter'), APP)).toEqual([APP, true]);
    });

    it('claims no binding for code that set the property itself', () => {
      expect(found(...source('value'), APP)).toEqual([APP, undefined]);
    });

    it('names nobody without a frame of the app', () => {
      expect(found(...link, ...source('counter'))).toBeUndefined();
      expect(found(...link, ...source('counter'), 'at Object.assign (<anonymous>)')).toBeUndefined();
    });

    it('names nobody when the source tells its bindings from a queue or a batch', () => {
      expect(found(...link, ...frames('SubscriberRecord.notify', 'ComputedObserver.U'))).toBeUndefined();
      expect(found(...link, ...frames('SubscriberRecord.notify', 'batch'), APP)).toBeUndefined();
    });

    it('names nobody when a callback stands between the binding and a setter further out', () => {
      const pushed = frames('SubscriberRecord.notify', 'CollectionLengthObserver.handleCollectionChange', 'Array.push');
      expect(found(...link, ...pushed, `at App.listChanged (${app}:4:4)`, ...frames('SetterObserver.setValue', 'App.set [as list]'), APP)).toBeUndefined();
    });
  });

  it('names nobody when a template set the source and Aurelia shares the file with the app', () => {
    const link = [`at C.updateTarget (${url}:4:1)`, `at C.$ (${url}:4:2)`, `at C.handleChange (${url}:4:3)`, ...notify];
    expect(writer('value', ...link, `at Ue.set [as counter] (${url}:4:1)`, `at ut (${url}:4:9)`, `at C.updateSource (${url}:4:7)`)).toBeUndefined();
  });

  it('names nobody when no setter ran, as for a getter, or without a stack', () => {
    expect(writer('value', `at n.handleChange (${url}:4:1)`, `at Ue.increment (${url}:6:185)`)).toBeUndefined();
    expect(writerFrame('', 'value')).toBeUndefined();
    expect(writerFrame(undefined, 'value')).toBeUndefined();
  });
});

describe('appFrameFirst', () => {
  it('moves the first app frame above framework frames and keeps the rest in order', () => {
    const stack = [
      'at dispatch (http://localhost:4173/node_modules/.vite/deps/@aurelia_state.js:1:1)',
      'at callSource (http://localhost:4173/node_modules/@aurelia/runtime-html/dist/index.mjs:2:2)',
      'at StorePanel.addFromCode (http://localhost:4173/src/components/store-panel.ts:9:16)',
      'at main (http://localhost:4173/src/main.ts:3:1)',
    ];
    expect(appFrameFirst(stack.join('\n')).split('\n')).toEqual([stack[2], stack[0], stack[1], stack[3]]);
  });

  it('keeps the stack when the first frame is app code or no frame is', () => {
    expect(appFrameFirst('at a (http://x/src/a.ts:1:1)\nat b (http://x/node_modules/b.js:1:1)')).toBe('at a (http://x/src/a.ts:1:1)\nat b (http://x/node_modules/b.js:1:1)');
    expect(appFrameFirst('at b (http://x/node_modules/b.js:1:1)')).toBe('at b (http://x/node_modules/b.js:1:1)');
    expect(appFrameFirst('')).toBe('');
  });

  it('App path named aurelia: a path segment starting with aurelia- is app code', () => {
    const stack = 'at a (https://example.test/aurelia-admin/assets/index.js:10:5)\nat b (https://example.test/src/main.ts:1:1)';
    expect(appFrameFirst(stack)).toBe(stack);
  });

  it.each(['webpack://aurelia-app/src/app.ts', 'webpack://aurelia-shop/packages/cart/src/cart.ts'])('App package named aurelia: %s is app code', (url) => {
    expect(FRAMEWORK_URL.test(url)).toBe(false);
  });

  it.each([
    'http://x/node_modules/aurelia-binding/dist/native-modules/aurelia-binding.js',
    'https://cdn.test/aurelia-templating@1.11.1/dist/amd/aurelia-templating.js',
    'http://x/node_modules/.vite/deps/@aurelia_runtime.js',
    'http://x/@aurelia/runtime/dist/esm/index.mjs',
    'http://x/jspm_packages/npm/aurelia-binding@1.7.3/aurelia-binding.js',
    'chrome-extension://abc/build/hook.js',
    'webpack:///node_modules/lodash/lodash.js',
    'webpack://aurelia-app/node_modules/aurelia-logging-console/dist/aurelia-logging-console.js',
  ])('Aurelia 1 and 2 packages: %s is framework code', (url) => {
    expect(FRAMEWORK_URL.test(url)).toBe(true);
  });
});
