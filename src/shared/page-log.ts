/** The first arguments of every console line of ours: the prefix, the label and the prefix's style */
export const pageLogHead = (label: string): [string, string, string] => ['%c[Aurelia DevTools]%c ' + label.replace(/%/g, '%%'), 'color:#c8017f;font-weight:600', ''];
