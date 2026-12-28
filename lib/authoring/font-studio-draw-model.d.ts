/* 자모 그림 문서. 고친 결과는 새 문서로 돌려준다. 구현은 font-studio-draw-model.js. */
declare namespace FontStudioDrawModel {
  type Stage = "origin8" | "basic24" | "full40";
  type Point = [number, number];
  type PointInput = Point | { x: number; y: number };
  type MatrixValue = [number, number, number, number, number, number];
  /** `registerJamo()`가 받는 도형: 중심선 획("M…"), 채운 윤곽, 타원. 좌표는 0–100 칸이다. */
  type Shape = string | { d: string; fill?: boolean } | { ellipse: [number, number, number, number]; fill?: boolean };
  interface Part { id: string; label: string; shapes: Shape[]; [detail: string]: any; }
  interface Cell { parts: Part[]; provenance: Provenance; [detail: string]: any; }
  interface Provenance { origin: string; at: string | null; from?: any; [detail: string]: any; }
  interface CellInput { parts: Array<{ id: string; label?: string; shapes: Shape[]; [detail: string]: any }>; provenance?: any; [detail: string]: any; }
  interface EditOptions { origin?: string; from?: any; at?: string; group?: any; label?: string; }
  interface SetOptions { frame: string; stroke: number; cap: string; join: string; }
  interface Doc { format: string; version: number; set: string; options: SetOptions; cells: Record<string, Cell>; }
  /** 저장된 문서. `createDoc()`이 빠진 칸을 채운다. */
  interface DocInput { format?: string; version?: number; set?: string; options?: Partial<SetOptions>; cells?: Record<string, Cell | CellInput>; }
  /** 글자를 그리는 데 드는 자모 칸 하나 */
  interface GlyphRequest { jamo: string; role: string; context: string; hasFinal: boolean; }
  interface Refused { code: string; message: string; }
  interface Segment { c: string; p: number[]; }
  interface SanitizedSvg {
    ok: boolean; shapes: Shape[]; warnings: string[]; rejected: Array<{ code: string; element: string; attribute?: string; message: string }>; refused: Refused | null; viewBox: [number, number, number, number] | null; commands: number;
  }

  const FORMAT: string;
  const VERSION: number;
  const SET_PREFIX: string;
  const DEFAULT_OPTIONS: SetOptions;
  const LIMITS: Record<string, number>;
  const BUNDLE_LIMITS: Record<string, number>;
  const CONTEXT_NAMES: Record<string, string>;
  const STAGES: Stage[];
  const STAGE_LABELS: Record<Stage, string>;
  const STATUS_TEXT: Record<string, string>;
  const HELPER: string;
  const Matrix: {
    IDENTITY: MatrixValue; multiply(a: MatrixValue, b: MatrixValue): MatrixValue; invert(m: MatrixValue): MatrixValue | null;
    apply(m: MatrixValue, x: number, y: number): Point; translate(x: number, y: number): MatrixValue;
    scale(sx: number, sy: number, cx?: number, cy?: number): MatrixValue; rotate(degrees: number, cx?: number, cy?: number): MatrixValue;
    isSimilarity(m: MatrixValue): boolean;
  };

