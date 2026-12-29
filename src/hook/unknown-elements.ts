import type { UnknownElement } from '../shared/types';
import { hostedV2, isCustomElement, isString, valuesOf } from './natives';
import { walkRendered } from './tree';
import { componentName, walkV1Owned } from './v1';

const LIMIT = 50;

/** Tags a component's own template wrote that neither Aurelia nor customElements knows; content from innerHTML and other scripts is left out */
export function unknownElements(v2Roots: any[], v1Roots: any[], getId: (controller: any) => string): UnknownElement[] {
  // The node a template was rendered into, with the component it belongs to
  const written = new Map<any, Array<[owner: any, template: any]>>();
  const roots = new Set<any>();
  // refs.hideProp hides $au from the element, and a leaving component is no longer walked, so both are asked
  const known = new Set<unknown>();
  const add = (owner: any, place: any, template: any) => {
    if (!place || !template) return;
    const list = written.get(place) ?? [];
    list.push([owner, template]);
    written.set(place, list);
    roots.add(place.getRootNode());
  };
  for (const { controller: c } of walkRendered(v2Roots)) {
    if (!isCustomElement(c)) continue;
    known.add(c.host);
    // The template of an enhanced element is the live page itself, so it cannot tell what was written
    if (!c.definition.enhance) add(c, c.location?.parentNode ?? c.shadowRoot ?? c.host, c.definition.template);
  }
  for (const { views } of walkV1Owned(v1Roots)) for (const [view, owner] of views) add(owner, view.firstChild?.parentNode, view.viewFactory?.template);

  // Per template its markup under '' and the answer per tag, so many elements of one tag search it once
  const answers = new Map<any, Record<string, any>>();
  const writes = (template: any, tag: string): boolean => {
    const answer = answers.get(template) ?? { '': isString(template) ? template : new XMLSerializer().serializeToString(template) };
    answers.set(template, answer);
    return (answer[tag] ??= RegExp(`<${tag.replace(/[^\w-]/g, '\\$&')}[\\s/>]`, 'i').test(answer['']));
  };

  const found: Record<string, UnknownElement> = {};
  for (const root of roots) {
    for (const element of root.querySelectorAll(':not(:defined)')) {
      const tag = element.localName;
      if (!tag.includes('-') || known.has(element) || hostedV2(element) || element.au?.controller) continue;
      let owner: any;
      for (let node = element.parentNode; node && !owner; node = node.parentNode ?? node.host) owner = written.get(node)?.find(([, template]) => writes(template, tag))?.[0];
      if (!owner) continue;
      const name = componentName(owner);
      (found[`${tag} ${name}`] ??= { tag, componentId: getId(owner), componentName: name, count: 0 }).count++;
    }
  }
  return valuesOf(found).slice(0, LIMIT);
}
