/* 조합실과 검수실 사이에서 새 탭 한 곳에만 편집 중인 문장을 보낸다.
 * 주소에는 일회용 번호만 두고 본문, 고정한 낱자와 뽑기 기록을 저장하지 않는다. */
(function (global) {
  "use strict";

  const prefix = "font-kku.reading.v1.";
  function copy(value) {
    if (!value || typeof value.text !== "string" || !value.text.trim() || value.text.length > 240 ||
        !Number.isInteger(value.size) || value.size < 12 || value.size > 120 ||
        value.settings?.edition !== 2) { return null; }
    try {
      const reading = global.FontKkuReading.normalize(value.reading);
      if (!global.FontKkuReading.available(reading)) { return null; }
      const settings = global.FontKkuMix.normalize(value.settings);
      return { text: value.text, settings, size: value.size, reading };
    } catch (_) {
      return null;
    }
  }

  function open(id, ms, timeout) {
    const channel = new BroadcastChannel(prefix + id);
    const timer = setTimeout(() => { close(); timeout?.(); }, ms);
    function close() {
      clearTimeout(timer);
      channel.close();
      global.removeEventListener("pagehide", close);
    }
    global.addEventListener("pagehide", close);
    return { channel, close };
  }

  function link(anchor, getValue) {
    if (!anchor || !global.BroadcastChannel) { return; }
    function offer(event) {
      if (event.defaultPrevented || event.button > 1 || anchor.origin !== location.origin) { return; }
      const value = copy(getValue());
      if (!value) { return; }
      const old = anchor.getAttribute("href");
      const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
      try {
        const { channel, close } = open(id, 15000);
        channel.onmessage = event => {
          if (event.data !== "ready") { return; }
          try { channel.postMessage(value); }
          finally { close(); }
        };
        const params = new URLSearchParams(anchor.hash.slice(1));
        params.set("handoff", id);
        anchor.hash = params;
        // 브라우저가 새 탭 주소를 고른 다음 원래 링크를 복원한다.
        const sent = anchor.href;
        setTimeout(() => {
          if (anchor.href === sent) { anchor.setAttribute("href", old); }
        }, 0);
      } catch (_) { /* 통신이 막힌 환경에서는 예문으로 연다. */ }
    }
    anchor.addEventListener("click", offer);
    anchor.addEventListener("auxclick", offer);
  }

  function receive() {
    const params = new URLSearchParams(location.hash.slice(1));
    const id = params.get("handoff");
    if (!id || !/^\d{1,10}(-\d{1,10}){3}$/.test(id) || params.has("test")) {
      return Promise.resolve(null);
    }
    params.delete("handoff");
    try {
      const url = new URL(location.href);
      url.hash = params;
      history.replaceState(history.state, "", url);
    } catch (_) { /* 일부 로컬 파일 환경은 주소 변경을 허용하지 않는다. */ }
    return new Promise(resolve => {
      try {
        const { channel, close } = open(id, 1400, () => resolve(null));
        channel.onmessage = event => {
          if (event.data === "ready") { return; }
          close();
          resolve(copy(event.data));
        };
        channel.postMessage("ready");
      } catch (_) { resolve(null); }
    });
  }

  global.FontKkuReadingHandoff = Object.freeze({ link, receive });
})(globalThis);
