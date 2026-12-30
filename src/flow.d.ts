import type { ProofOrb } from './proof-orb.js';

export interface FlowParts {
  orb: ProofOrb;
  home: Element;
  answer: Element;
  status?: Element;
  mark?: string;
}
export interface CheckResult {
  /** Whether your own check found the citation in the source. Anything but true counts as no. */
  confirmed: boolean;
  /** Share of citations confirmed so far, 0 to 1. */
  progress?: number;
  /** The passage in the source to mark. */
  highlight?: HTMLElement;
  text?: string;
}
export type Verdict = 'verified' | 'warning';

export function ease(x: number): number;
export function verdict(checks: boolean[]): Verdict;
export function splitWords(text: string): string[];

export class AnswerFlow {
  constructor(parts: FlowParts);
  say(text?: string): void;
  rest(target: Element, options?: { size?: number }): void;
  start(text?: string): void;
  found(text?: string): void;
  ask(target: Element, text?: string): void;
  resume(text?: string): void;
  write(piece: string | Element, into?: Element): void;
  check(citation: Element, result: CheckResult): Promise<void>;
  finish(texts?: Partial<Record<Verdict, string>>): Verdict;
  fail(text?: string): void;
}
