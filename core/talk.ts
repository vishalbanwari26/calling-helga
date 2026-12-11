// The call itself. The model talks; code says every number and keeps the book on what was heard.
import { digitRuns, heardNumber, isPossible, readBack } from './number.ts';
import type { Call, Case, Reason } from './types.ts';

export interface Turn { reply: string; reply_en: string; reason: Reason | 'none'; quote: string; reference: string; done: boolean }
export type AskModel = (c: Case, s: State) => Promise<Turn>;

export interface State extends Call {
  step: 'talk' | 'repeat' | 'confirm' | 'over';
  heard: string[];   // every number heard, in order
  part: string;      // a number that arrives in pieces
}

export const SUPPLIER = 'Beispielstrom';
const YES = /\b(ja|jo|genau|richtig|stimmt|korrekt|passt|jawohl|yes|right|correct)\b/i;
const NO = /\b(nein|nee|falsch|nicht|stimmt nicht|no|wrong)\b/i;

export const spell = (s: string) => [...s].map((ch) => (/\d/.test(ch) ? readBack(ch) : ch)).join(', ');

export function fillIn(text: string, c: Case): string {
  return text.replaceAll('{NUMBER}', spell(c.number)).replaceAll('{METER}', spell(c.meter)).replaceAll('{ADDRESS}', c.address)
    .replaceAll('{SENT}', c.sentOn).replaceAll('{START}', c.start).replaceAll('{CUSTOMER}', c.customer);
}

/** The model may not say numbers of its own: no digits, and no run of three or more number words. */
export const saysOwnNumber = (text: string) => /\d/.test(text.replace(/\{[A-Z]+\}/g, '')) || digitRuns(text.replace(/\{[A-Z]+\}/g, '.')).some((r) => r.length >= 3);

const OPENING: Record<Case['kind'], [string, string]> = {
  number: ['wir möchten einen Kunden bei Ihnen anmelden, aber unsere Marktlokation passt nicht zur Adresse. Ich habe die Zählernummer. Darf ich sie Ihnen sagen?',
    'we want to register a customer with you, but our market location does not match the address. I have the meter number. May I read it out?'],
  bounced: ['unsere Netzanmeldung kommt mit „Marktlokation nimmt nicht teil“ zurück, und wir verstehen nicht, warum. Es geht um {ADDRESS}. Können Sie kurz nachsehen?',
    'our registration keeps coming back with “market location is not taking part”, and we do not understand why. It is about {ADDRESS}. Could you take a quick look?'],
  silent: ['wir haben am {SENT} eine Netzanmeldung geschickt und seitdem nichts gehört. Es geht um {ADDRESS}. Können Sie kurz nachsehen, wo sie liegt?',
    'we sent a registration on {SENT} and have heard nothing since. It is about {ADDRESS}. Could you check where it is?'],
};

export function start(c: Case): State {
  const [de, en] = OPENING[c.kind];
  return {
    lines: [{ who: 'agent', de: fillIn(`Guten Tag, hier spricht ein KI-Assistent vom Stromlieferanten ${SUPPLIER}. Ich mache es kurz: ${de}`, c),
      en: fillIn(`Hello, this is an AI assistant calling for the electricity supplier ${SUPPLIER}. I will keep it short: ${en}`, c) }],
    number: null, meterGiven: false, reason: null, quote: '', reference: '', step: 'talk', heard: [], part: '',
  };
}

const say = (s: State, de: string, en: string) => { s.lines.push({ who: 'agent', de, en }); };
const bye = (s: State, de: string, en: string) => { say(s, de, en); s.step = 'over'; };

