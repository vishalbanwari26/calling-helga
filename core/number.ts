// The market-location number (MaLo): 11 digits, the last one is a check digit.
// Rule: BDEW, "Identifikatoren in der Marktkommunikation" 1.2, sections 3.2, 3.3 and 8.1.

/** Check digit for the first ten digits: odd places count once, even places twice, up to the next ten. */
export function checkDigit(ten: string): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(ten[i]) * (i % 2 === 0 ? 1 : 2);
  return (10 - (sum % 10)) % 10;
}

/** Eleven digits, not starting with 0, and the check digit fits. */
export function isPossible(number: string): boolean {
  return /^[1-9]\d{10}$/.test(number) && checkDigit(number) === Number(number[10]);
}

const ONES: Record<string, number> = {
  null: 0, ein: 1, eins: 1, eine: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
  zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19,
};
const TENS: Record<string, number> = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
export const DIGIT_WORDS = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];

/** One German number word below 100 as digits ("siebenundvierzig" -> "47"), or null. */
export function wordToDigits(word: string): string | null {
  const w = word.toLowerCase();
  if (w in ONES) return String(ONES[w]);
  if (w in TENS) return String(TENS[w]);
  const m = /^(.+)und(.+)$/.exec(w);
  if (m && m[1] in ONES && m[2] in TENS && ONES[m[1]] > 0 && ONES[m[1]] < 10) return String(TENS[m[2]] + ONES[m[1]]);
  return null;
}

/** Every run of digits in a spoken or written sentence. Words that are not numbers end a run. */
export function digitRuns(text: string): string[] {
  const runs: string[] = [];
  let run = '';
  const end = () => { if (run) runs.push(run); run = ''; };
  for (const token of text.match(/\d+|\p{L}+/gu) ?? []) {
    const d = /^\d+$/.test(token) ? token : wordToDigits(token);
    if (d === null) end(); else run += d;
  }
  end();
  return runs;
}

/** The longest run of digits: what the caller would take as "the number". */
export function heardNumber(text: string): string {
  return digitRuns(text).reduce((a, b) => (b.length > a.length ? b : a), '');
}

/** Digit by digit, with pauses: how the agent reads a number back. */
export function readBack(number: string): string {
  return [...number].map((d) => DIGIT_WORDS[Number(d)]).join(', ');
}

/** In pairs, as many Germans say it: "fünfzig, einunddreißig". A leading zero is said as "null". */
export function inPairs(number: string): string {
  const tens = Object.keys(TENS).filter((k) => k !== 'dreissig');
  const say = (p: string): string => {
    if (p.length === 1) return DIGIT_WORDS[Number(p)];
    if (p[0] === '0') return `null ${DIGIT_WORDS[Number(p[1])]}`;
    const n = Number(p);
    if (n < 20) return Object.keys(ONES).find((k) => ONES[k] === n)!;
    const t = tens[Math.floor(n / 10) - 2];
    return n % 10 === 0 ? t : `${n % 10 === 1 ? 'ein' : DIGIT_WORDS[n % 10]}und${t}`;
  };
  return (number.match(/\d{1,2}/g) ?? []).map(say).join(', ');
}
