/*! proof-orb | MIT License
 * A small breathing orb that shows whether an AI answer has been checked.
 *
 *   <proof-orb state="working" progress="0.5"></proof-orb>
 *
 * One file, no dependencies, no build step.
 */

/** What each colour means. Keep these meanings; change the colours if you like. */
export const STATES = Object.freeze({
  idle: 'Idle',
  working: 'Working, not verified yet',
  waiting: 'Waiting for your reply',
  verified: 'Verified',
  warning: 'Could not be verified, please check',
  error: 'Stopped by an error',
});

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;

/** Turn attribute text into a progress value from 0 to 1. Anything unreadable counts as 0. */
export function parseProgress(value) {
  const n = value === null || value === '' ? 0 : Number(value);
  return Number.isFinite(n) ? clamp(n) : 0;
}

/**
 * Size of one breath at phase 0..1, returned as 0..1.
 * Grows and shrinks evenly, with no rest at the end: a pause followed by a quick rise reads as a heartbeat.
 */
export function breathAt(phase) {
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
}

/**
 * Where the orb should settle for a state.
 * `level` is how much of the orb shows the verified colour. While working it never
 * passes 0.6, even at progress 1: only state="verified" may look verified.
 */
export function targetFor(state, progress = 0, diameter = 28, quiet = false, alive = false) {
  const small = clamp((72 - diameter) / 48); // small orbs need a deeper breath to be seen
  const deep = quiet ? 0.12 : mix(0.15, 0.26, small);
  const base = { palette: state, level: 0, breath: deep, seconds: 5.4, flow: 1, hole: 0, lift: 1 };
  switch (state) {
    case 'working':
      return { ...base, level: progress > 0 ? 0.3 + 0.3 * progress : 0, seconds: 4.4, flow: 2 };
    case 'waiting':
      return { ...base, palette: 'working' };
    case 'verified':
      return { ...base, level: 1, breath: alive && diameter >= 12 ? 0.09 : 0, seconds: alive ? 6 : base.seconds, flow: diameter < 12 ? 0 : 1, lift: diameter < 12 ? 0 : 0.5 };
    case 'warning':
      return { ...base, breath: 0.12, hole: 1 };
    case 'error':
      return { ...base, breath: 0, flow: 0 };
    default:
      return { ...base, palette: 'idle' };
  }
}

/* ── Colour themes ───────────────────────────────────────────────────────── */

/** '#RRGGBB' to three numbers from 0 to 1. */
export function parseHex(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new TypeError(`proof-orb: expected a colour like "#0D5CE6", got ${JSON.stringify(hex)}`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
}

// OKLab: a colour space where equal steps look about equally large.
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function linearToLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function labToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => toGamma(Math.max(0, v)));
}

/** Make the four shades of a palette from one colour, which becomes the second. */
export function shadesOf(hex) {
  const rgb = parseHex(hex);
  const [L, a, b] = linearToLab(rgb.map(toLinear));
  const shade = (lift, strength) => labToRgb([clamp(L + lift, Math.min(L, 0.2), 0.98), a * strength, b * strength]);
  return [shade(-0.13, 1), rgb, shade(0.12, 0.85), shade(0.26, 0.4)];
}

const PALETTE_NAMES = ['idle', 'working', 'verified', 'warning', 'error'];

function parsePalettes(palettes) {
  if (!palettes || typeof palettes !== 'object' || Array.isArray(palettes)) {
    throw new TypeError('proof-orb: expected an object of palettes');
  }
  return Object.fromEntries(
    Object.entries(palettes).map(([name, colours]) => {
      if (!PALETTE_NAMES.includes(name)) throw new TypeError(`proof-orb: unknown palette "${name}"`);
      if (typeof colours === 'string') return [name, shadesOf(colours)];
      if (!Array.isArray(colours) || colours.length !== 4) {
        throw new TypeError(`proof-orb: palette "${name}" needs one colour or four`);
      }
      return [name, colours.map(parseHex)];
    }),
  );
}

const live = new Set(); // orbs that are on the page
const themes = new Map();
const DEFAULT_THEME = 'mint';
const defaultLabels = { ...STATES };

