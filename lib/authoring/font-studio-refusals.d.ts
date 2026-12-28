/* 거절 코드와 문구. 구현은 font-studio-refusals.js. */
declare namespace FontStudioRefusals {
  interface Refusal { code: string; message: string; hint?: string; detail?: string; suggestScope?: string; }
  const CODES: string[];
  function has(code: string): boolean;
  /** 모르는 코드면 던진다. */
  function make(code: string, params?: Record<string, unknown>): Refusal;
  function tone(code: string): string;
  function line(refusal: Refusal | null | undefined): string;
}
export = FontStudioRefusals;
export as namespace FontStudioRefusals;
