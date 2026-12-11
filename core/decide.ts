import { isPossible } from './number.ts';
import type { Action, Call, Case, Decision, Line, Reason } from './types.ts';

/** The clerk really said this (case, spacing and punctuation aside). */
export function wasSaid(quote: string, lines: Line[]): boolean {
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
  const q = plain(quote);
  return q.length >= 8 && lines.some((l) => l.who === 'clerk' && plain(l.de).includes(q));
}

/** Why this number may NOT be saved, or null if it may. */
export function whyNotSave(c: Case, call: Call): string | null {
  const n = call.number;
  if (!n) return 'the clerk gave no number';
  if (n.value === c.number) return 'it is the number we already had';
  if (!isPossible(n.value)) return 'the check digit does not fit';
  if (n.readBack !== 'yes') return 'the clerk did not confirm it';
  if (!call.meterGiven) return 'we never gave the meter number, so it may be another flat';
  return null;
}

/** What each reason leads to. A reason that is not listed goes to a person. */
const NEXT: Partial<Record<Reason, Action>> = {
  meter_removed: 'contact_customer', in_progress: 'wait', never_arrived: 'send_again',
  clerk_does_not_know: 'call_again', no_person: 'call_again',
};

/** After the call: one next action. Anything unclear goes to a person. */
export function decide(c: Case, call: Call): Decision {
  const person = (why: string): Decision => ({ action: 'person', save: null, why });
  if (c.kind === 'number' && call.number) {
    const no = whyNotSave(c, call);
    return no ? person(no) : { action: 'save_number', save: call.number.value, why: 'confirmed, and the check digit fits' };
  }
  const next = call.reason ? NEXT[call.reason] : undefined;
  if (!next) return person(call.reason ? 'this reason needs a person' : 'no clear reason');
  if (call.reason !== 'no_person' && !wasSaid(call.quote, call.lines)) return person("the reason is not in the clerk's own words");
  return { action: next, save: null, why: call.quote };
}
