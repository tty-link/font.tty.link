/// <reference path="./dom-names.d.ts" />
/* 편집 기록, 묶음 편집, 임시 등록. 구현은 font-studio-transactions.js. */
import type FontKku = require("../font-kku.js");

declare namespace FontStudioTransactions {
  interface State { design?: any; participants?: Record<string, any>; [detail: string]: any; }
  interface StoreEntry { id: string; label: string; at: number; }
  interface Store {
    record(entry: { label?: string; at?: number; before: State; after: State }): StoreEntry;
    /** 되돌린 뒤의 상태. 되돌릴 것이 없으면 null */
    undo(): State | null; redo(): State | null; jump(id: string | null): State | null; seek(index: number): number;
    entry(id: string): (StoreEntry & { before: State; after: State }) | null; entries(): StoreEntry[]; current(): StoreEntry | null; next(): StoreEntry | null;
    index(): number; size(): number; canUndo(): boolean; canRedo(): boolean; truncate(): number; dropOldest(): StoreEntry | null; clear(): void;
  }
  interface TimelineEntry {
    id: string; kind: string; lanes: string[]; cause: any; label: string; actor: any; time: any; bytes: number; undoable: boolean; state: any; [detail: string]: any;
  }
  interface Lane { undo(entry: any): boolean; redo(entry: any): boolean; truncate?(): void; dropOldest?(entry: any): void; merge?(previous: any, next: any): any; }
  interface Step { ok: boolean; code?: string | null; entry?: TimelineEntry | null; steps?: number; }
  interface Timeline {
    lane(name: string, spec: Lane): () => boolean; lanes(): string[]; record(lane: string, info?: any): TimelineEntry | null; receive(info: any): TimelineEntry;
    begin(label: string, info?: any): boolean; end(): TimelineEntry | null; batch<T>(label: string, run: () => T, info?: any): T; batching(): boolean; applying(): boolean;
    undo(): Step; redo(): Step; undoLane(name: string): Step; redoLane(name: string): Step; jump(id: string | null): Step;
    forget(name: string): boolean; dropOldestOf(name: string): boolean; entries(): TimelineEntry[]; index(): number; size(): number; bytes(): number; budget(): number;
    setBudget(bytes: number): number; limit(): number; canUndo(): boolean; canRedo(): boolean; canUndoLane(name: string): boolean; canRedoLane(name: string): boolean;
    /** 다음에 되돌리거나 다시 할 기록의 이름 */
    peek(): { undo: string | null; redo: string | null }; entry(id: string): TimelineEntry | null;
    serialize(): { format: string; version: number; entries: any[] }; restore(saved: any): number; clear(): void; on(listener: (...args: any[]) => void): () => void;
  }
  interface Problem { code: string | null; path: string; message: string; }
  interface Validation { ok: boolean; errors: Problem[]; warnings: Problem[]; }
  interface Transaction {
    label: string; isOpen(): boolean; pending(): State; changed(): boolean;
    update(mutate: any, participants?: Record<string, any>): any; commit(): Promise<any>; cancel(): any;
  }
  interface Lease { name: string; update(next: FontKku.Design): any; release(): boolean; }

  const DEFAULT_LIMIT: number;
  const LEASE_PREFIX: string;
  const TIMELINE_BUDGET: number;
  const TIMELINE_LIMIT: number;

  function clone<T>(value: T): T;
  function stableJson(value: unknown): string;
  function fnv1a(text: string): string;
  function createStore(options?: { limit?: number; onDrop?(entry: StoreEntry): void }): Store;
  function createTimeline(options?: { budget?: number; limit?: number; now?(): any }): Timeline;
  function normalizeValidation(result: any): Validation;
  function reportsWarnings(result: any): boolean;
  function mergeParticipants(base: Record<string, any> | null | undefined, overrides?: Record<string, any> | null): Record<string, any>;
  function changedParticipants(a: Record<string, any> | null | undefined, b: Record<string, any> | null | undefined): string[];
  function createTransaction(options?: {
    label?: string; base?: State; preview?(pending: State, names: string[]): any; commit?(label: string, pending: State): any; cancel?(base: State, info: { noop: boolean }): any;
  }): Transaction;
  function createLeasePool(runtime: any, options?: { prefix?: string; pooled?: boolean }): { pooled: boolean; lease(design: FontKku.Design): Lease; live(): string[] };
}
export = FontStudioTransactions;
export as namespace FontStudioTransactions;
