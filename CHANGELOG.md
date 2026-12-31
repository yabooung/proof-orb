# Changelog

All notable changes to this project will be documented in this file.

## Unreleased

### Fixed
- `AnswerFlow.finish()` called during a `check()` now marks the confirmed passage to the end, instead of leaving the highlight partly drawn (since 0.4.0).

## 0.5.0

### Added
- `alive` attribute and property: a `verified` orb keeps a slow, shallow breath, for widgets that are always on screen. Off by default. Has no effect below 12px, and `error` still does not move.

## 0.4.0

### Fixed
- `ProofOrb.moveTo()` now falls back to `getBoundingClientRect().height` when targeting inline elements whose `clientHeight` is `0`.
- `ProofOrb.moveTo(null)` restores any previously set inline styles (such as `width` or `height`) instead of removing them.
- `ProofOrb` now guards against missing Canvas 2D contexts and optional browser observers so it mounts safely in JSDOM/unit-test environments.
- `AnswerFlow.finish()` now cancels any in-flight `check()` animation and handles repeated calls idempotently without hiding the final full stop.
- `AnswerFlow.check()` cancels pending timers and animation frames immediately when interrupted by `start()`, `rest()`, `finish()`, or `fail()`.
- Adjusted the `graphite` built-in theme's `verified` colour (`#17B586`) so `idle` and `verified` stay clearly distinguishable under protanopia as well as deuteranopia.
- Updated outdated Korean README comment for `flow.found()`, added `theme` to the React JSX snippet, and added `npm install` to the demo page.

### Added
- `defineLabels(labels)` for setting global localised default screen-reader labels.
- Protanopia (red-blind) and `idle` vs `error`/`warning` checks in `checkTheme()`.
- Passing `null` to `orb.palettes` clears per-orb palette overrides.
- Expanded unit tests covering `ProofOrb` DOM lifecycle, `moveTo()`, `AnswerFlow` state transitions and cancellation, and Node 20/22 CI matrix.

### Improved
- Reduced per-frame style recalculation and GC pressure by throttling and caching `_onDark()` before `style.transform` writes, reusing a single 1×1 colour probe canvas, reusing `Float32Array` uniform buffers, deleting compiled shaders after linking, and disabling `preserveDrawingBuffer`.
- Micro-sized (`< 12px`) `verified` orbs (such as full-stop dots) now settle cleanly without keeping the WebGL loop running, while scroll/resize listeners keep stationary travelling orbs aligned.

## 0.3.0

- Even breathing wave (`breathAt`) without jumps or heartbeats.
- Published to npm (`proof-orb` and `proof-orb/flow`).

## 0.2.0

- Colour themes (`mint`, `forest`, `violet`, `graphite`), single-colour palette generation (`shadesOf`), and look-alike accessibility checks (`checkTheme`, `defineTheme`).

## 0.1.0

- Initial `<proof-orb>` web component and `proof-orb/flow` (`AnswerFlow`).
