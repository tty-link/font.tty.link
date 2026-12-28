/// <reference path="./dom-names.d.ts" />
/* 디자인 JSON을 읽고 고치는 모델. 고친 결과는 새 디자인으로 돌려준다. 구현은 font-studio-design-model.js. */
import type FontKku = require("../font-kku.js");
import type Resolution = require("./font-kku-rule-resolution.js");

declare namespace FontStudioDesign {
  type Design = FontKku.Design;
  type Role = "initial" | "medial" | "final" | "standalone";
  type Profiles = Readonly<Record<string, FontKku.LayoutProfile>>;
  interface Message { code: string | null; path: string; message: string; [detail: string]: unknown; }
  interface TextError { message: string; line: number | null; column: number | null; }
  interface Conflict { ruleId: string | null; field: string; value: any; jamo: string | null; role: string | null; }
  interface Collision { jamo: string; role: string | null; field: string; rules: string[]; values: any[]; [detail: string]: any; }
  /** 고치지 못하면 `ok: false`, `design: null`과 까닭(`code`·`message`)을 준다. */
  interface Edit { ok: boolean; code?: string; message?: string; design: Design | null; [detail: string]: any; }
  interface RoleAssignment {
    role: string; label: string; sourceId: string | null; explicitSourceId: string | null; inherited: boolean; kind: string | null;
    kindLabel: string; easySummary: string; summary: string; source: FontKku.DesignSource | null; [detail: string]: any;
  }
  interface LayoutState { kind: string; profile: string | null; revision: string | null; model: string | null; }

  const TOP_KEYS: string[];
  const STUDIO_NAME: string;
  const ERROR_TEXT: Record<string, string>;
  const WARNING_TEXT: Record<string, string>;
  const MIXED_DIAGNOSTIC_TEXT: Record<string, string>;
  const FIXED_PROFILE: string;
  const JIKGYEOL_PROFILE: string;
  const SQUARE_PROFILE: string;
  const FIXED_MODELS: Record<string, boolean>;
  const COMPOUND_MEDIALS: string;
  const DEFAULT_FAMILY: string;
  const SVG_SETS: Array<{ id: string; label: string }>;
  const MATERIALS: Array<{ mode: string; title: string; help: string }>;
  const COMPARE_ROWS: Array<{ id: string; text: string; role: string; jamo: string; label: string }>;
  const LAYOUT_LABELS: Record<string, string>;
  const SOURCE_ID: RegExp;
  const MIXED_VERSION: string;
  const MIXED_MODE: string;
  const ROLES: string[];
  const ALL_ROLES: string[];
  const SOURCE_KINDS: string[];
  const SOURCE_KIND_LABELS: Record<string, string>;
  const SYMBOL_CANDIDATES: readonly string[];
  const EASY_ROLE_LABELS: Record<string, string>;
  const PRINCIPLE_CODES: string[];

