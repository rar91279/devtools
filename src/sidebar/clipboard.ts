import { couldNot } from '../shared/sentences';

/** null once the text is on the clipboard, else the sentence that says why not */
export async function writeClipboard(text: string, what: string): Promise<string | null> {
  if (!navigator.clipboard) return couldNot(`copy ${what}`, 'The clipboard is not available here.');
  try {
    await navigator.clipboard.writeText(text);
    return null;
  } catch (error) {
    return couldNot(`copy ${what}`, error instanceof Error ? error.message : String(error));
  }
}
