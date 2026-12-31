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

function makeNode(text = '') {
  const node = {
    children: [],
    style: {},
    isConnected: true,
    _text: text,
    get childElementCount() {
      return this.children.filter((c) => typeof c !== 'string').length;
    },
    get textContent() {
      return this.children.length
        ? this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('')
        : this._text;
    },
    set textContent(v) {
      this.children = [];
      this._text = String(v);
    },
    append(...items) {
      this.children.push(...items);
    },
    replaceChildren(...items) {
      this.children = [...items];
      this._text = '';
    },
  };
  return node;
}

function makeFlowEnv() {
  const moves = [];
  let pulses = 0;
  const orb = {
    state: 'idle',
    progress: 0,
    tint: 'rgba(82,245,204,0.38)',
    pulse() { pulses++; },
    moveTo(target, opts) { moves.push({ target, opts }); },
  };
  const home = makeNode();
  const answer = makeNode();
  const status = makeNode();
  const flow = new AnswerFlow({ orb, home, answer, status });
  return { flow, orb, home, answer, status, moves, getPulses: () => pulses };
}

test('AnswerFlow lifecycle, full-stop idempotency, and immediate cancellation', async () => {
  const savedDoc = globalThis.document;
  globalThis.document = { createElement: () => makeNode() };

  try {
    const { flow, orb, answer, status, moves, getPulses } = makeFlowEnv();

    flow.start('Searching');
    assert.equal(orb.state, 'working');
    assert.equal(orb.progress, 0);
    assert.equal(status.textContent, 'Searching');

    flow.found('1 found');
    assert.equal(getPulses(), 1);
    assert.equal(status.textContent, '1 found');

    flow.write('All good.');
    assert.equal(answer.textContent, 'All good.');

    // Cancel an in-flight check() immediately with finish()
    const cite = makeNode('[1]');
    const t0 = performance.now();
    const pending = flow.check(cite, { confirmed: true, progress: 1, text: 'Checked' });
    const firstVerdict = flow.finish({ verified: 'Done', warning: 'Check it' });
    await pending;
    assert.ok(performance.now() - t0 < 250, 'finish() should cancel pending check() immediately');
    assert.equal(firstVerdict, 'verified');
    assert.equal(orb.state, 'verified');
    assert.equal(status.textContent, 'Done');
    const stopMove1 = moves.at(-1);
    assert.equal(stopMove1.opts.place, 'stop');
    assert.equal(stopMove1.target.style.opacity, '0');

    // Calling finish() again keeps the orb on the hidden stop span instead of losing the period
    const secondVerdict = flow.finish({ verified: 'Done again' });
    assert.equal(secondVerdict, 'verified');
    assert.equal(moves.at(-1).opts.place, 'stop');
    assert.equal(moves.at(-1).target, stopMove1.target);

    // Calling fail() cancels an in-flight check() immediately and leaves orb in error state
    flow.start('Again');
    const t1 = performance.now();
    const pending2 = flow.check(cite, { confirmed: false, text: 'Bad' });
    flow.fail('Lost connection');
    await pending2;
    assert.ok(performance.now() - t1 < 250, 'fail() should cancel pending check() immediately');
    assert.equal(orb.state, 'error');
    assert.equal(status.textContent, 'Lost connection');
  } finally {
    if (savedDoc === undefined) delete globalThis.document;
    else globalThis.document = savedDoc;
  }
});

test('finish() marks a confirmed passage to the end, even when called twice or mid-check', async () => {
  const savedDoc = globalThis.document;
  const savedFrame = globalThis.requestAnimationFrame;
  const savedCancel = globalThis.cancelAnimationFrame;
  globalThis.document = { createElement: () => makeNode() };
  globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 8);
  globalThis.cancelAnimationFrame = clearTimeout;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const width = (el) => Number(/([\d.]+)% 100%/.exec(el.style.background ?? '')?.[1] ?? 0);

  try {
    const { flow } = makeFlowEnv();
    const part = makeNode();
    flow.start();
    flow.write('Yes.');
    const pending = flow.check(makeNode('[1]'), { confirmed: true, highlight: part });
    await wait(900); // past the slide, partway through marking
    assert.ok(width(part) > 0 && width(part) < 100, `was ${width(part)}`);
    flow.finish();
    await pending;
    await wait(100);
    const before = width(part);
    flow.finish(); // again, while the mark is still being completed
    await wait(20);
    assert.ok(width(part) >= before, 'the mark never moves back');
    await wait(480);
    assert.equal(width(part), 100);

    // Before marking has begun. An unconfirmed passage is never marked.
    const early = makeNode();
    const unconfirmed = makeNode();
    flow.start();
    flow.write('Maybe.');
    flow.check(makeNode('[1]'), { confirmed: true, highlight: early });
    flow.check(makeNode('[2]'), { confirmed: false, highlight: unconfirmed });
    assert.equal(flow.finish(), 'warning');
    await wait(480);
    assert.equal(width(early), 100);
    assert.equal(unconfirmed.style.background, undefined);

    // A new answer does not go on marking the old one.
    const old = makeNode();
    flow.start();
    flow.write('Old.');
    flow.check(makeNode('[1]'), { confirmed: true, highlight: old });
    flow.start();
    flow.finish();
    await wait(480);
    assert.equal(old.style.background, undefined);
  } finally {
    for (const [name, saved] of [['document', savedDoc], ['requestAnimationFrame', savedFrame], ['cancelAnimationFrame', savedCancel]]) {
      if (saved === undefined) delete globalThis[name];
      else globalThis[name] = saved;
    }
  }
});
