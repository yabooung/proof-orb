import test from 'node:test';
import assert from 'node:assert/strict';
import { STATES, PALETTES, breathAt, parseHex, parseProgress, targetFor } from '../src/proof-orb.js';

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

test('a breath is continuous, stays within 0..1 and ends in a rest', () => {
  let before = breathAt(0);
  for (let i = 1; i <= 1000; i++) {
    const b = breathAt((i / 1000) % 1);
    assert.ok(b >= 0 && b <= 1);
    assert.ok(Math.abs(b - before) < 0.01, `jump at ${i}`);
    before = b;
  }
  assert.equal(breathAt(0.4), 1);
  assert.equal(breathAt(0.95), 0);
});

test('progress text is read safely', () => {
  for (const [text, want] of [[null, 0], ['', 0], ['abc', 0], ['-1', 0], ['0.5', 0.5], ['7', 1], ['Infinity', 0]]) {
    assert.equal(parseProgress(text), want, String(text));
  }
});

test('colours are checked', () => {
  assert.deepEqual(parseHex('#FF0000'), [1, 0, 0]);
  for (const bad of ['red', '#FFF', '', undefined]) assert.throws(() => parseHex(bad), TypeError);
  for (const p of Object.values(PALETTES)) assert.equal(p.map(parseHex).length, 4);
});

test('idle cannot be mistaken for verified', () => {
  // Verified leans green and idle leans blue.
  for (const i of [0, 1, 2]) {
    const [, g, b] = parseHex(PALETTES.idle[i]);
    assert.ok(b > g, PALETTES.idle[i]);
    const [, vg, vb] = parseHex(PALETTES.verified[i]);
    assert.ok(vg > vb, PALETTES.verified[i]);
  }
});
