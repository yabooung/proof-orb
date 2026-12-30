export type OrbState = 'idle' | 'working' | 'waiting' | 'verified' | 'warning' | 'error';
export type PaletteName = 'idle' | 'working' | 'verified' | 'warning' | 'error';
/** Four '#RRGGBB' colours, from the shaded side to the lit side. */
export type Palette = [string, string, string, string];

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
export const PALETTES: Readonly<Record<PaletteName, string[]>>;
export function parseProgress(value: string | null): number;
export function breathAt(phase: number): number;
export function targetFor(state: string, progress?: number, diameter?: number, quiet?: boolean): OrbTarget;
export function parseHex(hex: string): number[];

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
  label: string;
  set palettes(value: Partial<Record<PaletteName, Palette>>);
  pulse(): void;
  moveTo(target: Element | null, options?: MoveOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'proof-orb': ProofOrb;
  }
}
