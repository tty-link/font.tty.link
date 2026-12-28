/// <reference path="./dom-names.d.ts" />
/* 자모마다 고른 재료·방식과 규칙. 고친 결과는 새 디자인으로 돌려준다. 구현은 font-studio-design-rules.js. */
import type FontKku = require("../font-kku.js");
import type Catalog = require("./font-studio-recipe-catalog.js");

declare namespace FontStudioDesignRules {
  type Design = FontKku.Design;
  type Role = "initial" | "medial" | "final" | "standalone";
  type Method = "auto" | "direct" | "compose";
  type Effect = "error" | "primitive" | "lost-original" | "degraded" | "source-changed" | "changed";
  interface Target { jamo: string; role?: Role; part?: string; }
  interface Choice {
    ruleId: string | null; ruleIds: string[]; origin: string; source: string | null; method: Method | null; recipe: string | null;
    bindings: Record<string, FontKku.DesignApply> | null; fallbackSources: string[] | null; fit: string | null;
  }
  interface ChoiceInput {
    jamo: string; role?: Role; source?: string | null; method?: Method | null; recipe?: string | null; bindings?: Record<string, FontKku.DesignApply> | null;
    fallbackSources?: string[] | null; fit?: string | null; [detail: string]: any;
  }
  interface RuleSpec {
    id?: string; jamo?: string; role?: string | null; vowelLayout?: string | null; hasFinal?: boolean | null; source?: string | null; method?: string | null;
    recipe?: string | null; fit?: string | null; [detail: string]: any;
  }
  interface Refused { code: string; field: string | null; message: string; }
  type Summary = Record<"source" | "method" | "recipe" | "result" | "status" | "diagnostic", any>;
  interface Impact { jamo: string; role: Role; before: Summary; after: Summary; effect: Effect; [detail: string]: any; }
  interface RuleEdit {
    design: Design | null; id: string | null; refused: Refused[]; collisions: any[];
    /** 같은 조건의 규칙이 이미 있어 거절하면 그 규칙의 id */
    existing?: string;
  }

  const ROLES: Role[];
  const MIX_ROLES: Role[];
  const METHODS: Method[];
  const COMPOUND_MEDIALS: string;
  const RULE_ID: RegExp;
  const EFFECTS: Effect[];
  const EFFECT_TEXT: Record<Effect, string>;
  const IMPACT_PREFIX: string;
  const ROLE_LABEL: Record<Role, string>;
  const VOWEL_LAYOUTS: string[];
  const VOWEL_LAYOUT_LABEL: Record<string, string>;
  const METHOD_LABEL: Record<Method, string>;
  const FIT_LABEL: Record<string, string>;
  const SPEC_FIELDS: string[];
  const catalog: typeof Catalog;

  function fnv1a(text: string): string;
  function stableJson(value: unknown): string;
  function recipesFor(jamo: string): Array<Catalog.Recipe & { isDefault: boolean }>;
  function defaultRecipe(jamo: string): string | null;
  function recipe(id: string): Catalog.Recipe | null;
  function partsOf(recipeId: string): Catalog.Part[] | null;
  function bindableParts(recipeId: string): string[];
  function roleJamo(role: Role): string[];
  function ruleId(kind: string, jamo: string, role?: string): string;
  function slotRules(design: Design, jamo: string, role?: string): FontKku.DesignRule[];
  function getChoice(design: Design, jamo: string, role?: string): Choice;
  function setChoice(design: Design, choice: ChoiceInput, options?: { origin?: string }): Design;
  function clearChoice(design: Design, jamo: string, role?: string): Design;
  function choiceAllowed(design: Design, profiles: any, jamo: string, role: string | null, method: string): { ok: boolean; code: string | null; reason: string | null; warning?: boolean };
  function locks(design: Design): FontKku.DesignLock[];
  function isLocked(design: Design, target: Target): boolean;
  function setLock(design: Design, target: Target, on: boolean): Design;
  function autoMix(design: Design, options?: { seed?: string | number; scope?: any; sourceIds?: string[]; roles?: Role[] }): Design;
  function clearMix(design: Design, options?: { roles?: Role[] }): Design;
  /** 뺄 수 없으면 `ok: false`와 까닭을 준다. */
  function removeSource(design: Design, id: string): {
    ok: boolean; design: Design | null; reason: string | null; defaultSource: string | null; droppedRules: string[]; clearedRoles: string[]; fallbackPruned: string[];
  };
  function summarizeTrace(trace: any[] | null | undefined): Summary;
  function effectOf(beforeTrace: any[] | null, afterTrace: any[] | null): Effect | null;
  function impactPairs(): Array<{ jamo: string; role: Role }>;
  /** 바꾸기 전·후 디자인을 런타임에 잠깐 등록해 달라지는 자모를 고른다. */
  function impactOf(change: { before: Design | null; after: Design | null; sets?: { before?: any; after?: any } }, runtime: any, options?: { pairs?: Array<{ jamo: string; role: Role }> }): Impact[];
  function ruleKind(rule: any): "rule" | "context" | "pick" | "mix";
  function ruleSpec(rule: any): RuleSpec;
  function describeRule(rule: any): { when: string; what: string; kind: string };
  function ruleFromSpec(design: Design, spec: RuleSpec, keep?: any): { match: any; apply: any; refused: Refused[] };
  function addRule(design: Design, spec: RuleSpec): RuleEdit;
  function updateRule(design: Design, id: string, spec: RuleSpec): RuleEdit;
  function ruleChoices(jamo: string): { roles: string[]; vowelLayouts: string[]; methods: string[]; fits: string[]; recipes: Array<{ id: string; isDefault: boolean }> };
}
export = FontStudioDesignRules;
export as namespace FontStudioDesignRules;
