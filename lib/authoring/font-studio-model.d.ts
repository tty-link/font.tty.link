/* 글꼴 CSS의 자리·변수 모델. 구현은 font-studio-model.js. */
declare namespace FontStudioModel {
  type Scope = "family" | "slot" | "slotJamo" | "jamo" | "case" | "context" | "glyph";
  type ShapeRange = "principle" | "jamo" | "case" | "glyph";
  type Specificity = [number, number, number];

  /** 규칙을 감싼 조건(`@media` 등) */
  interface Condition { type: string; text: string; [detail: string]: unknown; }
  interface Declaration {
    name: string; value: string; important: boolean; custom: boolean;
    start: number; end: number; valueStart: number; valueEnd: number; line: number; column: number;
    /** 브라우저가 버리는 선언이면 까닭 */
    invalid: string | null; index: number;
    [detail: string]: unknown;
  }
  interface Rule {
    type: "block"; kind: string; selector: string; prelude: string;
    preludeStart: number; preludeEnd: number; bodyStart: number; bodyEnd: number; end: number; closed: boolean;
    line: number; column: number; layer: string | null; layerKey: Array<number | null>; conditions: Condition[];
    nested: boolean; order: number; invalid: string | null; declarations: Declaration[]; children: any[];
    /** 중첩 규칙이면 바깥 선택자를 푼 것 */
    effectiveSelector: string; specificity: Specificity;
    [detail: string]: unknown;
  }
  interface Problem { code: string; message: string; line?: number; column?: number; [detail: string]: unknown; }
  interface Range { start: number; end: number; base: string; }
  interface Document {
    text: string; eol: string; indentUnit: string; rules: Rule[]; errors: Problem[];
    /** 생성한 구간(파생 글꼴). 없으면 null */
    locked: Range | null;
    items: Array<Record<string, any>>; statements: Array<Record<string, any>>; atRules: Array<Record<string, any>>; groups: Array<Record<string, any>>;
    nesting: Array<Record<string, any>>; important: Array<Record<string, any>>; layers: Record<string, any>; layerOrder: string[];
    position(offset: number): { line: number; column: number };
    lineOf(offset: number): number;
  }
  interface PropertySpec {
    key: string; type: string; role: string; roleFallback: boolean; offset: string | null; combine: string | null; neutral: string | null; unit: string;
    fontVar: string | null;
  }
  interface Slot { parent: string | null; role: string; emitted: boolean; defaults: Record<string, string | null>; }
  interface NodeInfo {
    pos: string; jamo?: string | null; role?: string | null; resolver?: Resolver | null; source?: PartialSource | null; value?: string | null;
    glyph?: Record<string, any> | null; [detail: string]: unknown;
  }
  interface Source {
    variable: string; value: string; important: boolean; uncertain: boolean; scope: string; element: any; layer: string | null;
    selector: string; line: number; conditions: Condition[]; specificity: Specificity; rule: Rule; declaration: Declaration;
  }
  type PartialSource = Partial<Omit<Source, "rule">> & { rule?: Partial<Rule> | null };
  interface ResolvedEntry { property: string; slotVar: string | null; chain: string[]; source: Source | null; value: string | null; [detail: string]: any; }
  interface Resolver {
    doc: Document; node: any; host: any; chain: any[]; pos: string | null; role: string | null; jamo: string | null;
    lookup(name: string): Source | null;
    lookupAt(target: any, name: string): Source | null;
    overrideBelowHost(name: string): Source | null;
    entry(property: string): ResolvedEntry;
    [detail: string]: any;
  }
  interface EditTarget {
    layer: string; selector: string; variable: string; rule: Rule | null; existing: Declaration | null;
    mode: "edit" | "create" | "split"; baseValue: string | null; currentValue: string | null;
    shared: any; blocked: any; escalation: any; note: any; [detail: string]: any;
  }
  interface DeclarationChange { layer: string | null; selector: string; property: string; before: string | null; after: string | null; line: number; }
  interface History {
    undo: string[]; redo: string[];
    record(before: string): void; begin(current: string): void; end(current: string): boolean; grouping(): boolean;
    /** 되돌릴 CSS. 없으면 null */
    back(current: string): string | null; forward(current: string): string | null; clear(): void;
  }

  const LAYERS: string[];
  const LAYER_STATEMENT: string;
  const TUNE_LAYER: string;
  const TUNE_STATEMENT: string;
  const SHAPE_TUNE_PROPERTIES: string[];
  const SHAPE_CORRECTION_PROPERTIES: string[];
  const SHAPE_SCOPES: Record<ShapeRange, boolean>;
  const SLOT_CONTRACT: Record<string, Slot>;
  const PROPERTIES: PropertySpec[];
  const SCOPE_LADDER: Scope[];
  const CORRECTION_LEVELS: string[];

