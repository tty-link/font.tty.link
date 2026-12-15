/* #t1에 저장되는 것은 둘 중 하나다. 완성한 평문 혹은 편집할 원문과 설정. */
(function (global) {
  "use strict";
  const invalid = () => new Error("이 주소에서 글을 읽을 수 없어요. 링크 전체를 다시 받거나 파일로 요청해 주세요.");

  function payload(data) {
    if (!data || typeof data.text !== "string" || !data.text) throw invalid();
    if (data.mode === "plain") return {mode: "plain", text: data.text};
    if (data.mode !== "doc" || !["md", "html"].includes(data.type) || data.text.length > TextReader.maxChars ||
      ![0, 1, 2].includes(data.big) || ![32, 48, 68].includes(data.width) ||
      ![1, 2].includes(data.style) || typeof data.links !== "boolean") throw invalid();
    const {mode, type, big, style, width, links, text} = data;
    return {mode, type, big, style, width, links, text};
  }

  async function read(hash) {
    try { return payload(await KkuTools.unpack("t1", hash)); }
    catch (_) { throw invalid(); }
  }

  async function make(data, current = location.href) {
    const link = new URL(current);
    link.search = "";
    link.hash = await KkuTools.pack("t1", payload(data));
    if (link.href.length > KkuTools.limit) throw new RangeError("본문이 주소에 다 들어가지 않아요. 파일로 보내 주세요.");
    return link.href;
  }

  global.TextTransfer = Object.freeze({read, make});
})(window);
