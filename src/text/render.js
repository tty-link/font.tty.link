/* 서식·웹폰트 없이 남는 제목, 본문, 들여쓰기, 각주. 반환값은 항상 평문이다. */
(function (global) {
  "use strict";
  const {glyphs, cells, width, pad, banner} = TextLetters;
  const address = /^(?:https?:\/\/|mailto:|tel:|\/|\.{1,2}\/)/i;
  const tooBig = () => new Error("펼친 글이 너무 커요. 문서를 여러 부분으로 나눠 보세요.");

  function indent(text, first, rest) {
    return text.split("\n").map((line, i) => (i ? rest : first) + line).join("\n");
  }

  function wrap(text, cols) {
    const lines = [];
    for (const raw of text.split("\n")) {
      let row = "";
      let used = 0;
      for (const word of raw.trim().split(/\s+/u)) {
        const size = width(word);
        if (used && size + 1 + used > cols) {
          lines.push(row);
          row = "";
          used = 0;
        }
        if (size > cols && address.test(word)) {
          row = word;
          used = size;
          continue;
        }
        if (row) {
          row += " ";
          used++;
        }
        if (size <= cols) {
          row += word;
          used += size;
        } else {
          for (const ch of glyphs(word)) {
            const n = cells(ch);
            if (used + n > cols) {
              lines.push(row);
              row = "";
              used = 0;
            }
            row += ch;
            used += n;
          }
        }
      }
      lines.push(row);
    }
    return lines.join("\n");
  }

  function render(tree, options) {
    const refs = new Map();
    const shapes = new Map();  // 한 문서를 변환하는 동안만 같은 두 줄 활자를 재사용한다.
    function flat(token, plain = false) {
      if (typeof token === "string") return token;
      if (Array.isArray(token)) return token.map(item => flat(item, plain)).join("");
      const text = flat(token.content, plain);
      if (token.op === "link") {
        const href = token.href.trim();
        if (!options.links || !address.test(href) || /[\u0000-\u001f]/.test(href)) return text;
        if (text === href) return text;
        if (!refs.has(href)) refs.set(href, refs.size + 1);
        return (text || "링크") + " [" + refs.get(href) + "]";
      }
      if (plain) return text;
      switch (token.op) {
        case "bold": return "【" + text + "】";
        case "em": return "「" + text + "」";
        case "del": return "〔삭제 · " + text + "〕";
        case "code": return "‘" + text + "’";
        default: return text;
      }
    }

    function table(block, cols) {
      const rows = block.rows.map(row => row.map(cell => flat(cell).trim().replace(/\s+/g, " ")));
      if (!rows.length) return "";
      const count = rows.reduce((length, row) => Math.max(row.length, length), 0);
      if (count > 180) throw new Error("표의 열이 너무 많아요. 열을 나누어 변환해 주세요.");
      if (block.head > 1) {
        // 날짜와 같이 세로로 합쳐진 열은 한 번만, 둘로 나뉜 열은 두 제목을 함께 쓴다.
        const header = rows.splice(0, block.head);
        rows.unshift(Array.from({length:count}, (_, i) =>
          Array.from(new Set(header.map(row => row[i]).filter(Boolean))).join(" / ")));
      }
      const lengths = Array(count).fill(1);
      for (const row of rows) row.forEach((cell, i) => lengths[i] = Math.max(lengths[i], width(cell)));
      if (lengths.reduce((a, b) => a + b, 0) + 3 * (count - 1) <= cols) {
        const lines = rows.map(row => lengths.map((len, i) => pad(row[i] || "", len)).join(" │ ").trimEnd());
        if (block.head) lines.splice(1, 0, lengths.map(len => "─".repeat(len)).join("─┼─"));
        return lines.join("\n");
      }
      const keys = block.head ? rows.shift() : [];
      if (!rows.length) return wrap(keys.join(" · "), cols);
      // 열 이름이 행마다 반복될 때 과도하게 커지는 표를 앞에서 멈춘다.
      let remaining = 500000;
      return rows.map(row => row.map((v, i) => {
        const field = (keys[i] || ("열 " + (i + 1))) + " · " + v;
        if ((remaining -= field.length) < 0) throw tooBig();
        return wrap(field, cols);
      }).join("\n")).join("\n\n");
    }

    function heading(block, cols) {
      const title = flat(block.content, true).trim().replace(/\s+/g, " ");
      if (!title) return "";
      if (block.level <= options.big && glyphs(title).length <= cols && /[가-힣ㄱ-ㅣa-z0-9]/i.test(title.normalize("NFC"))) {
        const lines = banner(title, cols, options.style, shapes);
        if (lines.length <= 2) return lines.join("\n\n");
      }
      const prefix = block.level === 1 ? "" : block.level === 2 ? "■ " : "› ";
      const base = indent(wrap(title, cols - width(prefix)), prefix, " ".repeat(width(prefix)));
      return block.level > 1 ? base : base + "\n" + "━".repeat(Math.min(cols, width(title)));
    }

    function compose(blocks, cols, level = 0, tight = false) {
      cols = Math.max(10, cols);
      const result = blocks.map(block => {
        switch (block.kind) {
          case "p": return wrap(flat(block.content).trim(), cols);
          case "rule": return "─".repeat(Math.min(cols, 28));
          case "heading": return heading(block, cols);
          case "list": return block.content.map(item => {
            let prefix = item.number != null ? item.number + ". " : level ? "◦ " : "• ";
            let body = compose(item.blocks, cols - width(prefix), level + 1, true);
            if (/^[☑☐]/.test(body)) {
              prefix = (item.number == null ? "" : prefix) + body[0] + " ";
              body = body.slice(1).trimStart();
            }
            return indent(body, prefix, " ".repeat(width(prefix)));
          }).join("\n");
          case "quote": return indent(compose(block.content, cols - 2, level), "│ ", "│ ");
          case "pre": return indent(block.text, "    ", "    ");
          case "table": return table(block, cols);
          default: return "";
        }
      }).filter(Boolean).join(tight ? "\n" : "\n\n");
      if (result.length > 500000) throw tooBig();
      return result;
    }
    const result = compose(tree, options.width);
    if (!refs.size) return result;
    const addresses = Array.from(refs, ([url, index]) => "[" + index + "] " + url);
    return result + "\n\n관련 링크\n" + addresses.join("\n");
  }

  function convert(text, options) {
    return render(TextReader.read(text, options.type), options);
  }
  global.TextTool = Object.freeze({render, convert});
})(window);