  function parse(text: string, options?: { seedLayers?: string[] }): Document;
  function diagnostics(doc: Document): Problem[];
  function derivedRange(text: string): Range | null;
  function shapeScopeBreaksPrinciple(model: string, range: string): boolean;
  function shapeTarget(doc: Document, font: string, info: Record<string, any>, property: string, range?: ShapeRange | null): EditTarget | null;
  function slotFamily(pos: string): { parent: string | null; role: string | null; members: string[] } | null;
  function pageOnlyVariables(): string[];
  function selectorSpecificity(selectorList: string): Specificity;
  function complexSpecificity(selector: string): Specificity;
  function canonicalSelector(selector: string): string;
  function sameSelector(a: string, b: string): boolean;
  function splitSelectorList(value: string): string[];
  function subjectCompound(complex: string): string;
  function selectorCompounds(complex: string): Array<{ combinator: string | null; simples: Array<Record<string, any>> }>;
  function ruleCoverage(rule: Rule): { jamo: string[]; jamoBase: string[]; pos: string[]; anyJamo: boolean; anyPos: boolean };
  function ladderRung(source: PartialSource | null | undefined): Scope | "tune" | null;
  function narrowerRung(a: string | null, b: string | null): boolean;
  function unescapeIdent(value: string): string;
  function cssString(value: string): string;
  function createResolver(doc: Document, node: any, host?: any, options?: {
    matches?(element: any, selector: string): boolean; parentOf?(element: any): any; evaluateCondition?(condition: any): boolean | null;
  }): Resolver;
  function resolveNode(doc: Document, node: any, host?: any, options?: Record<string, any>): ResolvedEntry[];
  function cascadeCompare(a: any, b: any): number;
  function compareLayerKeys(a: Array<number | null>, b: Array<number | null>): number;
  function findRule(doc: Document, layer: string, selector: string, name?: string | null): Rule | null;
  /** 규칙이 없으면 만든다. 고친 CSS 전체를 돌려준다. */
  function setDeclaration(text: string, layer: string, selector: string, name: string, value: string): string;
  function removeDeclaration(text: string, layer: string, selector: string, name: string): string;
  function setRuleDeclaration(text: string, rule: Rule, name: string, value: string): string;
  function removeRuleDeclaration(text: string, rule: Rule, name: string): string;
  /** 값이 빈 문자열이면 선언을 지운다. */
  function applyTarget(text: string, target: Pick<EditTarget, "layer" | "selector" | "variable"> & Partial<EditTarget>, value: string): string;
  /** 그 범위에 둘 수 없는 속성이면 null. */
  function editTarget(doc: Document, font: string, info: NodeInfo, property: string, scope?: Scope | null, context?: any, options?: Record<string, any>): EditTarget | null;
  function renameFont(text: string, from: string, to: string): string;
  function handEdits(pristine: string, edited: string): { css: string; tune: boolean; problems: string[] };
  function normalizeFontName(value: string): string;
  /** 글꼴 CSS가 밝힌 `--fy-*` 메타데이터(앞의 `--fy-`를 뗀 이름). */
  function readMetadata(text: string): Record<string, string>;
  /** 이스케이프를 푼 글. 이름이나 주소를 찾을 때만 쓴다 — 다시 해석할 수 있는 CSS가 아니다. */
  function readableText(text: string): string;
  /** 주석을 빈칸으로 바꾼 글. 문자열과 따옴표 없는 `url( … )` 안의 주석 표시는 둔다. `pick`을 주면 그것이 참인 주석만 뺀다. */
  function withoutComments(text: string, pick?: (comment: string) => boolean): string;
  function scopeFontIds(text: string): string[];
  function fontScope(font: string): string;
  /** 길이의 합으로 읽을 수 없는 값(`var()` 등)이면 null. */
  function offsetAdd(value: string, delta: number, unit?: string): string | null;
  function parseLengthSum(value: string): Record<string, number> | null;
  function normalizeValue(value: string): string;
  function lineDiffCount(before: string, after: string): number;
  function declarationDiff(before: string, after: string): DeclarationChange[];
  function contentRev(text: string): string;
  /** 자소판에 쓰는 단일 `url(...)` 값의 주소. 따옴표·이스케이프를 풀며 다른 값이나 여러 주소는 null이다. */
  function readUrlValue(value: string): string | null;
  function rewriteUrls(text: string, base: string): string;
  /** 미리보기에 넣을 글 — `rewriteUrls`에 더해, 해석기가 읽지 않은 깊은 안쪽 규칙(`nesting-depth`)을 뺀다. `doc`은 이미 해석한 문서. */
  function previewCss(text: string, base: string, doc?: ReturnType<typeof parse>): string;
  /** 해석기가 읽지 않은 너무 깊은 안쪽 규칙(`nesting-depth`)을 뺀 글. 주소는 그대로 둔다. */
  function withoutDeepRules(text: string, doc?: ReturnType<typeof parse>): string;
  function extractAtRules(text: string, names: string[]): string;
  function createHistory(limit?: number): History;
}
export = FontStudioModel;
export as namespace FontStudioModel;
