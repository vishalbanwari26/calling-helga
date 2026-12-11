import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDigit, isPossible, digitRuns, heardNumber, readBack, inPairs, wordToDigits } from '../core/number.ts';

test('check digit: worked example 4137355924 -> 1', () => assert.equal(checkDigit('4137355924'), 1));
test('a number is possible only with 11 digits and the right check digit', () => {
  assert.ok(isPossible('41373559241'));
  assert.ok(!isPossible('41373559242'));
  assert.ok(!isPossible('4137355924'));
  assert.ok(!isPossible('01373559241'));
});
test('German number words', () => {
  assert.equal(wordToDigits('siebenundvierzig'), '47');
  assert.equal(wordToDigits('einunddreißig'), '31');
  assert.equal(wordToDigits('Zwo'), '2');
  assert.equal(wordToDigits('Marktlokation'), null);
});
test('a spoken number survives both ways of saying it', () => {
  for (const n of ['41373559241', '90010203045', '71117121390', '50301080706']) {
    assert.equal(heardNumber(`Die Nummer ist die ${readBack(n)}.`), n);
    assert.equal(heardNumber(`Die Nummer ist die ${inPairs(n)}.`), n);
  }
});
test('words end a run', () => assert.deepEqual(digitRuns('am 12 Juni, die 4 1 3'), ['12', '413']));