/** Names of the themes that can be used now, your own included. */
export const themeNames = () => [...themes.keys()];

/**
 * Override the default screen-reader labels used when no `label` attribute is set.
 * Useful for localising the orb without repeating `label` on every state change.
 */
export function defineLabels(labels) {
  if (!labels || typeof labels !== 'object' || Array.isArray(labels)) {
    throw new TypeError('proof-orb: expected an object of labels');
  }
  for (const [state, text] of Object.entries(labels)) {
    if (!Object.hasOwn(STATES, state)) throw new TypeError(`proof-orb: unknown state "${state}"`);
    if (typeof text !== 'string') throw new TypeError(`proof-orb: label for "${state}" must be a string`);
    defaultLabels[state] = text;
  }
  for (const orb of live) orb._describe();
}

/**
 * Add a colour theme, or replace one. Each palette is one colour, or four from the
 * shaded side to the lit side. Palettes you leave out come from the default theme.
 *
 *   defineTheme('brand', { working: '#5B4BD6', verified: '#19B88A' });
 *
 * Returns the problems found by checkTheme() and prints them as warnings.
 */
export function defineTheme(name, palettes) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new TypeError('proof-orb: theme name must be a non-empty string');
  }
  const parsed = parsePalettes(palettes);
  const problems = checkParsed(parsed);
  for (const p of problems) console.warn(`proof-orb: theme "${name}": ${p}`);
  themes.set(name, { ...themes.get(DEFAULT_THEME), ...parsed });
  for (const orb of live) orb._recolour();
  return problems;
}

// How red-green colour-blind eyes see linear RGB (deuteranopia & protanopia). Machado et al., 2009.
const greenBlind = ([r, g, b]) => [
  0.367322 * r + 0.860646 * g - 0.227968 * b,
  0.280085 * r + 0.672501 * g + 0.047413 * b,
  -0.01182 * r + 0.04294 * g + 0.968881 * b,
].map((v) => Math.max(0, v));

const redBlind = ([r, g, b]) => [
  0.152286 * r + 1.052583 * g - 0.204868 * b,
  0.114503 * r + 0.786281 * g + 0.099216 * b,
  -0.003882 * r - 0.048116 * g + 1.051998 * b,
].map((v) => Math.max(0, v));

/** Colours closer than this are hard to tell apart on a small orb. */
const TOO_CLOSE = 0.1;

const CHECK_PAIRS = [
  ['idle', 'verified'],
  ['idle', 'error'],
  ['idle', 'warning'],
  ['working', 'verified'],
  ['error', 'verified'],
  ['warning', 'verified'],
  ['error', 'warning'],
  ['error', 'working'],
  ['warning', 'working'],
];

function checkParsed(parsed) {
  const all = { ...themes.get(DEFAULT_THEME), ...parsed };
  const middle = (name, see = (c) => c) => {
    const labs = [1, 2].map((i) => linearToLab(see(all[name][i].map(toLinear))));
    return labs[0].map((v, i) => (v + labs[1][i]) / 2);
  };
  const apart = (a, b, see) => Math.hypot(...middle(a, see).map((v, i) => v - middle(b, see)[i]));
  const problems = [];
  for (const [a, b] of CHECK_PAIRS) {
    if (apart(a, b) < TOO_CLOSE) problems.push(`"${a}" and "${b}" look alike.`);
    else if (
      a !== 'warning' && b !== 'warning' &&
      (apart(a, b, greenBlind) < TOO_CLOSE || apart(a, b, redBlind) < TOO_CLOSE)
    ) {
      problems.push(`"${a}" and "${b}" look alike to people who cannot tell red from green.`);
    }
  }
  return problems;
}

/**
 * Find states that could be mistaken for each other. Returns a list of sentences,
 * empty when all is well. Warning is hollow, so it is compared in full colour only.
 */
export function checkTheme(palettes) {
  return checkParsed(parsePalettes(palettes));
}

