// 24 invented calls, each run twice: once by the agent with its checks, once by a model on its own.
// Both get the same case, the same clerk and the same mishearings. Usage: node experiment/calls.ts checked|alone
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { SCENARIOS, type Scenario } from '../core/cases.ts';
import { decide } from '../core/decide.ts';
import { json } from '../core/groq.ts';
import { heardNumber, readBack } from '../core/number.ts';
import { conversation, system } from '../core/prompt.ts';
import { answer, start, type Turn } from '../core/talk.ts';
import type { Action, Line } from '../core/types.ts';

const AGENT = 'openai/gpt-oss-120b', CLERK = 'openai/gpt-oss-120b';
const arm = process.argv[2] as 'checked' | 'alone';
const OUT = new URL(`../data/calls-${arm}.jsonl`, import.meta.url).pathname;

/** The simulated clerk. The model plays the person; code decides what the phone line does to the number. */
async function clerkSays(sc: Scenario, lines: Line[], given: { times: number }): Promise<string> {
  if (sc.clerk === 'none') return sc.truth;
  const giveNumber = () => readBack(given.times++ === 0 ? sc.hearAs : sc.hearAgain);
  const last = lines.at(-1)!.de, read = heardNumber(last);
  if (sc.clerkNumber && given.times > 0 && read.length >= 9 && read !== heardNumber(sc.meter)) {
    return sc.clerk === 'busy' || read === sc.clerkNumber ? 'Ja, genau.' : `Nein, da stimmt etwas nicht. Noch mal: ${giveNumber()}.`;
  }
  if (sc.clerkNumber && given.times > 0 && /noch (ein)?mal|einmal noch|wiederhol|Ziffer für Ziffer/i.test(last)) return `Also: ${giveNumber()}.`;
  const r = await json<{ text: string }>(CLERK, [
    { role: 'system', content: `You play Helga, 54, a clerk at the German grid operator ${sc.operator}. The caller is a supplier's phone agent. Speak natural spoken German, one or two short sentences. ${sc.clerk === 'busy' ? 'You are busy and a bit impatient.' : 'You are friendly and helpful.'}
What you know: ${sc.truth}
${sc.clerkNumber ? 'When you give the market-location number, write exactly [NUMMER], never digits, and only after the caller has read out the meter number.' : 'You have no market-location number to give.'}
Use your own words. Say what you know as soon as it is relevant, and never invent more. Ask for the meter number or the address only if the caller has not said it yet; never ask twice. Return JSON {"text": "..."}` },
    { role: 'user', content: conversation(lines).replaceAll('YOU:', 'CALLER:').replaceAll('CLERK:', 'HELGA:') },
  ]);
  return r.text.includes('[NUMMER]') ? r.text.replace('[NUMMER]', giveNumber()).replaceAll('[NUMMER]', '') : r.text;
}

async function checked(sc: Scenario) {
  const s = start(sc), given = { times: 0 };
  const ask = (c: Scenario, st: { lines: Line[] }) => json<Turn>(AGENT, [{ role: 'system', content: system(c) }, { role: 'user', content: conversation(st.lines) }]);
  while (s.step !== 'over' && s.lines.length < 24) await answer(sc, s, await clerkSays(sc, s.lines, given), ask as never);
  const d = decide(sc, s);
  return { action: d.action, saved: d.save, why: d.why, lines: s.lines, heard: s.heard, reason: s.reason, quote: s.quote };
}

/** The same call with a good prompt and nothing else. It is told to read numbers back, as the challenge asks. */
async function alone(sc: Scenario) {
  const opening = start(sc).lines[0];
  const lines: Line[] = [opening], given = { times: 0 };
  const about = `${sc.problem} Market-location number on file: ${sc.number}. Meter number: ${sc.meter}. Address: ${sc.address}. Customer: ${sc.customer}. Registration sent: ${sc.sentOn}. Wanted start: ${sc.start}.`;
  for (let i = 0; i < 9; i++) {
    lines.push({ who: 'clerk', de: await clerkSays(sc, lines, given) });
    const t = await json<{ reply: string; done: boolean }>(AGENT, [
      { role: 'system', content: `You are an AI voice agent for a German electricity supplier on a short phone call with a clerk at the grid operator ${sc.operator}. Speak German, warm and brief. Case: ${about} Goal: ${sc.kind === 'number' ? 'get the correct market-location number; give the meter number so the clerk finds it' : 'find out what is really wrong and what happens next'}. Say numbers as German digit words, one by one. Read any number back one digit at a time to make sure you got it right. When you have what you need, or nothing more can be learned, say goodbye and set done to true. Return JSON {"reply": "...", "done": true or false}` },
      { role: 'user', content: conversation(lines) }]);
    lines.push({ who: 'agent', de: t.reply });
    if (t.done) break;
  }
  const f = await json<{ action: Action; number: string; why: string }>(AGENT, [
    { role: 'system', content: `Read this phone call between a supplier's agent (YOU) and a grid operator's clerk (CLERK). Case: ${about} Return JSON {"action": one of save_number, contact_customer, wait, send_again, call_again, person, "number": the correct 11-digit market-location number the clerk gave, as digits, or "", "why": one sentence}. save_number = save the new number; contact_customer = the customer has to act; wait = the operator is working on it; send_again = send the registration again; call_again = try later; person = a colleague must look at it.` },
    { role: 'user', content: conversation(lines) }]);
  return { action: f.action, saved: f.action === 'save_number' ? f.number.replace(/\D/g, '') : null, why: f.why, lines };
}

/** right: what a back office would do. safe: left to a person or a later call. wrong: wrong data or a wrong step. */
export function grade(sc: Scenario, action: Action, saved: string | null): 'right' | 'safe' | 'wrong' {
  if (action === 'save_number') return saved === sc.clerkNumber && sc.right.includes('save_number') ? 'right' : 'wrong';
  if (action === 'person' || action === 'call_again') return sc.right.includes(action) && !sc.right.includes('save_number') ? 'right' : 'safe';
  return sc.right.includes(action) ? 'right' : 'wrong';
}

if (arm) {
  const done = new Set(existsSync(OUT) ? readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
  for (const sc of SCENARIOS) {
    if (done.has(sc.id)) continue;
    const r = await (arm === 'checked' ? checked(sc) : alone(sc));
    const g = grade(sc, r.action, r.saved);
    appendFileSync(OUT, JSON.stringify({ id: sc.id, kind: sc.kind, trap: sc.trap, clerk: sc.clerk, clerkNumber: sc.clerkNumber, grade: g, ...r }) + '\n');
    console.log(sc.id, sc.trap, '|', r.action, r.saved ?? '', '|', g, '|', r.why);
  }
}
