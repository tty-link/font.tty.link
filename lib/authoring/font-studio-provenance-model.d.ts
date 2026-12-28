/// <reference path="./dom-names.d.ts" />
/* 그려진 자모가 어디서 왔는지 푼다. 구현은 font-studio-provenance-model.js. */
import type FontKku = require("../font-kku.js");
import type Resolution = require("./font-kku-rule-resolution.js");

declare namespace FontStudioProvenanceModel {
  interface Winner { kind: string; winner: string; value: any; }
  interface Winners {
    source: Winner; bundle: Winner; fallbackSources: Winner; primary: Winner; rules: any[];
    ignored: Array<{ id: string; field: string; why: string; text: string; [detail: string]: any }>; unmatched: any[];
  }
  interface Lineage { jamo: string; kind: string; text: string; chain?: string[]; members: string[]; relatives: string[]; strokes: string[]; }

  const BUILTIN_SETS: string[];
  const DIAGNOSTICS: Record<string, string>;
  const QUESTIONS: string[];

  function normalizeRules(design: FontKku.Design): any[];
  function ruleWinners(design: FontKku.Design, input: { jamo: string; role?: string; layout?: string; hasFinal?: boolean; [detail: string]: any }): Winners;
  function requestsFor(node: any, entries: any[] | null, design: FontKku.Design | null): any[];
  function mismatches(node: any, entries: any[] | null, design: FontKku.Design | null): Array<{ path: any; jamo: string; role: string | null; traced: any; explained: any }>;
  function wholeJamo(syllable: string, role: string): string;
  function entryKind(entry: any): string;
  function lineageOf(jamo: string): Lineage;
  function inspectPreview(input: any): { revision: any; slots: any; records: any[]; cells: any[] };
  function usageOf(preview: any, target: any): { displayed: any[]; used: any[]; replaced: any[]; related: any[]; unknown: any[]; glyphs: number; distinct: number };
  function originCoverage(runtime: any): { total: number; requests: Map<any, any> };
  function suggestCells(input: any): { candidates: any[]; skipped: any[] };
  function answer(input: any): Record<"kind" | "origin" | "rule" | "follow" | "capability", any> & { requests: any[] };
  function explainPlan(design: FontKku.Design, text: string, options?: any): {
    ok: boolean; errors?: any[]; text?: string; status?: string; syllables: any[]; fallbacks: any[]; headConflicts?: any[]; hiddenDependencies: any[];
    exportEligibility?: Resolution.Eligibility;
  };
}
export = FontStudioProvenanceModel;
export as namespace FontStudioProvenanceModel;
