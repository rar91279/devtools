// Word and front coding for the framework class name list, shared by the generator and its unit test
export const CODES = '!#%&()*+,-./:;<=>?@[]^|}~';

const MAX_PREFIX = 9;
const CANDIDATE_WORDS = /[A-Z][a-z]+|[A-Z]+(?![a-z])|[a-z]+/g;

// Each sorted name keeps a digit for the characters it shares with the name before it, never splitting before a digit
const frontCode = (names: readonly string[]): string[] => {
  let previous = '';
  return names.map((name) => {
    let shared = 0;
    while (shared < MAX_PREFIX && shared < name.length - 1 && name[shared] === previous[shared]) shared++;
    while (shared && /\d/.test(name[shared])) shared--;
    previous = name;
    return shared > 1 ? `${shared}${name.slice(shared)}` : name;
  });
};

const occurrences = (entries: readonly string[], word: string): number => entries.reduce((sum, entry) => sum + entry.split(word).length - 1, 0);

export const encodeNames = (names: readonly string[]): { words: string[]; coded: string } => {
  const bad = names.find((name) => !/^[A-Za-z_$][\w$]*$/.test(name));
  if (bad) throw new Error(`framework name ${bad} holds a character the coding uses`);
  let entries = frontCode(names);
  const words: string[] = [];
  for (const code of CODES) {
    let best = '';
    let gain = 0;
    for (const word of new Set(entries.flatMap((entry) => entry.match(CANDIDATE_WORDS) ?? []))) {
      const wordGain = occurrences(entries, word) * (word.length - 1) - word.length - 1;
      if (wordGain > gain) [best, gain] = [word, wordGain];
    }
    if (!best) break;
    words.push(best);
    entries = entries.map((entry) => entry.split(best).join(code));
  }
  return { words, coded: entries.join(' ') };
};

// A JavaScript expression that decodes the list once into a Set
export const namesExpression = (names: readonly string[]): string => {
  const { words, coded } = encodeNames(names);
  return `((w,p='')=>new Set(\`${coded}\`.split(' ').map((e)=>(e=e.replace(/[^\\w$]/g,(c)=>w['${CODES}'.indexOf(c)]),p=/^\\d/.test(e)?p.slice(0,+e[0])+e.slice(1):e))))('${words.join(' ')}'.split(' '))`;
};
