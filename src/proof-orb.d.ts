export type OrbState = 'idle' | 'working' | 'waiting' | 'verified' | 'warning' | 'error';
export type PaletteName = 'idle' | 'working' | 'verified' | 'warning' | 'error';
export type RgbTuple = [number, number, number];
export type RgbPalette = [RgbTuple, RgbTuple, RgbTuple, RgbTuple];
/** One '#RRGGBB' colour, or four from the shaded side to the lit side. */
export type Palette = string | [string, string, string, string];
export type Palettes = Partial<Record<PaletteName, Palette>>;

export interface OrbTarget {
  palette: PaletteName;
  level: number;
  breath: number;
  seconds: number;
  flow: number;
  hole: number;
  lift: number;
}

export const STATES: Readonly<Record<OrbState, string>>;
export function themeNames(): string[];
/** Override the default screen-reader labels used when no `label` attribute is set. */
export function defineLabels(labels: Partial<Record<OrbState, string>>): void;
/** Adds or replaces a theme. Returns states that could be mistaken for each other. */
export function defineTheme(name: string, palettes: Palettes): string[];
export function checkTheme(palettes: Palettes): string[];
export function shadesOf(hex: string): RgbPalette;
export function parseProgress(value: string | null): number;
export function breathAt(phase: number): number;
export function targetFor(state: string, progress?: number, diameter?: number, quiet?: boolean, alive?: boolean): OrbTarget;
export function parseHex(hex: string): RgbTuple;

export interface MoveOptions {
  place?: 'center' | 'before' | 'after' | 'under' | 'stop';
  size?: number;
  gap?: number;
  along?: number;
  speed?: number;
  jump?: 'line';
}
export function spring(o: Record<string, number>, key: string, goal: number, speed: number, dt: number): void;
export function pointFor(
  box: { left: number; right: number; top: number; width: number; height: number },
  options?: Pick<MoveOptions, 'place' | 'gap' | 'along'>,
): [number, number];

export class ProofOrb extends HTMLElement {
  state: OrbState;
  progress: number;
  quiet: boolean;
  alive: boolean;
  label: string;
  /** 'mint', 'forest', 'violet', 'graphite', or a name given to defineTheme(). */
  theme: string;
  set palettes(value: Palettes | null);
  readonly tint: string;
  pulse(): void;
  moveTo(target: Element | null, options?: MoveOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'proof-orb': ProofOrb;
  }
}