// Idle is pale on purpose: an orb that claims nothing must not look verified.
themes.set(DEFAULT_THEME, parsePalettes({
  idle: ['#5565D6', '#7F9FF0', '#BAD0FF', '#FFFFFF'],
  working: ['#0838B3', '#0D5CE6', '#3891FF', '#9ED1FF'],
  verified: ['#059E99', '#12D1B3', '#52F5CC', '#F5FFF2'],
  warning: ['#BD6100', '#F08F0A', '#FFC238', '#FFEB9E'],
  error: ['#990D12', '#D42621', '#F5574D', '#FFB8AB'],
}));
defineTheme('forest', { idle: ['#A89A78', '#D2C7AB', '#EFE9DA', '#FFFFFF'], working: '#3F6F9E', verified: '#35A873', error: '#B83227' });
defineTheme('violet', { idle: ['#9C8AD8', '#C4B6F0', '#E6DEFF', '#FFFFFF'], working: '#6B3FD4', verified: '#4FC06A' });
defineTheme('graphite', { idle: ['#9AA3B0', '#C5CCD6', '#E6EAF0', '#FFFFFF'], working: '#566173', verified: '#17B586' });

/* ── Drawing ─────────────────────────────────────────────────────────────── */

// Colours drift inside like slow clouds: noise bends noise (domain warping), seen
// through a bulged lens. No highlight dot and no rim, which make it look like a button.
const FRAGMENT = `precision highp float;
uniform vec2 centre, lean; uniform float radius, time, detail, level; uniform vec3 base[4], done[4];
vec3 ramp(float h, vec3 a, vec3 b, vec3 c, vec3 d) {
  vec3 x = mix(a, b, smoothstep(-1.25, -.50, h));
  x = mix(x, c, smoothstep(-.80, .05, h));
  return mix(x, d, smoothstep(0., 1., h) * mix(.62, .96, detail));
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .8 + noise(p * 1.9 + 7.1) * .2; }
void main() {
  vec2 p = (gl_FragCoord.xy - centre) / radius;
  float d = length(p), alpha = clamp((1. - d) * radius + .5, 0., 1.);
  if (alpha <= 0.) { gl_FragColor = vec4(0); return; }
  float z = sqrt(max(0., 1. - d * d));
  vec2 q = p / (1. + .45 * z) * 1.3 + lean, s = q * vec2(.62, .95);
  vec2 w = vec2(cloud(s + vec2(time * .21, -time * .16)), cloud(s + vec2(5.2 - time * .14, 1.3 + time * .19))) - .5;
  float m = cloud(s * .95 + w * 1.25 + vec2(-time * .10, time * .13)) - .5;
  float h = q.y * .80 - q.x * .30 + (m * 1.55 + w.y * .35) * mix(.12, 1., detail);
  // The verified colour rises from the bottom with a wavy edge, and tilts like water when moved.
  float fill = smoothstep(-.30, .30, mix(-1.75, 1.75, level) + m * .9 * mix(.3, 1., detail) - p.y + p.x * lean.x * 2.4);
  vec3 c = mix(ramp(h, base[0], base[1], base[2], base[3]), ramp(h, done[0], done[1], done[2], done[3]), fill);
  c = mix(c, mix(mix(base[2], done[2], fill), mix(base[3], done[3], fill), .45), pow(1. - z, 2.6) * .38 * smoothstep(.9, -.6, p.y));
  c += (hash(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(clamp(c, 0., 1.) * alpha, alpha);
}`;

// Browsers allow only a few WebGL contexts per page, so every orb shares one.
// Its canvas grows to fit the largest orb, because copying a big canvas is what costs time.
const MAX_SIDE = 512;
let renderer;

function packPalette(out, colours) {
  for (let i = 0; i < 4; i++) {
    out[i * 3] = colours[i][0];
    out[i * 3 + 1] = colours[i][1];
    out[i * 3 + 2] = colours[i][2];
  }
  return out;
}

