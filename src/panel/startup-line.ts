import { bindable } from 'aurelia';
import { duration, formatMs, type RowType } from '../shared/profile';
import type { Startup, StartupStep } from './startup';

interface StartupBar {
  left: string;
  width: string;
  own: string;
  inner: string;
  wait: string;
}

export interface StartupRow {
  key: string;
  name: string;
  type: RowType;
  isAsync: boolean;
  time: string;
  /** What assistive technology hears after the name and the time, and the tooltip below them */
  parts: string;
  title: string;
  waits: string[];
  failed: boolean;
  bar: StartupBar;
}

const MAX_WAITS = 3;
const ms = (n: number): string => `${formatMs(n)} ms`;
const pct = (n: number, of: number): string => `${of ? ((n / of) * 100).toFixed(3) : 0}%`;
const NOTES: Record<string, string> = {
  constructor: 'Includes the services it created.',
  compile: 'Compiles the template, on first use only.',
  render: 'Creates the elements of the template with their child components.',
};

/** The startup of the selected component: one row per step on a common axis, with the buttons that measure it and open it in the Profiler */
export class StartupLine {
  @bindable name = '';
  @bindable startup: Startup | null = null;
  @bindable notes: string[] = [];
  /** Why the page cannot be measured now, null when it can */
  @bindable blocked: string | null = null;
  @bindable measure: () => void = () => {};
  @bindable openProfiler: () => void = () => {};

  get measureText(): string {
    return this.startup ? 'Measure again' : 'Measure startup';
  }

  get measureTitle(): string {
    return this.blocked ?? "Reloads the page and times this component's startup";
  }

  get rows(): StartupRow[] {
    const { startup } = this;
    if (!startup) return [];
    const rows = startup.steps.map((step) => this.stepRow(step, startup));
    const { children } = startup;
    if (children) {
      const time = ms(children.time);
      rows.push({ key: 'children', name: `Children (${children.count})`, type: 'component', isAsync: false, time, parts: '', title: `Children (${children.count}): ${time}`, waits: [], failed: false, bar: this.bar(children.start, children.end, startup, 1, 0) });
    }
    return rows;
  }

  get total(): string {
    return this.startup ? ms(duration(this.startup)) : '';
  }

  start(): void {
    if (!this.blocked) this.measure();
  }

  showInProfiler(): void {
    if (!this.blocked) this.openProfiler();
  }

  private stepRow(step: StartupStep, startup: Startup): StartupRow {
    const time = duration(step);
    const inner = Math.max(0, time - step.own - step.waiting);
    const parts = [
      ...(step.waiting || inner >= 0.05 ? [`own ${ms(step.own)}`] : []),
      ...(step.waiting ? [`waiting ${ms(step.waiting)}`] : []),
      ...(step.error ? [`failed: ${step.error}`] : []),
    ].join(', ');
    const waits = step.waits.slice(0, MAX_WAITS).map((wait) => `waited for ${wait.label} (${ms(wait.time)})`);
    if (step.waits.length > MAX_WAITS) waits.push(`and ${step.waits.length - MAX_WAITS} more`);
    return {
      key: step.key,
      name: step.name,
      type: step.type,
      isAsync: step.isAsync,
      time: ms(time),
      parts,
      title: [`${step.name}: ${ms(time)}${parts ? `, ${parts}` : ''}`, ...waits, ...(Object.hasOwn(NOTES, step.key) ? [NOTES[step.key]] : [])].join('\n'),
      waits,
      failed: !!step.error,
      bar: this.bar(step.start, step.end, startup, time ? step.own / time : 1, time ? step.waiting / time : 0),
    };
  }

  private bar(start: number, end: number, startup: Startup, own: number, wait: number): StartupBar {
    const range = duration(startup);
    return { left: pct(start - startup.start, range), width: pct(end - start, range), own: pct(own, 1), inner: pct(Math.max(0, 1 - own - wait), 1), wait: pct(wait, 1) };
  }
}
