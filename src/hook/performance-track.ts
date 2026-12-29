import { shortHandler } from '../shared/cause-text';
import { rootedPath } from '../shared/route-path';
import { entriesOf, isFunction, isString } from './natives';

export type TrackName = 'Events' | 'Components' | 'Router' | 'Store' | 'Messages' | 'Requests' | 'Updates';

export interface SpanExtra {
  color: string;
  tooltip: string;
  properties: Record<string, string>;
}

export interface PerformanceTrack {
  on: boolean;
  now(): number;
  span(track: TrackName, name: string, start: number, end: number, extra: SpanExtra): void;
}

export const LABEL_MAX = 60;

export const eventLabel = (type: string, handler: string): string => `${type} → ${shortHandler(handler)}`.slice(0, LABEL_MAX);
export const componentLabel = (name: string, hook: string): string => `${name} ${hook}`;
export const routerLabel = (path: string, failed: boolean): string => `${rootedPath(path)}${failed ? ' ✕' : ''}`;
export const storeLabel = (action: any): string => String(action?.type ?? (isFunction(action) ? action.name : action));
export const messageLabel = (channel: any): string =>
  isString(channel) ? channel : String(channel?.constructor?.name ?? typeof channel);

export function createPerformanceTrack(deps: { perf: Pick<Performance, 'measure' | 'clearMeasures' | 'now'> }): PerformanceTrack {
  const { perf } = deps;
  return {
    on: false,
    now: () => perf.now(),
    span(track, name, start, end, { color, tooltip, properties }) {
      try {
        perf.measure(name, {
          start,
          end,
          detail: {
            devtools: {
              dataType: 'track-entry',
              trackGroup: 'Aurelia',
              track,
              color,
              tooltipText: tooltip,
              properties: entriesOf(properties),
            },
          },
        });
        perf.clearMeasures(name);
      } catch {
        // a failing measure must never break the app
      }
    },
  };
}
