import test from 'node:test';
import assert from 'node:assert/strict';
import { STATES, breathAt, checkTheme, defineLabels, defineTheme, parseHex, parseProgress, shadesOf, targetFor, themeNames } from '../src/proof-orb.js';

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

test('micro verified dots settle completely to save GPU work', () => {
  assert.equal(targetFor('verified', 0, 8).flow, 0);
  assert.equal(targetFor('verified', 0, 8).lift, 0);
  assert.equal(targetFor('verified', 0, 8, false, true).breath, 0);
  assert.equal(targetFor('verified', 0, 28).flow, 1);
  assert.equal(targetFor('verified', 0, 28).breath, 0);
  assert.equal(targetFor('verified', 0, 28).lift, 0.5);
  assert.ok(targetFor('verified', 0, 28, false, true).breath > 0);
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
  assert.match(checkTheme({ idle: '#D42621' }).join(), /"idle" and "error"/);
  assert.match(checkTheme({ idle: '#F08F0A' }).join(), /"idle" and "warning"/);
  assert.match(checkTheme({ working: '#13CFB0' }).join(), /"working" and "verified"/);
  assert.match(checkTheme({ verified: '#7A7A1E', error: '#B0552A' }).join(), /red from green/);
  // Protanopia (red-blind) check catches pale grey idle vs light mint verified.
  assert.match(
    checkTheme({ idle: ['#9AA3B0', '#C5CCD6', '#E6EAF0', '#FFFFFF'], verified: '#1FC492' }).join(),
    /red from green/,
  );
  const [problems, said] = quietly(() => defineTheme('bad', { idle: '#12D1B3' }));
  assert.equal(problems.length, 1);
  assert.equal(said.length, 1);
});

test('a theme can be made from single colours', () => {
  const [problems] = quietly(() => defineTheme('brand', { working: '#5B4BD6', verified: '#19B88A' }));
  assert.deepEqual(problems, []);
  assert.ok(themeNames().includes('brand'));
  assert.throws(() => defineTheme('', { working: '#5B4BD6' }), /non-empty string/);
  assert.throws(() => defineTheme('x', null), /expected an object/);
  assert.throws(() => checkTheme(null), /expected an object/);
  assert.throws(() => defineTheme('x', { finished: '#FFFFFF' }), /unknown palette/);
  assert.throws(() => defineTheme('x', { working: ['#FFFFFF'] }), /one colour or four/);
  assert.ok(!themeNames().includes('x'));
});

test('defineLabels validates inputs without mutating STATES', () => {
  assert.throws(() => defineLabels(null), /expected an object/);
  assert.throws(() => defineLabels({ nope: 'x' }), /unknown state/);
  assert.throws(() => defineLabels({ idle: 123 }), /must be a string/);
  defineLabels({ verified: '확인됨' });
  assert.equal(STATES.verified, 'Verified');
  defineLabels({ verified: STATES.verified });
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

function createStyle() {
  const map = new Map();
  const proxy = new Proxy({}, {
    get(_, prop) {
      if (prop === 'setProperty') return (k, v, p = '') => map.set(k, [String(v), p]);
      if (prop === 'getPropertyValue') return (k) => map.get(k)?.[0] ?? '';
      if (prop === 'getPropertyPriority') return (k) => map.get(k)?.[1] ?? '';
      if (prop === 'removeProperty') return (k) => map.delete(k);
      const cssKey = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      return map.get(cssKey)?.[0] ?? '';
    },
    set(_, prop, val) {
      const cssKey = String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      if (val === '' || val == null) map.delete(cssKey);
      else map.set(cssKey, [String(val), '']);
      return true;
    },
  });
  return proxy;
}

test('ProofOrb lifecycle, inline moveTo fallback, style restoration, and null 2D context safety', async () => {
  class StubElement {
    constructor() {
      this._attrs = new Map();
      this.style = createStyle();
      this.clientWidth = 28;
      this.clientHeight = 28;
      this.isConnected = true;
      this._internals = { role: '', ariaLabel: '' };
    }
    attachInternals() { return this._internals; }
    attachShadow() {
      return {
        adoptedStyleSheets: [],
        appendChild(el) { return el; },
      };
    }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    setAttribute(k, v) {
      const prev = this.getAttribute(k);
      const next = String(v);
      this._attrs.set(k, next);
      this.attributeChangedCallback?.(k, prev, next);
    }
    toggleAttribute(k, force) {
      const has = this._attrs.has(k);
      const want = force === undefined ? !has : Boolean(force);
      const prev = this.getAttribute(k);
      if (want) this._attrs.set(k, '');
      else this._attrs.delete(k);
      this.attributeChangedCallback?.(k, prev, this.getAttribute(k));
    }
    getBoundingClientRect() {
      return { left: 10, top: 20, right: 38, bottom: 48, width: 28, height: 28 };
    }
  }

  const savedGlobals = {
    HTMLElement: globalThis.HTMLElement,
    document: globalThis.document,
    getComputedStyle: globalThis.getComputedStyle,
  };
  globalThis.HTMLElement = StubElement;
  globalThis.document = {
    body: { isConnected: true },
    createElement() {
      return { width: 0, height: 0, style: createStyle(), getContext() { return null; } };
    },
  };
  globalThis.getComputedStyle = () => ({ color: 'rgb(240, 240, 240)' });

  try {
    const mod = await import('../src/proof-orb.js?dom-test');
    const orb = new mod.ProofOrb();
    orb.connectedCallback();

    // Default state, localized labels, and palette reset
    assert.equal(orb.state, 'idle');
    mod.defineLabels({ working: '확인 중' });
    orb.state = 'working';
    assert.equal(orb.label, '확인 중');
    assert.equal(orb._internals.ariaLabel, '확인 중');

    const defaultTint = orb.tint;
    orb.palettes = { verified: '#00AA55' };
    assert.notEqual(orb.tint, defaultTint);
    orb.palettes = null;
    assert.equal(orb.tint, defaultTint);

    // _frame() runs safely without crashing even when 2D canvas context is null (JSDOM)
    assert.doesNotThrow(() => orb._frame(0.016));
    assert.equal(orb._dark, true);

    // moveTo() saves prior inline styles, falls back to bounding rect for inline elements, and restores on moveTo(null)
    orb.style.setProperty('width', '48px', 'important');
    orb.style.setProperty('height', '48px');
    orb.style.setProperty('margin', '6px');

    const inlineTarget = {
      isConnected: true,
      clientHeight: 0, // inline elements always have clientHeight === 0
      getBoundingClientRect: () => ({ left: 50, top: 80, right: 90, bottom: 98, width: 40, height: 18 }),
      getClientRects: () => [{ left: 50, top: 80, right: 90, bottom: 98, width: 40, height: 18 }],
    };
    orb.moveTo(inlineTarget);
    assert.equal(orb._trip.size, 18);
    assert.equal(orb.style.position, 'absolute');

    orb.moveTo(null);
    assert.equal(orb.style.getPropertyValue('width'), '48px');
    assert.equal(orb.style.getPropertyPriority('width'), 'important');
    assert.equal(orb.style.getPropertyValue('height'), '48px');
    assert.equal(orb.style.getPropertyValue('margin'), '6px');
    assert.equal(orb.style.getPropertyValue('position'), '');

    orb.disconnectedCallback();
    assert.equal(orb._seen, false);
  } finally {
    for (const [k, v] of Object.entries(savedGlobals)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
});
