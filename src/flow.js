/*! proof-orb/flow | MIT License
 * Moves one orb through an answer: beside the status while searching, behind the
 * words while writing, under each citation while checking, and into the last full
 * stop when everything was confirmed.
 *
 * This file moves things. It does not check anything: you tell it what was confirmed.
 */
import './proof-orb.js';

const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
const wait = (ms, signal) => new Promise((done) => {
  if (signal?.aborted) return done();
  const onAbort = () => { clearTimeout(id); done(); };
  const id = setTimeout(() => { signal?.removeEventListener('abort', onAbort); done(); }, ms);
  signal?.addEventListener('abort', onAbort, { once: true });
});
export const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

/** The state an answer ends in. Nothing checked, or anything missed, is never "verified". */
export function verdict(checks) {
  return checks.length > 0 && checks.every(Boolean) ? 'verified' : 'warning';
}

/** Split text so that each word can fade in while the spaces stay plain text. */
export function splitWords(text) {
  return text.split(/(\s+)/).filter(Boolean);
}

/** Call step(0..1) over `ms`. Ends on time even in a background tab, where frames stop. */
async function tween(ms, step, signal) {
  if (signal?.aborted) return;
  const start = performance.now();
  let ended = false;
  let raf = 0;
  const stop = () => {
    ended = true;
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
  };
  signal?.addEventListener('abort', stop, { once: true });
  const frame = (now) => {
    if (ended) return;
    step(ease(Math.min(1, Math.max(0, (now - start) / ms))));
    raf = requestAnimationFrame(frame);
  };
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(frame);
  await wait(ms, signal);
  signal?.removeEventListener('abort', stop);
  if (!ended) {
    ended = true;
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    step(1);
  }
}

export class AnswerFlow {
  /**
   * orb     the <proof-orb>; its positioned ancestor must contain everything below
   * home    where the orb sits while searching, e.g. an empty 28px box before the status
   * answer  the element the answer is written into
   * status  optional element for the status text; give it role="status"
   * mark    colour used to highlight a confirmed passage; follows the orb's theme unless given
   */
  constructor({ orb, home, answer, status, mark }) {
    Object.assign(this, { orb, home, answer, status, mark });
    this._run = 0;
    this._abort = null;
    this._reset();
  }

  _cancel() {
    this._run++; // makes steps of an earlier answer stop immediately
    this._abort?.abort();
    this._abort = new AbortController();
  }

  _reset() {
    this._cancel();
    this._checks = [];
    this._marks = new Map(); // confirmed passages not fully marked yet, and how far each one is
    this._last = null;
    this._stop = null;
  }

  say(text) {
    if (this.status && text !== undefined) this.status.textContent = text;
  }

  /** Sit large and idle, e.g. above a greeting. Also ends whatever was going on. */
  rest(target, { size } = {}) {
    this._reset();
    this.orb.state = 'idle';
    this.orb.moveTo(target, { size, speed: 9 });
  }

  /** Begin a new answer. Empties the answer element. */
  start(text) {
    this._reset();
    this.answer.replaceChildren();
    this.orb.progress = 0;
    this.orb.state = 'working';
    this.orb.moveTo(this.home);
    this.say(text);
  }

  /** Something was found: stir the surface once. */
  found(text) {
    this.orb.pulse();
    this.say(text);
  }

  /** Wait for the user in front of `target`, e.g. the text box. */
  ask(target, text) {
    this.orb.state = 'waiting';
    this.orb.moveTo(target, { place: 'before', size: 14, gap: 14 });
    this.say(text);
  }

  /** The user replied: go back to searching. */
  resume(text) {
    this.orb.state = 'working';
    this.orb.moveTo(this.home);
    this.orb.pulse();
    this.say(text);
  }

  /**
   * Add a piece of the answer: a string, or an element such as a citation link.
   * Only the new words fade in; what is already there is never touched.
   */
  write(piece, into = this.answer) {
    const added = [];
    if (typeof piece === 'string') {
      for (const part of splitWords(piece)) {
        if (/^\s/.test(part)) {
          into.append(part);
          continue;
        }
        const word = document.createElement('span');
        word.textContent = part;
        into.append(word);
        added.push(word);
      }
    } else {
      into.append(piece);
      added.push(piece);
    }
    if (!added.length) return;
    if (!calm()) {
      added.forEach((el, i) => el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: Math.min(i * 40, 400), fill: 'backwards' }));
    }
    this._last = added.at(-1);
    this._stop = null;
    this.orb.moveTo(this._last, { place: 'after', size: 14, speed: 55, jump: 'line' });
  }

  /**
   * Show the result of checking one citation. The orb slides under it, and
   * `highlight`, the passage in the source, is marked along with it.
   * An unconfirmed one stops halfway and turns the orb into an amber ring.
   */
  async check(citation, { confirmed, progress, highlight, text } = {}) {
    const run = this._run;
    const { signal } = this._abort;
    const ok = confirmed === true; // anything unclear counts as not confirmed
    const slide = (along) => {
      this.orb.moveTo(citation, { place: 'under', size: 13, speed: 15, along });
    };
    this._checks.push(ok);
    if (ok && highlight) this._marks.set(highlight, 0);
    slide(0);
    if (!calm()) await wait(560, signal);
    if (run !== this._run) return;

    const paint = (k) => {
      if (run !== this._run) return;
      slide(ok ? k : 0.45 * k);
      if (ok && highlight) this._markTo(highlight, k);
    };
    if (calm()) paint(1);
    else await tween(ok ? 840 : 600, paint, signal);
    if (run !== this._run) return;

    if (!ok) this.orb.state = 'warning';
    else if (progress !== undefined) this.orb.progress = progress;
    this.say(text);
    if (!calm()) await wait(500, signal);
  }

  _markTo(highlight, k) {
    const mark = this.mark ?? this.orb.tint;
    highlight.style.background = `linear-gradient(${mark},${mark}) no-repeat 0 0 / ${k * 100}% 100%`;
    if (k < 1) this._marks.set(highlight, k);
    else this._marks.delete(highlight);
  }

  /**
   * End the answer. Returns 'verified' only if at least one citation was checked and
   * all were confirmed. Then the orb becomes the last full stop. A check() still running
   * is cut short, but its confirmed passage is marked to the end.
   */
  finish(texts = {}) {
    this._cancel();
    for (const [el, from] of this._marks) {
      if (calm()) this._markTo(el, 1);
      else tween(400, (k) => this._markTo(el, from + (1 - from) * k), this._abort.signal);
    }
    const state = verdict(this._checks);
    this.orb.state = state;
    this.say(texts[state]);
    if (!this._last) return state;
    const stop = state === 'verified' && this._takeStop();
    if (stop) this.orb.moveTo(stop, { place: 'stop', size: 8 });
    else this.orb.moveTo(this._last, { place: 'after', size: state === 'verified' ? 9 : 15, gap: state === 'verified' ? 8 : 13 });
    return state;
  }

  /** Stop where it is, for example when the connection is lost. */
  fail(text) {
    this._cancel();
    this.orb.state = 'error';
    this.say(text);
  }

  /** Hide the final full stop so the orb can stand in for it. It can still be copied and read aloud. */
  _takeStop() {
    if (this._stop?.isConnected) return this._stop;
    const m = /^(.*)([.。])$/s.exec(this._last.childElementCount ? '' : this._last.textContent);
    if (!m) return null;
    const stop = document.createElement('span');
    stop.textContent = m[2];
    stop.style.opacity = '0';
    this._last.replaceChildren(m[1], stop);
    this._stop = stop;
    return stop;
  }
}