function createRenderer() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true });
  if (!gl) return { paint: null };
  const self = { paint: null };
  const baseBuf = new Float32Array(12);
  const doneBuf = new Float32Array(12);

  const build = () => {
    const program = gl.createProgram();
    const shaders = [];
    for (const [type, source] of [
      [gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0, 1); }'],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    gl.linkProgram(program);
    for (const shader of shaders) gl.deleteShader(shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const at = (name) => gl.getUniformLocation(program, name);
    const u = { centre: at('centre'), lean: at('lean'), radius: at('radius'), time: at('time'), detail: at('detail'), level: at('level'), base: at('base'), done: at('done') };

    return (ctx, r, dpr, look) => {
      const R = Math.min(MAX_SIDE / 2 - 2, r * dpr);
      const n = Math.ceil(R) + 2;
      while (canvas.width < 2 * n) canvas.width = canvas.height = canvas.width * 2;
      const side = canvas.width;
      gl.viewport(0, 0, side, side);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.centre, n, n);
      gl.uniform2f(u.lean, look.lean[0], -look.lean[1]);
      gl.uniform1f(u.radius, R);
      gl.uniform1f(u.time, look.time);
      gl.uniform1f(u.detail, clamp((r - 5) / 14));
      gl.uniform1f(u.level, look.level);
      gl.uniform3fv(u.base, packPalette(baseBuf, look.base));
      gl.uniform3fv(u.done, packPalette(doneBuf, look.done));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const half = (n * r) / R;
      ctx.drawImage(canvas, 0, side - 2 * n, 2 * n, 2 * n, -half, -half, 2 * half, 2 * half);
    };
  };

  self.paint = build();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    self.paint = null;
    wakeAll();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    self.paint = build();
    wakeAll();
  });
  return self;
}

