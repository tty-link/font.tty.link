/// <reference path="./dom-names.d.ts" />
/* 글꼴 팔레트. 구현은 font-studio-palette-model.js. */
import type FontKku = require("../font-kku.js");
import type Rules = require("./font-studio-design-rules.js");

declare namespace FontStudioPaletteModel {
  type Role = "initial" | "medial" | "final" | "standalone";
  type Readiness = "web-loaded" | "web-loading" | "web-failed" | "local-unverified";
  interface Spec { family: string; weight?: string | number | null; style?: string | null; stretch?: string | null; }
  interface Instance {
    id: string; family: string; weight: any; style: string | null; stretch: string | null; isDefault: boolean; roles: string[]; palette: boolean; label?: string;
  }
  interface Sample { jamo: string; role: string; text: string; target: string; }
  interface CellState { chosen: boolean; origin: string; ruleId: string | null; locked: boolean; }

  const ID_PREFIX: string;
  const ID_PATTERN: RegExp;
  const PANEL_ID: RegExp;
  const ROLES: Role[];
  const MATRIX_ROLES: Role[];
  const ROLE_TEXT: Record<Role, string>;
  const READINESS: Readiness[];
  const READINESS_TEXT: Record<Readiness, string>;
  const IDENTITY_TEXT: Record<string, string>;
  const MEASUREMENT_TEXT: Record<string, string>;

  function instances(design: FontKku.Design): Instance[];
  function instanceLabel(instance: Partial<Instance>): string;
  function nextId(design: FontKku.Design): string;
  function normalizeSpec(spec: Spec): { kind: "font"; family: string; weight?: any; style?: string; stretch?: string };
  function addInstance(design: FontKku.Design, spec: Spec): { design: FontKku.Design; id: string; added: boolean };
  /** 뺄 수 없으면 `ok: false`와 까닭을 준다. */
  function removeInstance(design: FontKku.Design, id: string): ReturnType<typeof Rules.removeSource>;
  function leaseDesign(design: FontKku.Design, id: string): FontKku.Design;
  function readiness(family: any, faces?: any): Readiness;
  function aggregate(nodes: any[]): Record<string, any>;
  function summarize(stats: any): { requests: number; identity: string; measurement: string; suspected: number; unmeasured: number };
  function cellFlags(nodes: any[], role: string): { requests: number; suspected: boolean; unmeasured: boolean; warn: string };
  function matrixSamples(role: string): Sample[];
  function cellState(design: FontKku.Design, jamo: string, role: string, sourceId: string): CellState;
  function matrix(design: FontKku.Design, role: string, sourceIds?: string[]): Array<Sample & { cells: Array<CellState & { source: string }> }>;
  function mixCount(design: FontKku.Design): number;
}
export = FontStudioPaletteModel;
export as namespace FontStudioPaletteModel;
