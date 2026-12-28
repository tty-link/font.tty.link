/// <reference path="./dom-names.d.ts" />
/* 글꼴 묶음(font-kku-font-package, .font-kku.json). 구현은 font-studio-package.js. */
import type FontKku = require("../font-kku.js");
import type Draw = require("./font-studio-draw-model.js");

declare namespace FontStudioPackage {
  type Kind = "package" | "project" | "draft" | "bundle" | "design" | "css" | "unknown";
  interface Problem { code: string; path: string; message: string; }
  interface Manifest {
    id: string; name: string; base?: { id: string; rev?: string }; runtime: { version: string | null; [detail: string]: any }; layouts?: Record<string, string>;
    contentRev: string; createdAt: string; updatedAt: string; license?: any; environmentSource?: "design"; [detail: string]: any;
  }
  interface FontPackage {
    format: string; version: number; manifest: Manifest;
    /** 글꼴 CSS. 파일로 저장하는 글 그대로다. */
    css: string;
    /** 고치던 원문. css와 다를 때만 있다. */
    sourceCss?: string; baseUrl?: string; preview?: { text?: string; [detail: string]: any } | null;
    /** `json`은 저장된 글 그대로다. 규칙에 맞는지는 `RuleResolution.validateDesign()`으로 본다. */
    design?: { json: FontKku.Design; applied?: boolean; participants?: Record<string, any>; [detail: string]: any } | null;
    /** 저장된 글 그대로다. `Draw.createDoc()`에 넣어 쓴다. */
    drawings?: Draw.DocInput | null;
    material?: { kind?: string; path?: string; sheet?: string | null; sheetOmitted?: any; [detail: string]: any } | null;
    review?: any; environment?: any; history?: any; extra?: Record<string, any>;
    /** 이 판이 모르는 칸도 그대로 둔다. */
    [detail: string]: any;
  }
  interface ProjectOptions {
    css?: string; id?: string; name?: string; base?: any; runtime?: any; createdAt?: string; now?: any; license?: any; history?: any; keep?: Record<string, any>; extra?: any;
    [option: string]: any;
  }
  interface Read {
    ok: boolean; kind: Kind; errors: Problem[];
    /** 그대로 열 묶음(package·project·draft·css) */
    package?: FontPackage | null;
    /** 글꼴 CSS가 없어 지금 글꼴에 적용할 것(bundle·design) */
    apply?: { bundle?: any; design?: FontKku.Design; text: string };
    savedAt?: any;
  }

  const FORMAT: string;
  const VERSION: number;
  const PROJECT_FORMAT: string;
  const PROJECT_VERSION: number;
  const DRAFT_FORMAT: string;
  const BUNDLE_FORMAT: string;
  const EXTENSION: string;
  const LIMITS: { maxBytes: number; maxCss: number; maxErrors: number };
  const KNOWN: string[];

  function detect(input: unknown): Kind;
  /** 고치지 않고 검사만 한다. */
  function validate(input: unknown, options?: { scan?: any; [option: string]: any }): { ok: boolean; package: FontPackage | null; errors: Problem[] };
  function fromProject(project: any, options?: ProjectOptions): FontPackage;
  function toProject(pkg: FontPackage): any;
  function fromDraft(value: any, options?: ProjectOptions): { ok: boolean; package?: FontPackage | null; savedAt?: any; errors: Problem[] };
  function toDraft(pkg: FontPackage, savedAt?: any): { format: string; version: number; savedAt: any; package: FontPackage };
  /** 묶음·프로젝트·초안·디자인·CSS를 가려 읽는다. */
  function fromAny(input: unknown, options?: ProjectOptions): Read;
  /** 이 판이 모르는 칸. `fromProject()`의 `keep`에 넣으면 제자리로 돌아간다. manifest·preview·design 안의 칸은 `{ manifest: { … } }`로 담긴다. */
  function keptFields(pkg: FontPackage): Record<string, any>;
  function contentRev(pkg: FontPackage): string;
  function cssFontId(css: string): string | null;
  function mixedResources(design: FontKku.Design | null, drawings?: Draw.DocInput | null): any[];
  function fileName(pkg: FontPackage | null): string;
  function serialize(pkg: FontPackage): string;
  function same(a: FontPackage, b: FontPackage): boolean;
  function stableJson(value: unknown): string;
}
export = FontStudioPackage;
export as namespace FontStudioPackage;
