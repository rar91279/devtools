// Measures nesting in the page: a section's header disclosure against the visible content of its children.

export type SectionIndent = { title: string; disclosure: number; children: Array<{ label: string; left: number }> };

export const INDENT_STEP = 12;

/** Expression returning, for each open section (anything with a direct `.section-header`, also inside a `.section-header-row`) under `scope`, its disclosure's left edge and the left edge of each child's first visible content; `.open-actions` sit at the right end by design and are not content */
export const sectionIndents = (scope: string) => `(() => {
  const contentLeft = (el) => {
    let min = Infinity;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      let rect;
      if ((n.nodeType === Node.TEXT_NODE ? n.parentElement : n).closest('.open-actions')) continue;
      if (n.nodeType === Node.TEXT_NODE) {
        if (!n.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        rect = range.getBoundingClientRect();
        // an icon button starts with its icon, which is no node of its own
        const button = n.parentElement.closest('button[data-icon]');
        if (button) rect = { left: button.getBoundingClientRect().left + parseFloat(getComputedStyle(button).paddingLeft), width: rect.width, height: rect.height };
      } else if (n !== el && !n.children.length && !n.textContent.trim()) rect = n.getBoundingClientRect();
      else continue;
      if (rect.width > 0 && rect.height > 0) min = Math.min(min, rect.left);
    }
    return min;
  };
  return [...document.querySelectorAll(${JSON.stringify(`${scope} :has(> .section-header, > .section-header-row > .section-header):not(.section-header-row)`)})].flatMap((section) => {
    const header = section.querySelector(':scope > .section-header, :scope > .section-header-row > .section-header');
    const disclosure = header?.querySelector('.disclosure');
    if (!disclosure || header.getAttribute('aria-expanded') !== 'true') return [];
    const parts = [...section.children].filter((c) => !c.contains(header));
    const children = parts.flatMap((c) => [...c.classList].some((k) => k.endsWith('-body')) ? [...c.children] : [c])
      .map((c) => ({ label: (c.className || c.localName) + ': ' + c.textContent.trim().replace(/\\s+/g, ' ').slice(0, 40), left: contentLeft(c) }))
      .filter((c) => Number.isFinite(c.left));
    return [{ title: header.querySelector('.section-title')?.textContent.trim() ?? '', disclosure: disclosure.getBoundingClientRect().left, children }];
  });
})()`;

/** Children that do not start one indent step (± 2 px) right of their header's disclosure */
export function misplaced(sections: SectionIndent[]): string[] {
  return sections.flatMap((s) => s.children
    .filter((c) => Math.abs(c.left - s.disclosure - INDENT_STEP) > 2)
    .map((c) => `${s.title}: ${c.label} at ${Math.round(c.left - s.disclosure)}px`));
}
