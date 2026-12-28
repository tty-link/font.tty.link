/* 글꼴 CSS 검사(글꼴 계약 v2). 구현은 font-kku-lint.js. */
declare namespace FontKkuLint {
  type Severity = "error" | "warning" | "info";
  interface Finding {
    severity: Severity; code: string; message: string; line: number; column: number; detail?: string;
    [more: string]: unknown;
  }
  /** `spec/css-variables.json`에서 만든 변수 등록부. */
  interface Digest { registryVersion: string; contract: string; layers: string[]; variables: Record<string, any>; [more: string]: any; }
  interface SelectorClass {
    selector: string; kind: "host" | "node" | "wrapper" | null; context: boolean; identity: boolean; expected: string | null;
    problems: Array<{ code: string; message: string }>; scopeId: string | null; guess: string | null; [more: string]: unknown;
  }

  const LAYERS: string[];
  /** 검사 코드와 뜻 */
  const CODES: Record<string, string>;
  const DIGEST: Digest;
  const PAINT_PROPERTIES: string[];
  const HOST_TEXT_PROPERTIES: string[];
  const SELECTORS: Record<string, any>;

  function lint(cssText: string, options?: { fileName?: string; digest?: Digest; [option: string]: unknown }): Finding[];
  /** 사람이 읽을 글로 옮긴다. */
  function format(findings: Finding[], fileName?: string): string;
  /** 값이 가리키는 주소 — `url()`·`src()`와 `image-set()`의 문자열. CSS 이스케이프를 풀어 준다. */
  function readUrls(value: string): string[];
  function classifySelector(complex: string, fontId?: string | null): SelectorClass;
  /** 값의 문제를 모두 준다. 맞는 값이면 빈 배열, 등록부에 없는 변수면 null. */
  function checkValue(name: string, value: string, digest?: Digest): Array<{ code: string; message: string }> | null;
}
export = FontKkuLint;
export as namespace FontKkuLint;
