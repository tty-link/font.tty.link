/// <reference path="./dom-names.d.ts" />
/* 디자인 규칙 풀이. 브라우저 런타임과 같은 구현을 DOM 없이 부른다. 구현은 font-kku-rule-resolution.js. */
import type FontKku = require("../font-kku.js");

declare namespace FontKkuRuleResolution {
  type Role = "initial" | "medial" | "final" | "standalone";
  type NodeFace = "device" | "element" | "svg" | "sprite" | "mixed";
  interface Request { jamo?: string; role?: string; rootRole?: string; layout?: string; hasFinal?: boolean; binding?: any; inherited?: any; [detail: string]: any; }
  interface Choice { kind: string; winner: string; value: any; rule: any; }
  interface Options { recipes?: any; recipeDefaults?: any; catalog?: any; [option: string]: any; }
  interface Problem { code: string; path: string; message: string; }
  interface Validation {
    ok: boolean; errors: Problem[]; warnings: Problem[];
    /** 빠진 칸을 채운 디자인. 거절하면 null */
    normalized: NormalizedDesign | null;
  }
  interface NormalizedDesign {
    version: string; revision: string; mode: string; isMixed: boolean; face: NodeFace; layout: FontKku.DesignLayout | null;
    composition: any; sources: Record<string, any>; defaults: Record<string, any>; roleSources: Record<string, string>; rules: any[];
    fallback: Record<string, any>; [detail: string]: any;
  }
  interface JamoPlan {
    jamo: string; originalJamo: string; role: string; hostFace: NodeFace; nodeFace: NodeFace | null; status: string;
    diagnostic: any; diagnostics: any[]; recoveryScope: string | null; provenance: any; items: any[]; trace: any[];
  }
  interface SlotPlan extends Omit<JamoPlan, "hostFace"> { slot: string; [detail: string]: any; }
  interface SyllablePlan {
    syllable: string; kind: string; topology: any; depth: { vowel: string; coda: string }; hostFace: NodeFace; status: string;
    recoveryScope: string | null; preservedSlots: string[]; recoveredSlots: string[]; diagnostics: any[]; slots: SlotPlan[]; items: any[]; trace: any[];
  }
  interface TextPlan { text: string; hostFace: NodeFace; status: string; diagnostics: any[]; usedSources: string[]; glyphs: SyllablePlan[]; }
  interface Eligibility { ok: boolean; code: string | null; blockers: Array<{ code: string; reason: string; [detail: string]: any }>; hasHiddenBlockers: boolean; }
  interface Dependencies {
    text: string; mode: string; version: string; visibleSources: any[]; hiddenSources: any[]; unreferencedSources: any[];
    unknownSets: any[]; unattachedGenerators: any[]; unconfirmedSprites: any[]; exportEligibility: Eligibility; [detail: string]: any;
  }

  const LEGACY_VERSIONS: readonly string[];
  const MIXED_VERSION: "draft-mixed";
  const LEGACY_MODES: readonly string[];
  const MIXED_MODE: "mixed";
  const LEGACY_SOURCE_KINDS: readonly string[];
  const SOURCE_KINDS: readonly string[];
  const SURFACE_CONTRACT: Record<string, any>;

  function fits(rule: any, request: Request): boolean;
  function winner(design: any, request: Request, field: string): any;
  function source(design: any, request: Request): Choice;
  function bundle(design: any, request: Request): Choice;
  function fallbacks(design: any, request: Request): Choice;
  function nodeFaceForSource(source: FontKku.DesignSource | null | undefined): NodeFace | null;
  function nodeFaceForParts(faces: NodeFace[]): NodeFace | null;
  function detectRecipeCycles(recipeIndex: any, customTargets?: any): any[];
  /** 고치지 않고 검사만 한다. */
  function validateDesign(input: unknown, options?: Options): Validation;
  /** 틀린 디자인이면 던진다. */
  function normalizeDesign(input: FontKku.Design, options?: Options): NormalizedDesign;
  function planJamo(jamo: string, design: FontKku.Design | NormalizedDesign, options?: Options): JamoPlan;
  function planSyllable(char: string, design: FontKku.Design | NormalizedDesign, options?: Options): SyllablePlan;
  function planText(text: string, design: FontKku.Design | NormalizedDesign, options?: Options): TextPlan;
  function analyzeDependencies(design: FontKku.Design | NormalizedDesign, text: string, options?: Options): Dependencies;
}
export = FontKkuRuleResolution;
export as namespace FontKkuRuleResolution;