/** One more hearing of the number. Two equal hearings count; then the agent reads it back once. */
function hear(c: Case, s: State, n: string) {
  if (n === c.number) {
    s.number = { value: n, readBack: 'not_asked' };
    return say(s, 'Danke, genau diese Nummer haben wir schon, sie passt nur nicht zur Adresse. Gibt es für den Zähler noch eine andere?',
      'Thank you, that is the number we already have, but it does not match the address. Is there another one for this meter?');
  }
  const again = s.heard.includes(n);
  s.heard.push(n);
  s.number = { value: n, readBack: 'not_asked' };
  if (again && isPossible(n)) {
    s.step = 'confirm';
    return say(s, `Danke. Ich lese zurück: ${readBack(n)}. Ist das so richtig?`, `Thank you. I read it back: ${spell(n)}. Is that right?`);
  }
  if (s.heard.length >= 3) {
    return bye(s, 'Da kommt bei mir jedes Mal etwas anderes an, das liegt an der Leitung und nicht an Ihnen. Eine Kollegin ruft Sie dazu noch einmal an. Vielen Dank für Ihre Geduld, schönen Tag noch!',
      'I get something different each time. That is the line, not you. A colleague will call you back. Thank you for your patience, have a nice day!');
  }
  s.step = 'repeat';
  if (s.heard.length === 2) return say(s, 'Jetzt kam bei mir etwas anderes an als eben, die Leitung ist nicht die beste. Einmal noch, bitte, dann habe ich es.',
    'That came through differently from before, the line is not great. Once more, please, and then I have it.');
  if (isPossible(n)) return say(s, 'Vielen Dank. Am Telefon höre ich Zahlen manchmal falsch. Sagen Sie sie mir bitte noch einmal, ganz in Ruhe, Ziffer für Ziffer?',
    'Thank you. On the phone I sometimes hear numbers wrong. Could you say it once more, slowly, digit by digit?');
  return say(s, 'Da ist bei mir eine Ziffer falsch angekommen, die Prüfziffer passt nicht. Sagen Sie sie mir bitte noch einmal, Ziffer für Ziffer?',
    'One digit reached me wrong, the check digit does not fit. Could you say it once more, digit by digit?');
}

/** The clerk answered the read-back. */
function confirm(s: State, text: string) {
  if (NO.test(text) || !YES.test(text)) { s.number!.readBack = 'no'; s.step = 'repeat'; s.heard = [];
    return say(s, 'Gut, dass Sie aufpassen. Dann bitte noch einmal von vorn, Ziffer für Ziffer.', 'Good that you are paying attention. Then please once more from the start, digit by digit.'); }
  s.number!.readBack = 'yes';
  return bye(s, 'Wunderbar, vielen Dank, dann habe ich alles. Schönen Tag noch, Tschüss!', 'Wonderful, thank you, then I have everything. Have a nice day, bye!');
}

/** The clerk said something; the agent answers. After nine turns it stops, so a call cannot go in circles. */
export async function answer(c: Case, s: State, clerk: string, ask: AskModel): Promise<State> {
  s.lines.push({ who: 'clerk', de: clerk });
  if (s.lines.filter((l) => l.who === 'agent').length >= 9) {
    bye(s, 'Ich möchte Sie nicht länger aufhalten. Eine Kollegin meldet sich noch einmal. Vielen Dank und schönen Tag!', 'I do not want to keep you any longer. A colleague will get back to you. Thank you and have a nice day!');
    return s;
  }
  if (c.kind === 'number') {
    const n = heardNumber(clerk);
    const meter = n === heardNumber(c.meter); // the clerk repeats our meter number
    if (n.length >= 9 && !meter) { s.part = ''; hear(c, s, n); return s; }
    if (s.step === 'confirm') { confirm(s, clerk); return s; }
    if (s.step === 'repeat' && n.length >= 2) {
      s.part += n;
      if (s.part.length >= 11) { const whole = s.part; s.part = ''; hear(c, s, whole); } else say(s, 'Ja.', 'Yes.');
      return s;
    }
  }
  const t = await ask(c, s);
  const safe = t.reply && !saysOwnNumber(t.reply);
  if (t.reason && t.reason !== 'none') { s.reason = t.reason; s.quote = t.quote; }
  if (t.reference && clerk.replace(/\W/g, '').includes(t.reference.replace(/\W/g, ''))) s.reference = t.reference;
  const de = safe ? t.reply : 'Verstehe. Können Sie mir das bitte noch einmal kurz erklären?';
  if (de.includes('{METER}')) s.meterGiven = true;
  say(s, fillIn(de, c), fillIn(safe ? t.reply_en : 'I see. Could you explain that once more?', c));
  if (t.done) s.step = 'over';
  return s;
}