  function clone<T>(value: T): T;
  function stableJson(value: unknown): string;
  function isMixed(design: unknown): boolean;
  /** `profiles`는 `FontKku.layoutProfiles`다. */
  function defaultDesign(profiles: Profiles): Design;
  /** 혼합 판으로 바꾼다. 바꾸기 전 디자인은 `backup`에 있다. */
  function enableMixed(design: Design, options?: { id?: string; idSuffix?: string }): { design: Design; backup: Design | null; converted: boolean; warnings: any[] };
  function toLegacyCopy(design: Design, targetMode: FontKku.SingleDesignMode, options?: Record<string, any>): {
    ok: boolean; design: Design; targetMode: string; original: Design;
    losses: Record<"sources" | "roles" | "rules" | "fallbacks" | "dynamic" | "sprite", any[]>;
  };
  function roleAssignments(design: Design): {
    isMixed: boolean; version: string | null; mode: string | null; defaultSourceId: string | null; defaultSource: FontKku.DesignSource | null;
    roles: Record<string, RoleAssignment>; sources: Array<{ id: string; kind: string; [detail: string]: any }>;
  };
  /** 단일 원천 디자인에서 다른 종류의 원천을 고르려면 `allowMixed: true`가 필요하다. */
  function withRoleSource(design: Design, role: Role | "default", spec: any, options?: { allowMixed?: boolean; [option: string]: any }): Edit;
  function withPartOverride(design: Design, spec: {
    jamo: string; role?: string; recipe?: string; part?: string; sourceId?: string; sourceSpec?: any; method?: string; partMethod?: string; allowMixed?: boolean;
    [detail: string]: any;
  }, options?: { allowMixed?: boolean; [option: string]: any }): Edit;
  function withSymbolMaterial(design: Design, spec: any, options?: { allowMixed?: boolean; [option: string]: any }): Edit;
  function withFallbackSources(design: Design, sourceIds: string[], options?: { allowPrimitive?: boolean; onComposeFailure?: string }): Edit;
  function inspectGenerators(design: Design, options?: any): any[];
  function inspectSprites(design: Design, options?: any): any[];
  function confirmSpriteBounds(design: Design, spec: any): Edit;
  function revertSpriteBorrow(design: Design, spec: any): Edit;
  function createMixedStarter(profiles: Profiles | null, options?: { id?: string; title?: string; fontFamily?: string; fontWeight?: number; assetSet?: string }): Design;
  /** 이 글을 글꼴 파일로 내보낼 수 있는지와 막는 까닭. */
  function exportEligibility(design: Design, text: string, options?: any): Resolution.Eligibility & { refusal: { code: string; message: string; hint?: string } | null; hiddenSources: any[] };
  function analyzeMixed(design: Design, text: string, options?: any): {
    ok: boolean; isMixed: boolean; validation: Resolution.Validation; text: string; plan: Resolution.TextPlan | null; fallbacks: any[]; [detail: string]: any;
  };
  function layoutState(design: Design | null, profiles?: Profiles | null): LayoutState;
  function layoutLabel(profile: string | null): string;
  function ruleSourceIds(rule: any): string[];
  function currentSet(design: Design): string | null;
  function currentFamilies(design: Design): { base: string | null; [role: string]: string | null } | null;
  /** 재료를 바꾼다. 사라진 원천을 가리키던 규칙은 `dropped`에 있다. */
  function withMode(design: Design, mode: FontKku.SingleDesignMode, params?: { set?: string; families?: { base?: string; initial?: string; medial?: string; final?: string } }): { design: Design; dropped: any[] };
  function fixedConflicts(design: Design): Conflict[];
  function principleWarnings(design: Design, profile: string, profiles?: Profiles | null): Conflict[];
  function principleFromWarnings(design: Design, warnings?: any[]): any[];
  function blockingConflicts(design: Design, profile: string, profiles?: Profiles | null): Conflict[];
  function describeConflict(conflict: Conflict): string;
  function conflictText(conflict: Conflict): string;
  /** 충돌이 있으면 `design`이 null이고 `conflicts`에 까닭이 있다. */
  function withLayout(design: Design, profile: string, profiles?: Profiles | null): { design: Design | null; conflicts: Conflict[]; warnings: Conflict[] };
  function ruleCollisions(rules?: any[]): Collision[];
  function resolveConflicts(design: Design, kind: "drop" | "flatten" | "compound", profile?: string | null, profiles?: Profiles | null): {
    design: Design | null; removed: any[]; flattened: any[]; collisions: Collision[]; conflicts?: Conflict[]; warnings?: Conflict[];
  };
  function describeCollision(entry: Collision): string;
  function collisionText(entry: Collision): string;
  function contextRules(design: Design): any[];
  function removeRule(design: Design, id: string): Design;
  function syntaxOffset(text: string): number | null;
  function parseDesignText(text: string): { design: Design; error?: undefined } | { design?: undefined; error: TextError };
  function textState(text: string, design: Design | null): { state: string; design: Design | null; error: TextError | null };
  function stripErrorPrefix(text: string): string;
  function describeError(error: unknown): Message & { text: string | null };
  function errorLine(error: unknown): string;
  function designFileName(design: Design | null): string;
  function pageName(design: Design | null): string;
  function pretty(design: Design): string;
  function pageSnippet(design: Design): string;
  function previewElement(design: Design): string;
  function nodeRole(roleAttr: string | null, stampAttr?: string | null): string | null;
  function headHas(syllable: string, target: { role: string; jamo: string }): boolean;
  function placementReadout(entries: any[], target: { role: string; jamo: string }, tolerance?: number): { count: number; variants: number; heads: number };
  function readoutText(row: { label: string }, readout: { count: number; variants: number; heads: number }, layout: any): string;
}
export = FontStudioDesign;
export as namespace FontStudioDesign;