  function stableJson(value: unknown): string;
  function fnv1a(text: string): string;
  /** 문서 일부를 주면 검사하고 채운다(틀리면 던진다). 글을 주면 세트 이름의 씨앗으로 쓴다. */
  function createDoc(seed?: string | DocInput): Doc;
  function normalizeDoc(input: unknown): { ok: boolean; doc: Doc | null; errors: Array<{ path: string; message: string }> };
  function isDoc(value: unknown): value is Doc;
  function isEmpty(doc: Doc | null): boolean;
  function newSetName(seed?: string): string;
  function isEditableKey(key: string): boolean;
  function baseOf(key: string): string;
  function cellKeys(doc: Doc): string[];
  function setCell(doc: Doc, key: string, value: CellInput | Shape[] | Shape, options?: EditOptions): Doc;
  function removeCell(doc: Doc, key: string): Doc;
  function setPart(doc: Doc, key: string, partId: string | null, value: { shapes: Shape[]; label?: string; [detail: string]: any } | Shape[] | Shape, options?: EditOptions): Doc;
  function removePart(doc: Doc, key: string, partId: string): Doc;
  function movePart(doc: Doc, key: string, partId: string, dx: number, dy: number): Doc;
  function scalePart(doc: Doc, key: string, partId: string, sx: number, sy?: number | null, origin?: Point | null): Doc;
  function rotatePart(doc: Doc, key: string, partId: string, degrees: number, origin?: Point | null): Doc;
  function transformPart(doc: Doc, key: string, partId: string, matrix: MatrixValue): Doc;
  function originOf(doc: Doc, jamo: string): string | null;
  /** `FontKku.registerJamo()`에 넘길 칸. */
  function toCells(doc: Doc): Record<string, { box: [number, number, number, number]; shapes: Shape[] }>;
  function registerOptions(doc: Doc): SetOptions;
  /** `runtime`(FontKku)에 그림 세트로 등록한다. 빈 문서면 등록하지 않고 false. */
  function register(doc: Doc, runtime: any): { name: string; cells: any } | false;
  function docRevision(doc: Doc): string;
  function cellsRevision(doc: Doc): string;
  function normalizeShape(shape: Shape, where?: string): Shape;
  function parsePath(d: string): Segment[];
  function readPath(d: string, limit?: number): { segments: Segment[]; commands: number; truncated: boolean };
  function serializePath(segments: Segment[], precision?: number): string;
  function transformSegments(segments: Segment[], matrix: MatrixValue): Segment[];
  function arcToCubics(x1: number, y1: number, rx: number, ry: number, degrees: number, large: number | boolean, sweep: number | boolean, x2: number, y2: number): number[][];
  function transformShapes(shapes: Shape[], matrix?: MatrixValue | null, options?: { precision?: number }): Shape[];
  function boundsOf(shapes: Shape[]): [number, number, number, number] | null;
  function ellipseData(cx: number, cy: number, rx: number, ry: number, precision?: number): string;
  function rdp<P extends PointInput>(points: P[], tolerance: number): P[];
  function polylineData(points: PointInput[], options?: { precision?: number; smooth?: any; closed?: boolean }): string;
  function freehandData(points: PointInput[], options?: { tolerance?: number; smooth?: any; closed?: boolean; precision?: number }): string;
  /** 스크립트·외부 참조를 뺀 도형만 남긴다. */
  function sanitizeSvg(text: string, options?: { maxBytes?: number; maxCommands?: number; [option: string]: any }): SanitizedSvg;
  function isCellKey(key: string): boolean;
  /** 자모를 찾지 못하면 null. 그 자모에 없는 칸을 가리키면 `key`가 null이고 `note`에 까닭이 있다. */
  function readCellName(text: string): { key: string | null; note: string } | null;
  function splitSvgBundle(text: string, options?: Record<string, any>): { ok: boolean; blocks: any[]; refused: Refused | null };
  function bundleImport(doc: Doc | null, text: string, options?: { bundleLimits?: any; assign?: any; fallback?: any; limits?: any }): {
    ok: boolean; complete: boolean; rows: any[]; cells: Record<string, Shape[]>; refused: Refused | null;
  };
  /** `state`는 `progress()`의 결과다. */
  function promptTargets(state: any): string[];
  function bundlePrompt(keys: string[], options?: { stroke?: number; [option: string]: any }): string;
  /** 한글 음절이나 자모가 아니면 null. */
  function glyphRequests(char: string): GlyphRequest[] | null;
  function planUsesDrawnOnly(plan: any, fromDoc?: any): boolean;
  /** `canDraw`는 글자가 아니라 그 글자의 자모 칸마다 부른다. */
  function drawnOnlyText(text: string, canDraw: (request: GlyphRequest) => boolean): { text: string; total: number; kept: number; dropped: string[] };
  function progress(doc: Doc, runtime: any): any;
  function sentenceCounts(sentence: string): Record<string, number>;
  function proposals(input: { progress: any; sentence?: string; statuses?: any; limit?: number }): Array<{ jamo: string; reason: string; count: number; status: any; stage: Stage }>;
  function contextsFor(jamo: string): string[];
  function keysFor(jamo: string): string[];
  function detachFromCapture(capture: any, options?: { margin?: number; at?: string }): { parts: Part[]; provenance: Provenance };
}
export = FontStudioDrawModel;
export as namespace FontStudioDrawModel;
