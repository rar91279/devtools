import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import ts from 'typescript';

const HOOK = join(import.meta.dir, '..', 'src', 'hook');

const isFunction = (node: ts.Node | undefined): boolean => !!node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node));

function ownerName(node: ts.Node): string {
  for (let at = node.parent; at; at = at.parent) {
    if ((ts.isFunctionDeclaration(at) || ts.isMethodDeclaration(at)) && at.name) return at.name.getText();
    if ((ts.isVariableDeclaration(at) || ts.isPropertyAssignment(at)) && isFunction(at.initializer)) return at.name.getText();
  }
  return '(top level)';
}

/** Every `.deref()` call in a source text, named `file:enclosing function`. */
function derefSites(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const sites: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'deref') sites.push(`${file}:${ownerName(node)}`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return sites;
}

const hookSites = (): string[] =>
  readdirSync(HOOK, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .flatMap((name) => derefSites(name.split(sep).join('/'), readFileSync(join(HOOK, name), 'utf8')));

/** One entry per call; a function that reads twice is listed twice. */
const ALLOWED: Array<[site: string, reason: string]> = [
  ['updates.ts:alive', 'a written value, for its preview and to compare the old with the new'],
  ['install.ts:install', 'finalizer cleanup: drops the id of a collected controller'],
  ['install.ts:getStoredController', 'the one guarded controller path: held-out ids return before it'],
  ['leaks.ts:install', 'an Aurelia 1 view factory, not a component: the one taking a view back, compared with those already kept'],
  ['leaks.ts:reachable', 'an Aurelia 1 view factory, not a component: the views waiting in its cache'],
  ['leaks.ts:reasonsOf', "the check's own records: the removed host, compared with the selected element"],
  ['leaks.ts:candidates', "the check's own records: is the removed controller still in memory"],
  ['leaks.ts:candidates', "the check's own records: is the removed view-model still in memory"],
  ['leaks.ts:classify', "the check's own records: the leaked view-model for the retaining path"],
  ['leaks.ts:classify', "the check's own records: the leaked host for the retaining path"],
  ['leaks.ts:log', "the check's own records: a leaked view-model the user asked to log, after the check"],
  ['message-log.ts:live', 'a payload, not a component'],
  ['timeline.ts:target', 'a DOM target of a Timeline row'],
  ['updates.ts:liveOf', 'a binding, not a component'],
];

const unlisted = (found: string[]): string[] => {
  const left = ALLOWED.map(([site]) => site);
  return found.filter((site) => {
    const at = left.indexOf(site);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
};

describe('weak reference reads in the hook', () => {
  it('every .deref() call is on the list with its reason, and every listed one still exists', () => {
    const found = hookSites();
    expect(unlisted(found)).toEqual([]);
    expect(found.length).toBe(ALLOWED.length);
    expect(ALLOWED.every(([, reason]) => reason.length > 0)).toBe(true);
  });

  it('names the file and function of a planted read', () => {
    const planted = `export function createThing(registry) {
  const peek = (id) => registry.get(id)?.deref();
  return { peek };
}
`;
    expect(unlisted([...hookSites(), ...derefSites('thing.ts', planted)])).toEqual(['thing.ts:peek']);
  });
});
