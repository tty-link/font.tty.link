/// <reference path="./dom-names.d.ts" />
/* 디자인 묶음(.fkk-bundle.json). 구현은 font-studio-bundle-model.js. */
import type FontKku = require("../font-kku.js");
import type Draw = require("./font-studio-draw-model.js");
import type Reproducibility = require("./font-studio-reproducibility-model.js");

declare namespace FontStudioBundleModel {
  type Severity = "error" | "warning" | "info";
  interface Item { code: string; severity: Severity; jamo?: string | null; role?: string | null; detail?: string | null; [more: string]: any; }
  interface Preflight { items: Item[]; reproducible: boolean; }
  interface RuntimeInfo { version: string | null; layouts: Record<string, string>; }
  interface Bundle {
    format: string; version: number; createdAt?: string; runtime?: RuntimeInfo; design: FontKku.Design; drawings: Draw.Doc[]; preflight?: Preflight;
    reproducibility?: Reproducibility.Manifest | null;
  }
  interface Problem { code: string; path: string; message: string; }

  const FORMAT: string;
  const VERSION: number;
  const EXTENSION: string;
  const TOP_KEYS: string[];
  const REQUIRED_KEYS: string[];
  const LIMITS: Record<string, number>;
  const CODES: Record<string, { severity: Severity; text: string }>;
  const CODE_ORDER: string[];
  const SEVERITIES: Severity[];
  const SHIPPED_SETS: string[];
  const RESERVED_SETS: string[];
  const ROLE_TEXT: Record<string, string>;

  function runtimeInfo(runtime?: any): RuntimeInfo;
  function compareDependencies(bundle: Bundle | null, current: any): ReturnType<typeof Reproducibility.compare>;
  function rolePairs(): Array<{ jamo: string; role: string }>;
  function collectPlans(runtime: any, name: string, pairs?: Array<{ jamo: string; role: string }>): Array<{ jamo: string; role: string; trace?: any[]; items?: any[]; error?: string }>;
  function preflight(input: {
    design: FontKku.Design; drawings?: Draw.Doc[]; shippedSets?: string[]; profiles?: any; runtimeLayouts?: any; plans?: any[]; identity?: any; [detail: string]: any;
  }): Preflight;
  function summary(result: Preflight | null): { error: number; warning: number; info: number; reproducible: boolean };
  function describeItem(item: Item): string;
  function build(input: {
    design: FontKku.Design; drawings?: Draw.Doc[]; runtimeInfo?: RuntimeInfo; preflight?: Preflight; createdAt?: string; reproducibility?: Reproducibility.Manifest | null;
    [detail: string]: any;
  }): Required<Omit<Bundle, "reproducibility">> & Pick<Bundle, "reproducibility">;
  function serialize(bundle: Bundle): string;
  function fileName(bundle: Bundle | null): string;
  /** 글이나 객체를 읽고 검사한다. 틀리면 `ok: false`, `bundle: null`과 `errors`를 준다. */
  function parseBundle(input: unknown, options?: { maxBytes?: number; runtime?: any }): { ok: boolean; bundle: Bundle | null; errors: Problem[] };
  function scanUnsafe(value: unknown, path: string, depth: number, errors: Problem[], glyphText?: any): void;
  function resolveNames(bundle: Bundle, registered?: string[] | Record<string, string | null>, options?: { reserved?: string[] }): { bundle: Bundle; renamed: Array<{ from: string; to: string }> };
  function jamoJs(doc: Draw.Doc): string;
  function snippet(design: FontKku.Design, doc?: Draw.Doc | null, options?: { name?: string }): string;
}
export = FontStudioBundleModel;
export as namespace FontStudioBundleModel;
