/** Tree row key of a component: its id in the top frame, `id@<frame URL>` inside an iframe */
export const frameKey = (id: string, frame: string | null): string => (frame ? `${id}@${frame}` : id);

/** `id@` names the top frame explicitly; a plain id leaves the frame to the caller (undefined) */
export function splitFrameKey(key: string): { id: string; frame: string | null | undefined } {
  const at = key.indexOf('@');
  const frame = at > 0 ? key.slice(at + 1) : undefined;
  if (frame === undefined || (frame && !frame.includes('://'))) return { id: key, frame: undefined };
  return { id: key.slice(0, at), frame: frame || null };
}
