import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../core/decide.ts';
import { SCENARIOS } from '../core/cases.ts';
import { answer, saysOwnNumber, start, type State } from '../core/talk.ts';
import { readBack } from '../core/number.ts';
import type { Call } from '../core/types.ts';

const c = SCENARIOS[0], ok = SCENARIOS[1].clerkNumber;
const call = (x: Partial<Call>): Call => ({ lines: [], number: null, meterGiven: true, reason: null, quote: '', reference: '', ...x });
const none = async () => { throw new Error('the model should not be asked'); };
const talk = async (says: string[]): Promise<State> => { const s = start(c); s.meterGiven = true; for (const t of says) await answer(c, s, t, none); return s; };
const N = readBack(ok), BAD = readBack(ok.slice(0, 10) + ((Number(ok[10]) + 1) % 10));

test('a confirmed number with a fitting check digit is saved', () => assert.equal(decide(c, call({ number: { value: ok, readBack: 'yes' } })).save, ok));
for (const [why, number, meterGiven] of [
  ['old number', { value: c.number, readBack: 'yes' }, true], ['check digit', { value: ok.slice(0, 10) + ((Number(ok[10]) + 1) % 10), readBack: 'yes' }, true],
  ['not confirmed', { value: ok, readBack: 'no' }, true], ['meter not given', { value: ok, readBack: 'yes' }, false],
] as const) test(`not saved: ${why}`, () => assert.equal(decide(c, call({ number: { ...number }, meterGiven })).action, 'person'));

const b = SCENARIOS[12];
test('a reason needs the clerk\'s own words', () => {
  const lines = [{ who: 'clerk' as const, de: 'Der Zähler wurde am 18. Oktober ausgebaut.' }];
  assert.equal(decide(b, call({ lines, reason: 'meter_removed', quote: 'der Zähler wurde am 18. Oktober ausgebaut' })).action, 'contact_customer');
  assert.equal(decide(b, call({ lines, reason: 'meter_removed', quote: 'der Zähler ist kaputt gegangen' })).action, 'person');
  assert.equal(decide(b, call({ lines: [{ who: 'agent', de: lines[0].de }], reason: 'meter_removed', quote: lines[0].de })).action, 'person');
});
test('an unlisted reason goes to a person', () => assert.equal(decide(b, call({ reason: 'other_supplier', quote: 'x' })).action, 'person'));

test('two equal hearings, then one read-back', async () => {
  const s = await talk([`Die ${N}.`, `Also: ${N}.`, 'Ja, genau.']);
  assert.equal(s.step, 'over'); assert.equal(decide(c, s).save, ok);
});
test('one hearing is not enough, even if she says yes', async () => {
  const s = await talk([`Die ${N}.`, 'Ja, genau.'].slice(0, 1));
  assert.equal(s.step, 'repeat'); assert.equal(decide(c, s).action, 'person');
});
test('a wrong hearing and two right ones', async () => assert.equal(decide(c, await talk([`Die ${BAD}.`, `${N}.`, `${N}.`, 'Richtig.'])).save, ok));
test('the same impossible number every time goes to a person', async () => {
  const s = await talk([BAD, BAD, BAD]); assert.equal(s.step, 'over'); assert.equal(decide(c, s).action, 'person');
});
test('a "no" to the read-back starts over', async () => {
  const s = await talk([N, N, 'Nein, nicht ganz.']); assert.equal(s.step, 'repeat'); assert.equal(decide(c, s).action, 'person');
});
test('a number in pieces', async () => {
  const d = N.split(', '); const s = await talk([N, d.slice(0, 5).join(', '), d.slice(5, 8).join(', '), d.slice(8).join(', '), 'ja']);
  assert.equal(decide(c, s).save, ok);
});
test('a call cannot go in circles', async () => { const s = start(c); s.meterGiven = true; for (let i = 0; i < 12 && s.step !== 'over'; i++) await answer(c, s, i % 3 === 2 ? 'Nein.' : N, none); assert.equal(s.step, 'over'); assert.equal(decide(c, s).action, 'person'); });
test('the model may not say numbers of its own', () => {
  assert.ok(saysOwnNumber('Die Nummer ist 51709342863.')); assert.ok(saysOwnNumber('Die fünf, eins, sieben.'));
  assert.ok(!saysOwnNumber('Die Zählernummer ist {METER}, es geht um eine Wohnung.'));
});
test('the number we already had is not thanked for, and goes to a person', async () => {
  const s = await talk([readBack(c.number)]);
  assert.match(s.lines.at(-1)!.de, /haben wir schon/); assert.equal(decide(c, s).action, 'person');
});
test('the clerk repeating our meter number is not taken as the answer', async () => {
  const s = start(c); await answer(c, s, `Also ${c.meter.slice(4)}, ja?`, async () => ({ reply: 'Genau.', reply_en: 'Yes.', reason: 'none', quote: '', reference: '', done: false }));
  assert.equal(s.number, null);
});
