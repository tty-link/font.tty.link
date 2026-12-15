/* 브라우저의 classic script와 같은 등록부를 공유한다. */
import "./font-kku.js";
import "./font-kku-device.js";

const device = globalThis.FontKkuDevice;
export default device;
export const { reference, validate, register, unregister, list, table, attach, preview, detach, refresh, inspect, subscribe } = device;
