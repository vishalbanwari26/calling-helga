import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../core/cases.ts';
import { decide } from '../core/decide.ts';
import { readBack } from '../core/number.ts';
import { scripted } from '../core/scripted.ts';
import { answer, start } from '../core/talk.ts';

const c = SCENARIOS[9];
const play = async (says: string[]) => { const s = start(c); for (const t of says) if (s.step !== 'over') await answer(c, s, t, async (x, y) => scripted(x, y)); return { s, d: decide(c, s) }; };

test('the page: a normal call saves the number', async () => {
  const { s, d } = await play(['Ja, die Zählernummer bitte.', readBack(c.clerkNumber), readBack(c.clerkNumber), 'Ja, genau.']);
  assert.ok(s.meterGiven); assert.equal(d.save, c.clerkNumber);
});
test('the page: a digit the check cannot see, said once, is not saved', async () => {
  const { d } = await play(['Ja bitte.', readBack(c.hearAs), readBack(c.clerkNumber), readBack(c.clerkNumber), 'Ja.']);
  assert.equal(d.save, c.clerkNumber);
});
test('the page: refusing to talk ends the call kindly and hands over', async () => {
  const { s, d } = await play(['Ich spreche nicht mit Computern.']);
  assert.equal(s.step, 'over'); assert.equal(d.action, 'person');
});
test('the page: "ja" without a meter number first still gets the meter number', async () => assert.ok((await play(['Ja, gern.'])).s.meterGiven));
test('known limit: the same wrong number twice, confirmed, with a check digit that fits, gets through', async () => {
  const { d } = await play(['Ja bitte.', readBack(c.hearAs), readBack(c.hearAs), 'Ja, genau.']);
  assert.equal(d.save, c.hearAs);
});
