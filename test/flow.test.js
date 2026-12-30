import test from 'node:test';
import assert from 'node:assert/strict';
import { AnswerFlow, ease, splitWords, verdict } from '../src/flow.js';
import { pointFor, spring } from '../src/proof-orb.js';

test('an answer is verified only when everything was checked and confirmed', () => {
  assert.equal(verdict([true, true]), 'verified');
  assert.equal(verdict([true, false]), 'warning');
  assert.equal(verdict([]), 'warning');
});

test('splitting keeps every character', () => {
  for (const text of ['one two', '  a\n b ', 'word', '', '한국어 문장입니다.']) {
    assert.equal(splitWords(text).join(''), text);
  }
});

test('the spring arrives without passing its goal, even at a low frame rate', () => {
  for (const dt of [1 / 120, 1 / 60, 0.034]) {
    for (const speed of [9, 13, 20, 55]) {
      const o = { x: 0, vx: 0 };
      let most = 0;
      for (let t = 0; t < 2; t += dt) {
        spring(o, 'x', 100, speed, dt);
        most = Math.max(most, o.x);
      }
      assert.ok(Math.abs(o.x - 100) < 0.1, `ends at ${o.x}`);
      assert.ok(most <= 100.01, `peaks at ${most}`);
    }
  }
});

test('places around a target', () => {
  const box = { left: 10, right: 30, top: 100, width: 20, height: 10 };
  assert.deepEqual(pointFor(box), [20, 105]);
  assert.deepEqual(pointFor(box, { place: 'after', gap: 5 }), [35, 105]);
  assert.deepEqual(pointFor(box, { place: 'before', gap: 5 }), [5, 105]);
  assert.equal(pointFor(box, { place: 'under', along: 0 })[0], 10);
  assert.equal(pointFor(box, { place: 'under', along: 1 })[0], 30);
  assert.ok(pointFor(box, { place: 'under' })[1] > 110);
});

test('easing runs from 0 to 1', () => {
  assert.equal(ease(0), 0);
  assert.equal(ease(0.5), 0.5);
  assert.equal(ease(1), 1);
});

test('can be imported on a server', () => assert.equal(typeof AnswerFlow, 'function'));
