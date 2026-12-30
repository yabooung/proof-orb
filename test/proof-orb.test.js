import test from 'node:test';
import assert from 'node:assert/strict';
import { STATES, breathAt, checkTheme, defineTheme, parseHex, parseProgress, shadesOf, targetFor, themeNames } from '../src/proof-orb.js';

test('imports on a server, where there is no DOM', () => {
  assert.equal(globalThis.HTMLElement, undefined);
});

test('only "verified" ever looks verified', () => {
  assert.equal(targetFor('verified').level, 1);
  for (const state of Object.keys(STATES).filter((s) => s !== 'verified')) {
    for (const progress of [0, 0.5, 1]) {
      assert.ok(targetFor(state, progress).level <= 0.6, `${state} at ${progress}`);
    }
  }
});

test('progress raises the level only while working', () => {
  const levels = [0, 0.25, 0.5, 0.75, 1].map((p) => targetFor('working', p).level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
  assert.equal(levels[0], 0);
  assert.equal(targetFor('warning', 1).level, 0);
  assert.equal(targetFor('error', 1).level, 0);
});

test('warning is hollow, and error does not move', () => {
  assert.equal(targetFor('warning').hole, 1);
  assert.equal(targetFor('error').breath, 0);
  assert.equal(targetFor('error').flow, 0);
});

test('an unknown state makes no claim', () => {
  assert.equal(targetFor('nonsense').palette, 'idle');
  assert.equal(targetFor('nonsense').level, 0);
});

test('small orbs breathe deeper, quiet ones shallower', () => {
  assert.ok(targetFor('idle', 0, 20).breath > targetFor('idle', 0, 80).breath);
  assert.ok(targetFor('idle', 0, 20, true).breath < targetFor('idle', 0, 20).breath);
});

test('a breath is one even wave with no jump and no rest', () => {
  assert.equal(breathAt(0), 0);
  assert.equal(breathAt(0.5), 1);
  let before = breathAt(0);
  for (let i = 1; i <= 1000; i++) {
    const p = i / 1000, b = breathAt(p % 1);
    assert.ok(b >= 0 && b <= 1);
    assert.ok(Math.abs(b - before) < 0.0032, `jump at ${p}`);
    assert.ok(Math.abs(b - breathAt(1 - p)) < 1e-9, `uneven at ${p}`);
    before = b;
  }
});

test('progress text is read safely', () => {
  for (const [text, want] of [[null, 0], ['', 0], ['abc', 0], ['-1', 0], ['0.5', 0.5], ['7', 1], ['Infinity', 0]]) {
    assert.equal(parseProgress(text), want, String(text));
  }
});

test('colours are checked', () => {
  assert.deepEqual(parseHex('#FF0000'), [1, 0, 0]);
  for (const bad of ['red', '#FFF', '', undefined]) assert.throws(() => parseHex(bad), TypeError);
});

const quietly = (run) => {
  const { warn } = console;
  const said = [];
  console.warn = (m) => said.push(m);
  try {
    return [run(), said];
  } finally {
    console.warn = warn;
  }
};

test('no built-in theme has states that look alike', async () => {
  // Defining them prints a warning for every problem, so load a fresh copy and listen.
  const { warn } = console;
  const said = [];
  console.warn = (m) => said.push(m);
  const fresh = await import('../src/proof-orb.js?again');
  console.warn = warn;
  assert.deepEqual(said, []);
  assert.deepEqual(fresh.checkTheme({}), []);
  assert.deepEqual(themeNames(), ['mint', 'forest', 'violet', 'graphite']);
});

test('a theme that could mislead is reported', () => {
  assert.match(checkTheme({ idle: '#12D1B3' }).join(), /"idle" and "verified"/);
  assert.match(checkTheme({ working: '#13CFB0' }).join(), /"working" and "verified"/);
  assert.match(checkTheme({ verified: '#7A7A1E', error: '#B0552A' }).join(), /red from green/);
  const [problems, said] = quietly(() => defineTheme('bad', { idle: '#12D1B3' }));
  assert.equal(problems.length, 1);
  assert.equal(said.length, 1);
});

test('a theme can be made from single colours', () => {
  const [problems] = quietly(() => defineTheme('brand', { working: '#5B4BD6', verified: '#19B88A' }));
  assert.deepEqual(problems, []);
  assert.ok(themeNames().includes('brand'));
  assert.throws(() => defineTheme('x', { finished: '#FFFFFF' }), /unknown palette/);
  assert.throws(() => defineTheme('x', { working: ['#FFFFFF'] }), /one colour or four/);
  assert.ok(!themeNames().includes('x'));
});

test('shades keep the given colour second and run from dark to light', () => {
  for (const hex of ['#0D5CE6', '#1D4D3A', '#FFFFFF', '#000000', '#FFD400']) {
    const shades = shadesOf(hex);
    assert.deepEqual(shades[1], parseHex(hex));
    const light = shades.map(([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b);
    for (let i = 1; i < 4; i++) assert.ok(light[i] >= light[i - 1] - 0.05, `${hex}: ${light}`);
    assert.ok(shades.flat().every((v) => v >= 0 && v <= 1));
  }
});
