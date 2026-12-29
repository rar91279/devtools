import { moreThan } from './answer';
import type { AreaAnswer } from '../hook/agent-tools';
import { HIDDEN } from '../shared/hide-secrets';
import type { MessageLogSnapshot } from '../shared/types';
import { cut, fromOf, hides, MAX_TEXT } from './cut';
import { toText } from '../hook/natives';

const MAX_MESSAGES = 100;
const MAX_RECEIVERS = 20;

/** The last messages of the app, newest last, without the framework's own; those of one channel or type with their payloads */
export const messages: AreaAnswer = (deps, id, hide) => {
  const log: MessageLogSnapshot = deps.hooks.getMessageLog(0, true);
  // a name such as session:expired is listed as Hide values leaves it, so that form finds it too
  const found = log.entries.filter(({ framework, name }) => !framework && (!id || name === id || hide(name) === id));
  let left = MAX_TEXT;
  let truncated: true | undefined;
  const payloadOf = (payload: unknown) => {
    if (left <= 0) return void (truncated = true);
    const { value, truncated: long } = cut(payload, hide, MAX_TEXT);
    left -= toText(value)?.length ?? 0;
    truncated ||= long;
    return value;
  };
  // from the newest on, so the oldest payloads are the ones left out
  const rows = found.slice(-MAX_MESSAGES).reverse().map(({ name, preview, payload, delivered, owner, cause, ...entry }) => {
    // a payload without keys of its own is the value of its name
    const hidden = (typeof payload !== 'object' || Array.isArray(payload)) && hides(name, hide);
    return {
      name,
      preview: hidden ? HIDDEN : preview,
      payload: !id ? undefined : hidden ? HIDDEN : payloadOf(payload),
      receivers: delivered.slice(0, MAX_RECEIVERS).map(({ ownerName, ownerId, label, site }) => ({ name: ownerName, componentId: ownerId, callback: label, subscribedAt: site })),
      moreReceivers: moreThan(MAX_RECEIVERS, delivered),
      // the event aggregator of a component reaches only its own subscribers
      aggregator: owner,
      from: fromOf(deps, entry),
      cause,
    };
  }).reverse();
  return {
    recording: log.recording,
    messages: rows,
    more: found.length - rows.length || undefined,
    truncated,
    note: log.recording ? undefined : 'Messages are not recorded now. Start it with aurelia_timeline.',
  };
};
