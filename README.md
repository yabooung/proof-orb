# proof-orb

A small breathing orb that shows whether an AI answer has been verified.

![An answer being searched, written and checked, with the orb moving along](assets/flow.webp)

[Live demo](https://yabooung.github.io/proof-orb/) · [한국어](README.ko.md)

Most chat interfaces show that the model is busy. Few show whether the answer it just wrote was checked against its sources. proof-orb puts that in one place: it stays blue while nothing is confirmed, fills with mint as sources are confirmed, and turns fully mint only when you say everything was verified.

- `proof-orb`: the orb itself, one file with no dependencies and no build step
- `proof-orb/flow`: optional movement, where the orb follows the text, slides under each citation and becomes the last full stop
- A standard web component, so it works in plain HTML, React, Vue, Svelte and others
- Light and dark pages, reduced motion, and browsers without WebGL are handled

## Install

```sh
npm install proof-orb
```

```js
import 'proof-orb';
```

Or copy [`src/proof-orb.js`](src/proof-orb.js), and [`src/flow.js`](src/flow.js) if you want the movement, into your project:

```html
<script type="module" src="proof-orb.js"></script>
```

## Use

![The six states: idle, working, waiting, verified, warning and error](assets/states.webp)

```html
<proof-orb state="working" progress="0.5"></proof-orb>
```

| `state` | Looks like | Use it when |
|---|---|---|
| `idle` | Pale, slow breath | Nothing is happening |
| `working` | Blue, quicker breath, mint rising with `progress` | The model is searching, writing or being checked |
| `waiting` | Blue, slow breath | You asked the user something |
| `verified` | Mint, still in size | Every source was confirmed |
| `warning` | Amber ring, hollow | The answer is there but something could not be confirmed |
| `error` | Red, no motion at all | The answer stopped |

| Attribute | Meaning |
|---|---|
| `progress` | Share of sources confirmed so far, 0 to 1. Used only while `working` |
| `quiet` | Breathes less, for use beside text being read |
| `alive` | Keeps a gentle slow breath even when `verified`, for an always-on widget |
| `label` | Text for screen readers. Defaults to `STATES` (override globally with `defineLabels()`) |
| `theme` | Colour theme name (`mint`, `forest`, `violet`, `graphite`, or one added with `defineTheme()`) |

`orb.pulse()` stirs its surface for a moment without changing its size. Call it when a source is found. Raising `progress` and reaching `verified` do this on their own.

### With a streaming answer

The event names here are examples. Use whatever your server sends.

```js
const orb = document.querySelector('proof-orb');

source.on('start', () => { orb.state = 'working'; orb.progress = 0; });
source.on('source-found', () => orb.pulse());
source.on('source-checked', ({ done, total }) => { orb.progress = done / total; });
source.on('end', ({ allConfirmed }) => { orb.state = allConfirmed ? 'verified' : 'warning'; });
source.on('error', () => { orb.state = 'error'; });
```

### Let it move through the answer

`AnswerFlow` plays the whole sequence in the picture at the top. The orb needs a positioned ancestor that contains everything it visits.

```html
<div style="position: relative">
  <p><i id="home" style="display:inline-block;width:28px;height:28px"></i> <span id="status" role="status"></span></p>
  <div id="answer"></div>
  <proof-orb id="orb"></proof-orb>
</div>
```

```js
import { AnswerFlow } from 'proof-orb/flow';

const flow = new AnswerFlow({ orb, home, answer, status });

flow.start('Searching');                  // blue, beside the status
flow.found('2 sources found');            // stirs the surface once
flow.write('You can renew it once ');     // new words fade in, the orb follows them
flow.write(citation);                     // an element, such as a link reading [1]
flow.write('.');

// Your code decides `confirmed`. The orb slides under the citation and marks the passage.
await flow.check(citation, { confirmed: true, progress: 1, highlight: passage });

flow.finish({ verified: 'All confirmed', warning: 'Please check the marked source' });
```

| Method | What happens |
|---|---|
| `rest(target, { size })` | Sits large and idle, for example above a greeting |
| `start(text)` | Empties the answer and begins |
| `found(text)` | Stirs the surface once |
| `ask(target, text)`, `resume(text)` | Waits in front of the text box, then goes back to work |
| `write(piece, into)` | Adds a string or an element. Only new words fade in |
| `check(citation, { confirmed, progress, highlight, text })` | Slides under the citation. If it is not confirmed, stops halfway and turns amber |
| `finish(texts)` | Returns `'verified'` only if something was checked and all of it was confirmed, otherwise `'warning'` |
| `fail(text)` | Turns red and stops where it is |

If a framework renders your answer, skip `write` and move the orb yourself. It stays with the element even when the layout changes:

```js
orb.moveTo(lastWord, { place: 'after', size: 14, speed: 55, jump: 'line' });
orb.moveTo(citation, { place: 'under', size: 13, along: 0.5 });
orb.moveTo(null); // back to its place in the page
```

### Size

Set the size with CSS. The default is 28px.

```css
proof-orb { width: 48px; height: 48px; }
```

### Colour themes

![The four built-in themes in six states](assets/themes.png)

```html
<proof-orb theme="forest"></proof-orb>
```

`mint` is the default. `forest`, `violet` and `graphite` are built in. Add your own with one colour per palette, and the shades are worked out for you:

```js
import { defineTheme } from 'proof-orb';

defineTheme('brand', { working: '#5B4BD6', verified: '#19B88A' });
```

- The palettes are `idle`, `working`, `verified`, `warning` and `error`. The ones you leave out come from `mint`.
- For full control, give four colours from the shaded side to the lit side: `idle: ['#A89A78', '#D2C7AB', '#EFE9DA', '#FFFFFF']`.
- Defining a name again replaces it, and orbs on the page change at once.
- To change one orb only, set `orb.palettes = { working: '#5B4BD6' }` (or `null` to clear).

`defineTheme` prints a warning, and returns it, when two states look alike, also as seen by people who cannot tell red from green. `checkTheme(palettes)` runs the same check without adding the theme. It catches clear mistakes, but look at the result yourself as well.

### Next.js and other server rendering

The file can be imported on a server without errors. In Next.js, import it from a client component.

For TypeScript with React 19, declare the tag once:

```ts
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import type { OrbState } from 'proof-orb';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'proof-orb': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        state?: OrbState; progress?: number | string; theme?: string; quiet?: boolean; alive?: boolean; label?: string;
      };
    }
  }
}
```

## Rules worth keeping

These are the design decisions behind it. They are useful even if you draw your own orb.

1. **Full mint is a claim, so the orb never makes it on its own.** While `working`, mint stops at 60% even when `progress` is 1. Only `state="verified"` fills it. The orb does no checking; it shows what your code found.
2. **Idle must not look verified.** Whatever your brand colours are, keep the verified colour for verified answers. `checkTheme` looks for this.
3. **Amber and red mean different things.** Amber: there is an answer, check it yourself. Red: there is no complete answer, try again.
4. **Never rely on colour alone.** Warning is also hollow and error is also motionless, but always put the status in words next to the orb.
5. **Move without bouncing.** The orb glides, stretches a little and settles. It never jumps for attention while someone is reading.
6. **Breathing is even and never jumps.** A rest between breaths, or a sudden swell when something is found, reads as a heartbeat. The size only follows one slow wave.
7. **Smaller orbs breathe deeper.** A 6% change is visible at 100px and invisible at 20px.

## Accessibility and performance

- The orb is exposed as an image with a text label. It does not announce changes, so put your status text in an element with `role="status"`. When the orb sits right beside visible status text, add `aria-hidden="true"` to avoid duplicate announcements, or use `defineLabels({ ... })` to localise the default labels once.
- With "reduce motion" on, it is a still picture that changes colour and place with the state, without gliding.
- It does not draw when off screen, and stops drawing once `error` (or a small full-stop `verified` dot) has settled.
- All orbs on a page share one WebGL context. If WebGL is missing or lost, the same colours are drawn as plain gradients.

## Development

```sh
npm test
python -m http.server   # then open http://localhost:8000
```

## License

[MIT](LICENSE)
