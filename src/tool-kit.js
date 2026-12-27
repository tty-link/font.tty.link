/* 같은 탭의 전달용 주소와 다른 기기에 보낼 주소는 수명이 다르다.
 * 전자는 탭에서 읽을 영수표만, 후자는 사용자가 고른 결과 자체를 담는다. */
(function (global) {
  "use strict";
  const pages = new Set(["handwriting", "type", "memo", "sign", "text", "title", "mix", "ai-font", "font-file", "device-font", "remix"].map(id => id + ".html"));
  const folder = "font-kku:tools:1:";
  const sessionLimit = 4 * 1024 * 1024;
  const maxBytes = 300000;
  const limit = 8192;
  // 제목은 KkuLetters로 세고, 나머지는 받는 입력 칸의 maxlength와 같은 단위다.
  const textLimits = Object.freeze({ "type.html": 5000, "memo.html": 5000, "sign.html": 200, "title.html": 80 });
  const encoder = new TextEncoder();
  const sizeError = () => new RangeError("내용이 너무 길어요. 잘라 보내지 않고 파일로 저장해 주세요.");
  const badLink = () => new TypeError("링크가 잘렸거나 읽을 수 없는 형식이에요. 전체 주소를 확인해 주세요.");
  const missing = () => new Error("이 탭에서 전달한 내용을 찾지 못했어요. 처음 화면으로 돌아가 다시 보내 주세요.");

  function ticket() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  }

  function write(page, key, data) {
    const record = JSON.stringify({ page, data });
    if (encoder.encode(record).length > sessionLimit) throw sizeError();
    sessionStorage.setItem(folder + key, record);
  }

  function send(page, data) {
    if (!pages.has(page)) throw new TypeError("도구 주소를 확인해 주세요.");
    const key = ticket();
    const url = new URL("./" + page, location.href);
    const font = new URLSearchParams(location.search).get("hangul-font");
    if (font === "none" || font === "device") url.searchParams.set("hangul-font", font);
    url.hash = "from=" + key;
    write(page, key, data);
    try {
      location.assign(url.href);
    } catch (e) {
      sessionStorage.removeItem(folder + key);
      throw e;
    }
  }

  function receive({ consume = false } = {}) {
    if (!location.hash.startsWith("#from=")) return null;
    const key = location.hash.slice(6);
    if (!/^[a-f0-9]{24}$/.test(key)) throw missing();
    const record = JSON.parse(sessionStorage.getItem(folder + key));
    if (!record || record.page !== location.pathname.split("/").pop() || !record.data) throw missing();
    if (consume) sessionStorage.removeItem(folder + key);
    return record.data;
  }

  function update(data) {
    if (!receive()) return false;
    write(location.pathname.split("/").pop(), location.hash.slice(6), data);
    return true;
  }

  // 폴백은 동일한 JSON의 UTF-8이다. 역변환할 때는 스트림을 읽는 중에도 크기를 확인한다.
  async function pipe(bytes, decode) {
    const transform = decode ? new DecompressionStream("gzip") : new CompressionStream("gzip");
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxBytes) {
          await reader.cancel();
          throw sizeError();
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }

  function checkPrefix(key) {
    if (!/^[a-z][1-9]\d?$/.test(key)) throw badLink();
    return "#" + key + "=";
  }

  function base64url(bytes) {
    return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  }

  async function pack(prefix, data) {
    let tag = "u";
    const head = checkPrefix(prefix);
    let bytes = encoder.encode(JSON.stringify(data));
    if (bytes.length > maxBytes) throw sizeError();
    if (bytes.length > 120 && typeof CompressionStream === "function" && typeof DecompressionStream === "function") {
      const compressed = await pipe(bytes, false);
      if (compressed.length < bytes.length) {
        tag = "g";
        bytes = compressed;
      }
    }
    if (bytes.length > limit) throw sizeError();
    const hash = head + tag + base64url(bytes);
    if (hash.length > limit) throw sizeError();
    return hash;
  }

  async function unpack(prefix, hash = location.hash) {
    const head = checkPrefix(prefix);
    if (typeof hash !== "string" || hash.length > limit || !hash.startsWith(head)) throw badLink();
    const tag = hash[head.length];
    const body = hash.slice(head.length + 1);
    if ((tag !== "g" && tag !== "u") || !/^[\w-]+$/.test(body)) throw badLink();
    if (tag === "g" && typeof DecompressionStream !== "function") {
      throw new Error("이 브라우저에서 압축된 글을 열 수 없어요. 다른 브라우저에서 열어 주세요.");
    }
    try {
      let bytes = Uint8Array.from(atob(body.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
      if (base64url(bytes) !== body) throw badLink();
      if (tag === "g") bytes = await pipe(bytes, true);
      const data = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
      if (!data || Array.isArray(data) || typeof data !== "object") throw badLink();
      return data;
    } catch (error) {
      if (error instanceof RangeError) throw error;
      throw badLink();
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      return false;
    }
  }

  function download(blob, filename) {
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    try { anchor.click(); }
    finally {
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }

  global.KkuTools = Object.freeze({ send, receive, update, pack, unpack, copy, download, limit, maxBytes, textLimits });
})(window);
