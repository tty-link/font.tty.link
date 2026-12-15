import type { API } from "./font-kku-device.js";
export type { API, Role, LayoutCase, Status, Range, Ref, Layout, Source, Coverage, Adjustment,
  Rule, Entry, Table, Preview, Part, Glyph, Report } from "./font-kku-device.js";

declare const device: API;
export default device;
export declare const reference: API["reference"];
export declare const validate: API["validate"];
export declare const register: API["register"];
export declare const unregister: API["unregister"];
export declare const list: API["list"];
export declare const table: API["table"];
export declare const attach: API["attach"];
export declare const preview: API["preview"];
export declare const detach: API["detach"];
export declare const refresh: API["refresh"];
export declare const inspect: API["inspect"];
export declare const subscribe: API["subscribe"];
