import { formatTimestamp } from '../sidebar/format';
import { times, withoutWarningPrefix } from './notation';
import { fileOf, siteText, type ShownSite } from './stack';
import type { ErrorEntry, ErrorSource, SourceSite, TimelineRow, UnknownElement } from './types';

export type Severity = 'error' | 'warning';

/** One row of the Problems tab: everything the page reported with the same kind, message, component and source line */
export interface Problem {
  key: string;
  severity: Severity;
  kind: string;
  message: string;
  /** Unknown for what is true of the page rather than something that happened */
  t: number | null;
  time: string;
  count: number;
  /** "3 times", or "3+ times" when the page has dropped older errors; empty for a single one */
  countText: string;
  componentId: string | null;
  componentName: string;
  site: SourceSite | null;
  siteName: string;
  siteFile: string;
  /** ":42" once a line of that file is known, which stays readable when the file name is cut */
  siteLine: string;
  /** What to do, for a problem without a stack */
  advice: string;
  stack: string;
  causes: string[];
  route: string;
  docsUrl: string;
  code: string;
  /** Set for a warning, which is a Timeline row itself */
  rowId: string | null;
  label: string;
  search: string;
}

export interface ProblemSources {
  errors: ErrorEntry[];
  /** The page has dropped older errors */
  dropped: boolean;
  unknown: UnknownElement[];
  mixed: string[];
  warnings: TimelineRow[];
}

const ERROR_KINDS: Record<ErrorSource, string> = {
  error: 'Uncaught error',
  promise: 'Unhandled promise rejection',
  lifecycle: 'Error in a lifecycle hook',
  navigation: 'Failed navigation',
};

type Found = Pick<Problem, 'severity' | 'kind' | 'message'> & Partial<Pick<Problem, 't' | 'count' | 'componentId' | 'componentName' | 'advice' | 'stack' | 'causes' | 'route' | 'docsUrl' | 'code' | 'rowId'>> & { site?: SourceSite };

const ofError = (entry: ErrorEntry): Found => ({ ...entry, severity: 'error', kind: ERROR_KINDS[entry.source] });

const ofWarning = ({ title, id, stack, count, t, componentId, componentName, site, detail }: TimelineRow): Found => ({
  severity: 'warning',
  kind: 'Aurelia warning',
  message: typeof detail?.message === 'string' ? withoutWarningPrefix(detail.message) : title,
  t,
  count,
  componentId,
  componentName,
  site,
  stack,
  rowId: id,
});

const ofUnknown = ({ tag, componentId, componentName, count }: UnknownElement): Found => ({
  severity: 'warning',
  kind: 'Unregistered element',
  message: `<${tag}> is not registered`,
  count,
  componentId,
  componentName,
  advice: "Aurelia knows no component of this name, so it renders nothing. Import or register it, or check the spelling in the component's template.",
});

const ofMixed = (message: string): Found => ({
  severity: 'warning',
  kind: 'Mixed versions',
  message,
  advice: 'The packages of Aurelia 2 are released together, and mixed versions can cause errors. Install the same version of each.',
});

function toProblem(key: string, found: Found, dropped: boolean): Problem {
  const { severity, kind, message, t = null, count = 1, componentId = null, componentName = '', site = null, advice = '', stack = '', causes = [], route = '', docsUrl = '', code = '', rowId = null } = found;
  const time = t === null ? '' : formatTimestamp(t);
  const countText = count > 1 ? times(count, dropped && severity === 'error' ? '+' : '') : '';
  return placed({ key, severity, kind, message, t, time, count, countText, componentId, componentName, site, advice, stack, causes, route, docsUrl, code, rowId }, { file: site ? fileOf(site.url) : '', line: null });
}

type Unplaced = Omit<Problem, 'siteName' | 'siteFile' | 'siteLine' | 'label' | 'search'>;

/** The problem with its site as it is shown; label and search use the same text */
export function placed(problem: Unplaced, place: Pick<ShownSite, 'file' | 'line'>): Problem {
  const { kind, message, countText, componentName, time } = problem;
  const siteName = siteText(place);
  return {
    ...problem, siteName, siteFile: place.file, siteLine: siteName.slice(place.file.length),
    label: [kind, message, countText, componentName, siteName, time].filter(Boolean).join(', '),
    search: [message, kind, componentName, siteName].filter(Boolean).join('\n'),
  };
}

/** Repeated problems merged into the newest one, newest first (within one millisecond the later one); what has no time stands last */
export function mergeProblems({ errors, unknown, mixed, warnings }: Omit<ProblemSources, 'dropped'>): Array<[key: string, found: Found]> {
  const merged = new Map<string, Found>();
  for (const found of [...mixed.map(ofMixed), ...unknown.map(ofUnknown), ...warnings.map(ofWarning), ...errors.map(ofError)]) {
    const key = JSON.stringify([found.kind, found.message, found.componentName, found.site && `${found.site.url}:${found.site.line}`]);
    const known = merged.get(key);
    const newest = known && (known.t ?? 0) > (found.t ?? 0) ? known : found;
    merged.set(key, known ? { ...newest, count: (known.count ?? 1) + (found.count ?? 1) } : found);
  }
  return [...merged].reverse().sort(([, a], [, b]) => (b.t ?? 0) - (a.t ?? 0));
}

/** The merged problems for the Problems tab, which adds the line of a site when it is known */
export const problemRows = (sources: ProblemSources): Problem[] => mergeProblems(sources).map(([key, found]) => toProblem(key, found, sources.dropped));
