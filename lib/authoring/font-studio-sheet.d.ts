/* 자소판(그림 자소) 칸. 구현은 font-studio-sheet.js. */
declare namespace FontStudioSheet {
  type CellKind = "consonant" | "vowel" | "coda-cluster";
  type Quality = "smooth" | "crisp" | "pixel";
  interface Row { kind: CellKind; label: string; only?: string[]; }
  interface Cell { row: number; col: number; kind: CellKind; label: string; rowLabel: string; }
  type Declarations = Array<[name: string, value: string]>;

  const CONSONANTS: string[];
  const VOWELS: string[];
  const CODA_CLUSTERS: string[];
  const MASTER_CELL: number;
  const COLS: number;
  const EXPORT_CELLS: number[];
  const SMALL_TEXT_PRESET: Declarations;
  const OPTICAL_SMALL: Declarations;

  function rowLayout(rowCount: number): Row[];
  function renderingFor(quality: string): string;
  function qualityFor(rendering: string): Quality;
  function scaledPath(pathValue: string, scale: number): string;
  function isVectorSheet(pathValue: string): boolean;
  /** 빈 경로면 null. */
  function rasterPath(pathValue: string): string | null;
  function urlValue(pathValue: string): string;
  function multiScaleDeclarations(pathValue: string, scales?: number[]): Declarations;
  function autoPreviewCell(cssPx: number, devicePixelRatio: number, masterCell: number): number;
  function pixelSignature(data: ArrayLike<number>, cellPx?: number): string;
  /** 붙여 넣을 수 있으면 null, 아니면 까닭. */
  function pasteProblem(clipWidth: number, clipHeight: number, cellPx: number): string | null;
  function opticalPageCss(fontId: string): string;
  function checkSheetSize(width: number, height: number, cols?: number, declared?: number | null): { ok: true; cell: number; rows: number } | { ok: false; message: string };
  function kindsForRows(rows: number): CellKind[];
  function safeAssetPath(value: string): boolean;
  /** 쓸 수 있는 값이면 null, 아니면 까닭. */
  function unsafeValue(value: string): string | null;
  function cellLabel(layout: Row[], row: number, col: number): string | null;
  function labeledCells(layout: Row[]): Cell[];
  function readSpriteInfo(cssText: string): { url: string | null; cols: number | null; rows: number | null; kinds: CellKind[] | null };
  function sanitizeFontName(value: string): string;
  function spriteFontTemplate(name: string, spritePath: string): string;
  /** 옛 자소판 프로젝트(font-kku-sprite-project v1)가 아니면 던진다. */
  function migrateV1Project(value: unknown): {
    name: string; css: string; sheetPng: string | null; spritePath: string; previewText: string | null;
    skipped: Array<{ variable: string; reason: string }>;
  };
}
export = FontStudioSheet;
export as namespace FontStudioSheet;
