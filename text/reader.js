/* Markdown과 HTML의 공통 문서 구조. 이 모듈에서 읽은 노드는 화면에 붙이지 않는다. */
(function (global) {
  "use strict";

  const maxChars = 60000;
  const isBlock = /^(?:h[1-6]|p|div|section|main|article|nav|address|aside|footer|header|details|summary|blockquote|ul|ol|li|pre|hr|table|figure|figcaption|dt|dd|dl|hgroup|form|fieldset)$/;
  // 문단이나 목록을 품은 요소. 구조를 읽기 전에 한 번만 표시한다.
  const broken = new WeakSet();
  const ignored = "script,style,template,noscript,iframe,svg,canvas,button,object,video,audio,link,meta,base,title,head,[hidden],[aria-hidden='true' i]";

  function detect(text) {
    return /^\s*<(?:!doctype\s+html|html|body|h[1-6]|article|main|section|div|p|ul|ol|table|blockquote|pre)(?:\s|>)/i.test(text)
      ? "html" : "md";
  }

  // 처음 나오는 글자. 빈 내용이면 빈 글이다.
  function start(token) {
    if (typeof token === "string") return token.trim();
    for (const part of Array.isArray(token) ? token : token.content) {
      const text = start(part);
      if (text) return text;
    }
    return "";
  }

  // 인라인으로 읽는 곳에서도 문단과 목록의 경계는 <br>처럼 줄을 바꾼다. 표의 칸이나 링크가 여러 문단을 품을 때 쓴다.
  function line() {
    const parts = [];
    let edge = false;
    return {parts, add(node, value) {
      const block = broken.has(node);
      edge ||= block;
      if (edge && !start(value)) return;
      if (edge && parts.some(start)) parts.push("\n");
      parts.push(value);
      edge = block;
    }};
  }

  function inline(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/[\t\r\n ]+/g, " ");
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const children = () => {
      const out = line();
      for (const child of node.childNodes) out.add(child, inline(child));
      return out.parts;
    };
    switch (node.localName) {
      case "br": return "\n";
      case "b": case "strong": case "mark": return {op: "bold", content: children()};
      case "i": case "em": return {op: "em", content: children()};
      case "del": case "s": return {op: "del", content: children()};
      case "a": return {op: "link", content: children(), href: node.getAttribute("href") || ""};
      case "img": {
        const alt = node.getAttribute("alt")?.trim();
        return alt ? "〔그림 · " + alt + "〕" : "";
      }
      case "code": return {op: "code", content: [node.textContent]};
      case "input":
        return node.type === "checkbox" ? (node.hasAttribute("checked") ? "☑ " : "☐ ") : "";
      case "ul": case "ol": {
        const items = list(node, 0, item => [inline(item)]).content.filter(item => start(item.blocks));
        return items.map((item, i) => {
          const mark = items.length < 2 || /^[☑☐]/.test(start(item.blocks)) ? "" : item.number == null ? "• " : item.number + ". ";
          return [i ? "\n" : "", mark, item.blocks];
        });
      }
      default: return children();
    }
  }

  function list(node, depth, read = item => blocks(item, depth + 1)) {
    const ordered = node.localName === "ol";
    const items = Array.from(node.children).filter(n => n.localName === "li");
    const reverse = node.hasAttribute("reversed");
    let index = node.hasAttribute("start") ? node.start : reverse ? items.length : 1;
    const content = items.map(item => {
      if (item.hasAttribute("value")) index = item.value;
      const number = ordered ? index : null;
      index += reverse ? -1 : 1;
      return {number, blocks: read(item)};
    });
    return {kind: "list", content};
  }

  // 병합한 칸이 있으면 실제 열 위치를 복원한다. 세로로 이어진 칸은 같은 행 묶음 안에서만 유효하다.
  function table(node) {
    const rows = [];
    let group, occupied = [];
    let budget = 500000;
    const source = Array.from(node.rows);
    const first = Array.from(source[0]?.cells || []);
    const headers = node.tHead?.rows.length ||
      (first.length && first.every(cell => cell.localName === "th" && cell.scope !== "row") ? 1 : 0);
    for (const row of source) {
      if (group !== row.parentNode) {
        group = row.parentNode;
        occupied = [];
      }
      let col = 0;
      for (const cell of row.cells) {
        while (occupied[col]?.until > rows.length) col++;
        const end = col + cell.colSpan;
        if (end > 180) throw new Error("표의 열이 너무 많아요. 열을 나누어 변환해 주세요.");
        const mark = {
          until: cell.rowSpan ? rows.length + cell.rowSpan : Infinity,
          content: inline(cell),
          size: 4 + cell.innerHTML.length
        };
        while (col < end) {
          if (occupied[col]?.until > rows.length) throw new Error("표의 병합 범위가 겹쳐요. 칸을 나눈 뒤 변환해 주세요.");
          occupied[col++] = mark;
        }
      }
      rows.push(occupied.map(mark => {
        const present = mark.until > rows.length;
        budget -= present ? mark.size : 4;
        if (budget < 0) throw new Error("펼친 표가 너무 커요. 행이나 열을 나누어 변환해 주세요.");
        return present ? mark.content : "";
      }));
    }
    return {kind:"table", head:headers, rows};
  }

  function blocks(parent, depth = 0) {
    if (depth > 55) throw new Error("문서의 중첩이 너무 깊어요. 한 부분씩 변환해 주세요.");
    const out = [];
    let paragraph = line();
    function flush() {
      if (paragraph.parts.some(value => typeof value !== "string" || value.trim())) {
        out.push({kind: "p", content: paragraph.parts});
      }
      paragraph = line();
    }
    for (const node of parent.childNodes) {
      const tag = node.localName || "";
      if (!isBlock.test(tag)) {
        paragraph.add(node, inline(node));
        continue;
      }
      flush();
      if (/^h[1-6]$/.test(tag)) out.push({kind: "heading", level: Number(tag[1]), content: inline(node)});
      else if (tag === "blockquote") out.push({kind: "quote", content: blocks(node, depth + 1)});
      else if (tag === "pre") out.push({kind: "pre", text: node.textContent.replace(/\n$/, "")});
      else if (tag === "hr") out.push({kind: "rule"});
      else if (tag === "ol" || tag === "ul") out.push(list(node, depth));
      else if (tag === "table" && node.rows) {
        if (node.caption) out.push({kind: "p", content: inline(node.caption)});
        out.push(table(node));
      } else {
        for (const block of blocks(node, depth + 1)) out.push(block);
      }
    }
    flush();
    return out;
  }

  function read(source, format) {
    if (typeof source !== "string" || source.length > maxChars) throw new Error("원문은 한 번에 6만 자까지 변환할 수 있어요.");
    if (!["md", "html"].includes(format)) throw new Error("마크다운이나 HTML을 선택해 주세요.");
    const doc = document.implementation.createHTMLDocument("");
    const template = doc.createElement("template");
    const html = format === "md" ? marked.parse(source, {async: false, gfm: true, breaks: false}) : source;
    if (html.length > 2000000) throw new Error("문서가 너무 복잡해요. 한 부분씩 나눠서 변환해 주세요.");
    template.innerHTML = html;
    const tree = template.content;
    tree.querySelectorAll(ignored).forEach(node => node.remove());
    for (const node of tree.querySelectorAll("[style]")) {
      if (node.style?.display === "none" || node.style?.visibility === "hidden") node.remove();
    }
    for (let node of tree.querySelectorAll("*")) {
      if (isBlock.test(node.localName)) for (; node && !broken.has(node); node = node.parentNode) broken.add(node);
    }
    return blocks(tree);
  }

  global.TextReader = Object.freeze({maxChars, read, detect});
})(window);
