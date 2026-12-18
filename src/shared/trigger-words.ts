// The router cannot tell a load link from a router.load() call: both are 'api'
const TRIGGER_WORDS: Record<string, string> = { popstate: 'back or forward', hashchange: 'back or forward', api: 'link or code' };

/** A navigation trigger in plain words */
export const triggerWords = (trigger: unknown): string => TRIGGER_WORDS[String(trigger)] ?? String(trigger);
