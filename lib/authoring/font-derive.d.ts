/* 파생 글꼴. 구현은 font-derive.js. */
declare namespace FontKkuDerive {
  interface Header { id: string; base: string; version: string | null; hash: string | null; }
  interface Parsed { base: string; begin: number; end: number; text: string; body: string; }

  const BEGIN: string;
  const END: string;
  const LAYER_ORDER: string;
  const TUNE_ORDER: string;
  const STUDIO_HEADER: string;
  const SHIPPED_FONTS: string[];
  /** 꾸러미에 든 글꼴의 id인가. */
  function shipped(name: string): boolean;
  function digest(text: string): string;
  /** 작업실이 만든 파생 글꼴이 아니면 null. */
  function header(text: string): Header | null;
  function retitle(text: string, id: string): string;
  function deriveBody(source: string, base: string, id: string): { css: string; tune: boolean };
  function tidy(css: string): string;
  function generatedText(base: string, css: string): string;
  function block(source: string, base: string, id: string): { text: string; tune: boolean };
  /** `source`(바탕 글꼴 `base`의 CSS)에서 id가 다른 글꼴 CSS를 만든다. */
  function derive(source: string, base: string, id: string, options?: { version?: string; hand?: string; note?: string; tune?: boolean }): string;
  function parse(text: string): Parsed | null;
  function fontId(text: string): string | null;
  function rebase(text: string, source: string, options?: { version?: string }): string;
  function upToDate(text: string, source: string): boolean;
  function flatten(text: string): string;
}
export = FontKkuDerive;
export as namespace FontKkuDerive;
