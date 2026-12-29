import { describe, expect, it, spyOn } from 'bun:test';
import fs from 'fs';
import path from 'path';
import { parseAst } from 'vite';
import config, { importedFiles, letForConst, sizeBar } from '../vite.config.mjs';

const root = path.join(import.meta.dir, '..');
const read = (file: string) => (fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n') : '');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

describe('e2e scripts', () => {
  it('shows the browser in the headed and debug scripts', () => {
    expect(scripts['test:e2e:headed']).toContain('HEADED=1');
    expect(scripts['test:e2e:debug']).toContain('HEADED=1');
  });

  it('selects the soak spec by name, not by file path', () => {
    expect(scripts['e2e:soak']).toMatch(/ soak$/);
    expect(scripts['e2e:soak']).not.toContain('e2e/tests/');
  });

  it('runs package binaries with bun x, never bunx', () => {
    const workflows = fs.readdirSync(path.join(root, '.github/workflows')).map((file) => read(`.github/workflows/${file}`));
    expect([...Object.values(scripts), ...workflows].filter((text) => /\bbunx\b/.test(text))).toEqual([]);
  });

  it('explains every fixed wait under e2e/tests with a comment on the line before', () => {
    const unexplained: string[] = [];
    for (const file of fs.readdirSync(path.join(root, 'e2e/tests')).filter((f) => f.endsWith('.ts'))) {
      const lines = read(`e2e/tests/${file}`).split('\n');
      lines.forEach((line, i) => {
        if (line.includes('waitForTimeout(') && !lines[i - 1]?.trim().startsWith('//')) unexplained.push(`${file}:${i + 1}`);
      });
    }
    expect(unexplained).toEqual([]);
  });

  it('does not upload a coverage folder from the unit workflow', () => {
    expect(read('.github/workflows/unit-tests.yml')).not.toContain('coverage');
  });

  it('lists every switch the e2e specs read in e2e/README.md', () => {
    const readme = read('e2e/README.md');
    const dirs = ['e2e/tests', 'e2e/helpers', 'e2e/docs'];
    const switches = new Set<string>(['TREE_BENCH']);
    for (const dir of dirs)
      for (const file of fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.ts')))
        for (const match of read(`${dir}/${file}`).matchAll(/process\.env\.([A-Z_]+)/g)) if (match[1] !== 'CI') switches.add(match[1]);
    expect([...switches].filter((name) => !readme.includes(`\`${name}`))).toEqual([]);
    expect(readme.includes('4175')).toBe(true);
  });
});

describe('build byte headroom', () => {
  const run = (size: number, max: number, watch: boolean) => {
    const log = spyOn(console, 'log').mockImplementation(() => {});
    const warnings: string[] = [];
    const errors: string[] = [];
    const argv = process.argv;
    process.argv = watch ? [...argv, '--watch'] : argv.filter((a) => a !== '--watch');
    try {
      const plugin = sizeBar('hook.js', max) as { generateBundle(this: unknown, o: unknown, b: unknown): void };
      plugin.generateBundle.call({ warn: (m: string) => warnings.push(m), error: (m: string) => errors.push(m) }, {}, { 'hook.js': { code: 'x'.repeat(size), modules: {} } });
      return { lines: log.mock.calls.map((c) => c.join(' ')), warnings, errors };
    } finally {
      process.argv = argv;
      log.mockRestore();
    }
  };

  it('prints the size, the bar and the bytes left on a production build', () => {
    expect(run(259586, 260000, false).lines).toContain('hook.js 259,586 / 260,000 bytes (414 left)');
  });

  it('fails a production build over the bar', () => {
    expect(run(260001, 260000, false).errors.length).toBe(1);
  });

  it('says nothing on an unminified watch build, even over the bar', () => {
    const result = run(260001, 260000, true);
    expect(result.lines).toEqual([]);
    expect(result.warnings.length).toBe(0);
    expect(result.errors.length).toBe(0);
  });
});

describe('shorter spelling of the page scripts', () => {
  const run = (code: string, watch = false) => {
    const argv = process.argv;
    process.argv = watch ? [...argv, '--watch'] : argv.filter((a) => a !== '--watch');
    const bundle = { 'hook.js': { type: 'chunk', code }, 'hook.css': { type: 'asset', source: 'const a' } };
    try {
      (letForConst() as { generateBundle(this: unknown, o: unknown, b: unknown): void }).generateBundle.call({ parse: parseAst }, {}, bundle);
      return bundle['hook.js'].code;
    } finally {
      process.argv = argv;
    }
  };

  it('writes let for const in a loop, a nested function and a pattern', () => {
    expect(run('const a=1,b=2;for(const x of [a])(()=>{const{y}=x;const[z]=y;return z})();')).toBe('let a=1,b=2;for(let x of [a])(()=>{let{y}=x;let[z]=y;return z})();');
  });

  it('keeps a loop variable of its own for each round', () => {
    const code = run('const f=[];for(const i of [1,2,3])f.push(()=>i);for(const k in {a:1})f.push(()=>k);');
    expect(new Function(`${code}return f.map((g)=>g())`)()).toEqual([1, 2, 3, 'a']);
  });

  it('leaves const in a text, a template, a regular expression, a comment and a property name', () => {
    const rest = "'const a';`const b ${c.const}`;/const d/;({const:1});/* const e */";
    expect(run(`const c={};${rest}`)).toBe(`let c={};${rest}`);
    expect(run('`${(()=>{const q=1;return q})()} const`')).toBe('`${(()=>{let q=1;return q})()} const`');
  });

  it('finds the place behind characters of more than one byte', () => {
    expect(run("'→ 😀';const a=1;")).toBe("'→ 😀';let a=1;");
  });

  it('leaves a script without const and a watch build alone', () => {
    expect(run('var a=1;let b=a;')).toBe('var a=1;let b=a;');
    expect(run('const a=1;', true)).toBe('const a=1;');
  });

  it('stops the build when the result is no script', () => {
    const parse = (code: string) => {
      if (code.startsWith('let')) throw new Error('broken');
      return parseAst(code);
    };
    const plugin = letForConst() as { generateBundle(this: unknown, o: unknown, b: unknown): void };
    expect(() => plugin.generateBundle.call({ parse }, {}, { 'hook.js': { type: 'chunk', code: 'const a=1;' } })).toThrow('broken');
  });

  it('runs before the bar is checked, in all four builds', async () => {
    for (const mode of ['hook', 'hook-plugins', 'hook-agents', 'prehook']) {
      const names = ((await (config as unknown as (env: unknown) => unknown)({ mode, command: 'build' })) as { plugins: { name: string }[] }).plugins.map((p) => p.name);
      expect(names.slice(-2)).toEqual(['aurelia-devtools:let-for-const', 'aurelia-devtools:size-bar']);
    }
  });
});

describe('build stamp of the hook', () => {
  it('follows a module that only another shared module imports', () => {
    const files: Record<string, string> = {
      'src/hook-agents/flow.ts': "import type { A } from '../shared/types';\nimport { chain } from '../shared/flow';",
      'src/shared/flow.ts': "export { format } from './format';",
      'src/shared/format.ts': "import { preview } from './preview';\nimport { flow } from './flow';\nimport x from 'pkg';",
    };
    expect(importedFiles(['src/hook-agents/flow.ts'], (file: string) => files[file] ?? '')).toEqual(['src/hook-agents/flow.ts', 'src/shared/flow.ts', 'src/shared/format.ts', 'src/shared/preview.ts', 'src/shared/types.ts']);
  });

  it('builds hook-agents.js in every build and watch', () => {
    expect(scripts.build).toContain('vite build --mode hook-agents');
    expect(scripts.start).toContain('watch:hook-agents');
    expect(scripts['watch:hook-agents']).toContain('--mode hook-agents');
  });
});

describe('docs for contributors', () => {
  it('makes AGENTS.md a pointer to CLAUDE.md', () => {
    expect(read('AGENTS.md').includes('CLAUDE.md')).toBe(true);
    expect(read('AGENTS.md').split('\n').length).toBeLessThan(15);
  });

  it('points the README Contributing section at CLAUDE.md and the e2e README', () => {
    const contributing = read('README.md').split('## Contributing')[1]?.split('\n## ')[0] ?? '';
    expect(contributing.includes('CLAUDE.md')).toBe(true);
    expect(contributing.includes('e2e/README.md')).toBe(true);
  });

  it('has no theme override in the design constraints', () => {
    expect(read('docs/team/design-constraints.md').includes('theme override')).toBe(false);
  });
});

describe('detection in the docs', () => {
  const page = (name: string) => read(`docs/antora/modules/ROOT/pages/${name}.adoc`);

  it('says what detection needs under the production build entry', () => {
    const entry = page('troubleshooting').split('A production build is not detected::')[1]?.split('\n\n')[0] ?? '';
    expect(['$au', 'aurelia-app'].filter((word) => !entry.includes(word))).toEqual([]);
  });
});