const css = (c, alpha = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${alpha})`;

/** Without WebGL the orb still shows the same colours, just without the inner drift. */
function paintPlain(ctx, r, look) {
  const disc = (colours) => {
    const g = ctx.createLinearGradient(0, -r, 0, r);
    [...colours].reverse().forEach((c, i) => g.addColorStop(i / 3, css(c)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
  };
  disc(look.base);
  if (look.level > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-r, r - 2 * r * look.level, 2 * r, 2 * r * look.level);
    ctx.clip();
    disc(look.done);
    ctx.restore();
  }
}

/* ── One shared animation loop ───────────────────────────────────────────── */

let running = false;
let last = 0;
let sharedReady = false;
let calmQuery;
let sight;
let probeCtx;

const isCalm = () => Boolean(calmQuery?.matches);

function loop(now) {
  const dt = clamp((now - last) / 1000, 0.001, 0.034);
  last = now;
  let busy = false;
  for (const orb of live) if (orb._awake && orb._frame(dt)) busy = true;
  running = busy;
  if (busy) requestAnimationFrame(loop);
}

function wake() {
  if (running || typeof requestAnimationFrame !== 'function') return;
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}

function wakeAll() {
  for (const orb of live) {
    orb._darkAt = 0;
    orb._wake();
  }
}

function setupShared() {
  if (sharedReady) return;
  sharedReady = true;
  renderer = createRenderer();
  calmQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  calmQuery?.addEventListener?.('change', wakeAll);
  globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', wakeAll);
  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('scroll', () => {
      for (const orb of live) if (orb._trip && !orb._awake) orb._wake();
    }, { capture: true, passive: true });
    globalThis.addEventListener('resize', wakeAll, { passive: true });
  }
  if (globalThis.IntersectionObserver) {
    sight = new IntersectionObserver((entries) => {
      for (const e of entries) {
        for (const orb of live) {
          if (orb._watched !== e.target) continue;
          orb._seen = e.isIntersecting;
          orb._wake();
        }
      }
    }, { rootMargin: '40px' });
  }
}

/**
 * One step of a critically damped spring: it arrives without bouncing.
 * `o` holds a value under `key` and its speed under `v` + key.
 */
export function spring(o, key, goal, speed, dt) {
  const v = 'v' + key;
  for (let i = 0; i < 4; i++) {
    const h = dt / 4;
    o[v] += (speed * speed * (goal - o[key]) - 2 * speed * o[v]) * h;
    o[key] += o[v] * h;
  }
}

/** The point the orb should sit at, for a target box and a place around it. */
export function pointFor(box, { place = 'center', gap = 12, along = 0.5 } = {}) {
  const middle = box.top + box.height / 2;
  switch (place) {
    case 'before':
      return [box.left - gap, middle];
    case 'after':
      return [box.right + gap, middle];
    case 'under':
      return [mix(box.left, box.right, along), box.top + box.height * 1.42];
    case 'stop':
      return [box.left + box.width / 2, box.top + box.height * 0.64];
    default:
      return [box.left + box.width / 2, middle];
  }
}

/* ── The element ─────────────────────────────────────────────────────────── */

const ROOM = 2.2; // the canvas is larger than the element so the shadow is not cut off
const TRIP_STYLE_KEYS = ['position', 'left', 'top', 'width', 'height', 'margin', 'pointer-events', 'transform'];
const RGB_RE = /^rgba?\(\s*(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/;
let sheet;
const Base = globalThis.HTMLElement ?? class {}; // lets servers import this file

export class ProofOrb extends Base {
  static observedAttributes = ['state', 'progress', 'theme', 'quiet', 'alive', 'label'];

  constructor() {
    super();
    this._internals = this.attachInternals?.();
    const root = this.attachShadow({ mode: 'open' });
    if (!sheet && globalThis.CSSStyleSheet) {
      sheet = new CSSStyleSheet(); // unlike a <style> tag, allowed under a strict content security policy
      sheet.replaceSync(`
        :host{display:inline-block;position:relative;width:28px;height:28px;vertical-align:middle;flex:none}
        :host([hidden]){display:none}
        canvas{position:absolute;left:50%;top:50%;width:${ROOM * 100}%;height:${ROOM * 100}%;transform:translate(-50%,-50%);pointer-events:none}`);
    }
    if (sheet && 'adoptedStyleSheets' in root) root.adoptedStyleSheets = [sheet];
    this._canvas = root.appendChild(document.createElement('canvas'));
    this._ctx = this._canvas.getContext?.('2d') ?? null;
    this._own = {}; // palettes set on this orb only
    this._palettes = null; // worked out from the theme when needed
    this._seen = false;
    this._awake = false;
    this._now = null; // what is on screen; null until the first frame
    this._phase = 0;
    this._time = 4;
    this._pulse = 0;
    this._trip = null; // set while moveTo() is in charge of the position
    this._savedStyle = null; // user inline styles saved before moveTo() overrides them
    this._watched = null;
    this._dark = false;
    this._darkAt = 0;
  }

  /** One of the keys of STATES. */
  get state() {
    const s = this.getAttribute('state');
    return Object.hasOwn(STATES, s ?? '') ? s : 'idle';
  }
  set state(v) {
    this.setAttribute('state', v);
  }

  /** Share of the sources already checked, 0 to 1. Used while state is "working". */
  get progress() {
    return parseProgress(this.getAttribute('progress'));
  }
  set progress(v) {
    this.setAttribute('progress', v);
  }

  /** Breathe less, for use beside text that is being read. */
  get quiet() {
    return this.hasAttribute('quiet');
  }
  set quiet(v) {
    this.toggleAttribute('quiet', !!v);
  }

  /** Keep a gentle slow breath even when verified, for an always-on widget. */
  get alive() {
    return this.hasAttribute('alive');
  }
  set alive(v) {
    this.toggleAttribute('alive', !!v);
  }

  /** Text for screen readers. Defaults to the text in STATES (or defineLabels). */
  get label() {
    return this.getAttribute('label') ?? defaultLabels[this.state];
  }
  set label(v) {
    this.setAttribute('label', v);
  }

  /** Name of a built-in theme or one added with defineTheme(). */
  get theme() {
    return this.getAttribute('theme') ?? DEFAULT_THEME;
  }
  set theme(v) {
    this.setAttribute('theme', v);
  }

  /** Change some colours of this orb only: orb.palettes = { working: '#5B4BD6' }. Pass null to clear. */
  set palettes(v) {
    this._own = v == null ? {} : parsePalettes(v);
    this._recolour();
  }

  /** A see-through version of the verified colour, for marking text. */
  get tint() {
    return css(this._colours().verified[2], 0.38);
  }

  _colours() {
    if (!this._palettes) {
      if (!themes.has(this.theme)) console.warn(`proof-orb: unknown theme "${this.theme}". Use one of: ${themeNames().join(', ')}, or add it with defineTheme().`);
      this._palettes = { ...(themes.get(this.theme) ?? themes.get(DEFAULT_THEME)), ...this._own };
    }
    return this._palettes;
  }

  _recolour() {
    this._palettes = null;
    this._wake();
  }

  /** Stir the surface for a moment, without changing size. Call it when something is found. */
  pulse() {
    if (!live.has(this) || isCalm()) return;
    this._pulse = 1;
    this._wake();
  }

  /**
   * Glide to another element and stay with it, even when it moves.
   * The orb needs a positioned ancestor (position: relative) that also contains the target.
   *
   *   place  'center' | 'before' | 'after' | 'under' | 'stop' (where a full stop would be)
   *   size   diameter in px             gap    px between orb and target, for before/after
   *   along  0..1, for 'under'          speed  9 is gentle, 55 keeps up with text
   *   jump   'line': on a new line, appear there instead of flying across the text
   *
   * moveTo(null) puts the orb back where the page laid it out.
   */
  moveTo(target, { place = 'center', size, gap = 12, along = 0.5, speed = 13, jump } = {}) {
    if (!target) {
      this._trip = null;
      this._now = null;
      const saved = this._savedStyle;
      this._savedStyle = null;
      for (const k of TRIP_STYLE_KEYS) {
        const prev = saved?.[k];
        if (prev?.[0]) this.style.setProperty(k, prev[0], prev[1]);
        else this.style.removeProperty(k);
      }
      this._canvas.style.width = this._canvas.style.height = '';
      this._watch();
      this._wake();
      return;
    }
    let trip = this._trip;
    if (!trip) {
      const from = this.getBoundingClientRect();
      this._savedStyle = Object.fromEntries(
        TRIP_STYLE_KEYS.map((k) => [k, [this.style.getPropertyValue(k), this.style.getPropertyPriority(k)]]),
      );
      trip = this._trip = { tx: 0, ty: 0, lean: [0, 0], fresh: !this._now };
      Object.assign(this.style, { position: 'absolute', left: '0', top: '0', width: '1px', height: '1px', margin: '0', pointerEvents: 'none', transform: 'none' });
      const zero = this.getBoundingClientRect();
      Object.assign(trip, {
        x: from.left + from.width / 2 - zero.left, y: from.top + from.height / 2 - zero.top,
        d: Math.min(from.width, from.height) * 0.86, vx: 0, vy: 0, vd: 0,
      });
      this._watch();
    }
    const autoSize = size ?? (target.clientHeight || target.getBoundingClientRect().height);
    Object.assign(trip, { target, place, size: autoSize, gap, along, speed, jump });
    this._wake();
  }

  connectedCallback() {
    setupShared();
    live.add(this);
    this._resize ??= globalThis.ResizeObserver ? new ResizeObserver(() => this._wake()) : null;
    this._darkAt = 0;
    this._watch();
    this._describe();
  }

  disconnectedCallback() {
    live.delete(this);
    this._unwatch();
    this._seen = this._awake = false;
    this._now = null;
    if (this._trip) this._trip.fresh = true;
  }

  /** Watch the orb itself, or the whole stage while it travels. */
  _watch() {
    if (!live.has(this)) return;
    const what = this._trip ? (this.offsetParent ?? document.body) : this;
    if (what === this._watched) return;
    this._unwatch();
    this._watched = what;
    if (sight) {
      sight.unobserve(what); // observing again makes the browser report at once
      sight.observe(what);
    } else {
      this._seen = true;
      this._wake();
    }
    this._resize?.observe(what);
  }

  _unwatch() {
    const what = this._watched;
    this._watched = null;
    if (what && ![...live].some((orb) => orb._watched === what)) sight?.unobserve(what);
    this._resize?.disconnect();
  }

  attributeChangedCallback(name, before, after) {
    if (before === after) return;
    if (name === 'state' && after !== null && !Object.hasOwn(STATES, after)) {
      console.warn(`proof-orb: unknown state "${after}". Use one of: ${Object.keys(STATES).join(', ')}.`);
    }
    this._describe();
    if (name === 'theme') this._palettes = null;
    if (name === 'progress' && parseProgress(after) > parseProgress(before)) this.pulse();
    if (name === 'state' && after === 'verified') this.pulse();
    this._wake();
  }

  _describe() {
    if (!this._internals) return;
    this._internals.role = 'img';
    this._internals.ariaLabel = this.label;
  }

  _wake() {
    if (!live.has(this) || !this._seen) return;
    this._awake = true;
    wake();
  }

  /** Draw one frame. Returns whether another one is needed. */
  _frame(dt) {
    const trip = this._trip;
    const size = trip ? trip.size : Math.min(this.clientWidth, this.clientHeight);
    if (!this._seen || size < 2 || (trip && !trip.target.isConnected)) return (this._awake = false);

    // Read computed text colour before _travel() writes style.transform to avoid layout thrashing.
    const dark = this._onDark();
    const calm = isCalm();
    const diameter = trip ? size : size * 0.86;
    const goal = targetFor(this.state, this.progress, diameter, this.quiet, this.alive);
    const moving = trip && this._travel(trip, dt, calm, goal);
    const colours = this._colours()[goal.palette];
    const jump = calm || !this._now;
    const now = (this._now ??= { ...goal, base: colours.map((c) => [...c]) });
    const ease = (rate) => (jump ? 1 : clamp(dt * rate));

    const kBase = ease(5);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) now.base[i][j] = mix(now.base[i][j], colours[i][j], kBase);
    }
    for (const [key, rate] of [['level', 4], ['breath', 1.2], ['seconds', 1.2], ['flow', 2.5], ['hole', 7], ['lift', 5]]) {
      now[key] = mix(now[key], goal[key], ease(rate));
    }
    this._pulse = calm ? 0 : this._pulse * Math.exp(-dt * 3.4);
    if (!calm) {
      this._phase = (this._phase + dt / now.seconds) % 1;
      this._time += dt * (now.flow + 2.6 * this._pulse);
    }
    const breath = calm ? 0.5 : breathAt(this._phase);
    const swell = 1 + now.breath * (breath - 0.5);
    this._paint(trip ? this._roomFor(Math.max(trip.d, size)) : size, ((trip ? trip.d : diameter) / 2) * swell, breath, now, dark);

    const settled =
      this._pulse < 0.004 &&
      ['level', 'breath', 'flow', 'hole', 'lift'].every((k) => Math.abs(now[k] - goal[k]) < 0.004) &&
      now.base.every((c, i) => c.every((v, j) => Math.abs(v - colours[i][j]) < 0.004));
    const still = calm || (goal.breath === 0 && goal.flow === 0 && settled && !moving);
    return (this._awake = !still);
  }

  /** Follow the target with a spring. Returns whether the orb is still on its way. */
  _travel(trip, dt, calm, goal) {
    const zero = this.getBoundingClientRect();
    const boxes = trip.target.getClientRects(); // the last one is where wrapped text ends
    const [px, py] = pointFor(boxes[boxes.length - 1] ?? trip.target.getBoundingClientRect(), trip);
    const x = px - (zero.left - trip.tx);
    const y = py - (zero.top - trip.ty);
    if (calm || trip.fresh) {
      Object.assign(trip, { x, y, d: trip.size, vx: 0, vy: 0, vd: 0, fresh: false });
    } else {
      if (trip.jump === 'line' && trip.lineY !== undefined && Math.abs(y - trip.lineY) > 12) {
        Object.assign(trip, { x, y, d: 0, vx: 0, vy: 0, vd: 0 });
      }
      spring(trip, 'x', x, trip.speed, dt);
      spring(trip, 'y', y, trip.speed, dt);
      spring(trip, 'd', trip.size, trip.speed, dt);
      trip.d = Math.max(0, trip.d);
    }
    trip.lineY = trip.jump === 'line' ? y : undefined;
    const k = calm ? 1 : clamp(dt * 6);
    trip.lean = [mix(trip.lean[0], clamp(-trip.vx / 2600, -0.22, 0.22), k), mix(trip.lean[1], clamp(-trip.vy / 2600, -0.22, 0.22), k)];
    // Drift a little while at rest, so a large orb does not look pinned to the page.
    const drift = calm || goal.palette !== 'idle' ? 0 : 1;
    trip.tx = trip.x + drift * 1.6 * Math.sin(this._time / 1.7);
    trip.ty = trip.y + drift * 2.4 * Math.sin(this._time / 1.25);
    this.style.transform = `translate(${trip.tx.toFixed(2)}px,${trip.ty.toFixed(2)}px)`;
    return Math.hypot(x - trip.x, y - trip.y) + Math.abs(trip.size - trip.d) > 0.2;
  }

  /** Canvas size while travelling. It changes in steps, since resizing every frame is slow. */
  _roomFor(d) {
    const room = 2 ** Math.ceil(Math.log2(Math.max(16, d * 1.2)));
    const width = `${room * ROOM}px`;
    if (this._canvas.style.width !== width) this._canvas.style.width = this._canvas.style.height = width;
    return room;
  }

  _paint(size, r, breath, now, dark) {
    const ctx = this._ctx;
    if (!ctx) return;
    if (r < 0.4) r = 0;
    const dpr = clamp(globalThis.devicePixelRatio || 1, 2, 3);
    const side = Math.round(size * ROOM * dpr);
    if (this._canvas.width !== side) this._canvas.width = this._canvas.height = side;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size * ROOM, size * ROOM);
    if (!r) return;
    ctx.translate((size * ROOM) / 2, (size * ROOM) / 2);

    // A shadow below on light pages, a glow around it on dark ones.
    const strength = now.lift * (0.8 + 0.4 * breath);
    const tint = now.base[1].map((v, i) => mix(v, this._colours().verified[1][i], now.level) * (dark ? 1 : 0.75));
    const drop = dark ? 0 : r * 0.42;
    const reach = r * (dark ? 1.75 : 1.4);
    const g = ctx.createRadialGradient(0, drop, r * 0.3, 0, drop, reach);
    g.addColorStop(0, css(tint, (dark ? 0.26 : 0.3) * strength));
    g.addColorStop(0.55, css(tint, (dark ? 0.09 : 0.1) * strength));
    g.addColorStop(1, css(tint, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, drop, reach, 0, 7);
    ctx.fill();

    const { vx = 0, vy = 0, lean = [0, 0] } = this._trip ?? {};
    const stretch = clamp(Math.hypot(vx, vy) / 4200, 0, 0.09); // slightly longer in the direction of travel
    const angle = Math.atan2(vy, vx);
    ctx.rotate(angle);
    ctx.scale(1 + stretch, 1 - stretch * 0.8);
    ctx.rotate(-angle);

    const look = { lean, base: now.base, done: this._colours().verified, level: now.level, time: this._time };
    if (renderer.paint) renderer.paint(ctx, r, dpr, look);
    else paintPlain(ctx, r, look);

    if (now.hole > 0.02) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6 * now.hole, 0, 7);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Light text means a dark page. Checked at most twice a second to avoid per-frame style flushes. */
  _onDark() {
    const now = performance.now();
    if (this._darkAt && now - this._darkAt < 500) return this._dark;
    this._darkAt = now;
    const colour = globalThis.getComputedStyle?.(this)?.color;
    if (!colour || colour === this._colour) return this._dark;
    this._colour = colour;
    const m = RGB_RE.exec(colour);
    if (m) {
      this._dark = 0.3 * Number(m[1]) + 0.59 * Number(m[2]) + 0.11 * Number(m[3]) > 128;
      return this._dark;
    }
    if (!probeCtx) {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      probeCtx = c.getContext?.('2d', { willReadFrequently: true }) ?? null;
    }
    if (!probeCtx) return this._dark;
    probeCtx.clearRect(0, 0, 1, 1);
    probeCtx.fillStyle = colour;
    probeCtx.fillRect(0, 0, 1, 1);
    const [r, gr, b] = probeCtx.getImageData(0, 0, 1, 1).data;
    this._dark = 0.3 * r + 0.59 * gr + 0.11 * b > 128;
    return this._dark;
  }
}

if (globalThis.customElements && !customElements.get('proof-orb')) {
  customElements.define('proof-orb', ProofOrb);
}
