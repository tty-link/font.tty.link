/* 전체에서 찾기, 한글 둘러보기, 받침을 붙이기 전에 보는 두 결과. */
(function (G, Kit) {
  "use strict";
  const { at, get, isLetter, label, group, initials, vowels, finals } = G;
  const rowOrder = [...G.basic.slice(0, 14), ..."ㄲㄸㅃㅆㅉ"];
  const pageSize = 40;
  const padNumber = n => n.toLocaleString("ko-KR");

  function optionList(select, values) {
    select.replaceChildren(...values.map(value => new Option(value, value)));
  }
  function element(tag, text = "") {
    const item = document.createElement(tag);
    item.textContent = text;
    return item;
  }

  window.HandwritingBrowser = function ({ el, current, choose, render, apply, change, visiblePen }) {
    const find = el("find");
    const atlas = el("atlas");
    const origin = key => current().origin(key);
    let last = "가";
    let vowel = "ㅏ";
    let drawnPage = 0;

    function go(key, mode = group(key)) {
      if (find.open) find.close();
      if (atlas.open) atlas.close();
      choose(key, mode, true);
    }

    function jump(key, mode, text) {
      const button = element("button", text || label(key, mode));
      button.dataset.key = key;
      button.title = label(key, mode) + " · " + (origin(key) || "아직 그리지 않음");
      button.setAttribute("aria-label", !text || text === key.at(-1) ? button.title : text);
      if (origin(key)) button.dataset.origin = origin(key);
      button.addEventListener("click", () => go(key, mode));
      return button;
    }

    function showFind(mode) {
      const list = el("find-list");
      list.replaceChildren();
      for (const button of find.querySelectorAll("[data-find]")) {
        button.setAttribute("aria-pressed", button.dataset.find === mode);
      }
      const section = (title, keys, type = mode) => {
        const grid = element("div");
        grid.className = "hw-index-grid";
        for (const key of keys) grid.append(jump(key, type, key.at(-1)));
        list.append(element("h3", title), grid);
      };
      if (mode === "common") {
        section("기본 자모 24개", G.basic);
        section("쌍자음과 모음 16개", G.common.filter(key => !G.basic.includes(key)));
        section("짧은 획", ["ㆍ"], "simple");
        section("겹받침은 종성에서 그려요", finals.filter(key => key && !initials.includes(key)).map(key => "종" + key), "role");
      } else if (mode === "role") {
        section("초성 19개 · 첫소리", initials.map(key => "초" + key));
        section("중성 21개 · 공통 모음과 함께 써요", vowels);
        section("종성 27개 · 받침", finals.slice(1).map(key => "종" + key));
      } else if (mode === "letter") {
        const row = element("div");
        row.className = "hw-row";
        const input = element("select");
        input.setAttribute("aria-label", "모음별 글자");
        optionList(input, vowels);
        input.value = vowel;
        input.addEventListener("change", () => {
          vowel = input.value;
          showFind("letter");
          list.querySelector("select").focus();
        });
        const browse = element("button", "한글 11,172자에서 찾기 →");
        browse.className = "hw-primary";
        browse.addEventListener("click", () => {
          find.close();
          openAtlas(at(0, vowels.indexOf(vowel)));
        });
        row.append(input, browse);
        list.append(row);
        section("모음으로 고르기", rowOrder.map(first => at(initials.indexOf(first), vowels.indexOf(vowel))));
        const model = G.forPen(current().pen);
        for (const range of ["open", "closed"]) {
          const popular = model.rank(mode, { strategy: "frequent", text: "", range }).slice(0, 10);
          if (popular.length) section("자주 쓰는 " + (range === "open" ? "받침 없는 " : "받침 있는 ") + "글자", popular.map(row => row.key));
        }
      } else {
        const keys = Object.keys(current().pen.cells);
        const pages = Math.ceil(keys.length / pageSize);
        drawnPage = Math.max(0, Math.min(drawnPage, pages - 1));
        const options = element("div");
        options.className = "hw-row";
        const back = element("button", "← 이전");
        const next = element("button", "다음 →");
        back.disabled = drawnPage === 0;
        next.disabled = drawnPage >= pages - 1;
        back.addEventListener("click", () => { drawnPage--; showFind(mode); });
        next.addEventListener("click", () => { drawnPage++; showFind(mode); });
        options.append(back, element("strong", (drawnPage + 1) + " / " + pages), next);
        const grid = element("div");
        grid.className = "hw-drawn-grid";
        for (const key of keys.slice(drawnPage * pageSize, (drawnPage + 1) * pageSize)) {
          grid.append(jump(key, group(key), label(key) + " · " + origin(key)));
        }
        list.append(grid);
        if (pages > 1) list.append(options);
      }
      if (!find.open) find.showModal();
      find.scrollTop = 0;
    }

    function detail(char) {
      last = char;
      const project = current();
      const parts = G.forPen(project.pen).parts(char);
      const describe = key => {
        if (origin(key) === "견본") return "견본 " + label(key);
        if (origin(key) === "가져옴") return "가져온 " + label(key);
        return "직접 그린 " + label(key);
      };
      el("origin-char").textContent = "‘" + char + "’의 모양";
      el("whole").textContent = origin(char) ? "이 글자 다시 그리기" : "통째로 그리기";
      const links = el("origin-actions");
      links.replaceChildren();
      const seen = new Set([char]);
      function add(key) {
        if (seen.has(key)) return;
        seen.add(key);
        links.append(jump(key, group(key), label(key, "role") + " 고치기"));
      }
      el("origin-detail").textContent = parts.map(({ key, sources }) => {
        add(key);
        if (origin(key)) return describe(key);
        sources.forEach(add);
        if (sources.length === 1 && sources[0] === key.at(-1)) {
          return label(key, "role") + " (공통 " + sources[0] + " · " + origin(sources[0]) + ")";
        }
        return "조립한 " + label(key, "role") + " (" + sources.map(k => label(k)).join(" · ") + ")";
      }).join(" + ");
      links.hidden = !links.childElementCount;
      for (const button of el("atlas-grid").children) {
        button.setAttribute("aria-pressed", button.dataset.char === char);
      }
    }

    function openAtlas(char = last) {
      const pen = current().pen;
      const { a, v } = get(char);
      el("initial").value = initials[a];
      el("vowel").value = vowels[v];
      el("char").value = char;
      el("atlas-note").textContent = "‘" + at(a, v) + "’ 묶음 · " + (a * 21 + v + 1) + " / 399 　한 글자를 눌러 재료를 살펴보세요.";
      const grid = el("atlas-grid");
      grid.replaceChildren();
      if (!atlas.open) atlas.showModal();
      const page = finals.map((_, i) => at(a, v, i));
      Kit.register(visiblePen(pen, page), "pen-atlas");
      for (let i = 0; i < 28; i++) {
        const item = at(a, v, i);
        const button = element("button");
        button.dataset.char = item;
        button.setAttribute("aria-label", item + " 살펴보기");
        const glyph = element("font-kku");
        glyph.setAttribute("size", "1em");
        button.append(glyph, element("span", item));
        grid.append(button);
        apply(glyph, "pen-atlas", item);
        button.addEventListener("click", () => {
          el("char").value = item;
          detail(item);
        });
      }
      detail(char);
    }

    function offset(delta) {
      const { a, v } = get(last);
      const n = (a * 21 + v + delta + 399) % 399;
      openAtlas(at(Math.floor(n / 21), n % 21));
    }
    for (const button of find.querySelectorAll("[data-find]")) {
      button.addEventListener("click", () => showFind(button.dataset.find));
    }
    el("atlas-open").addEventListener("click", () => openAtlas());
    el("whole").addEventListener("click", () => go(last));
    el("search").addEventListener("submit", event => {
      event.preventDefault();
      const key = el("char").value.trim().normalize("NFC");
      if (isLetter(key)) openAtlas(key);
      else el("atlas-note").textContent = "‘가’부터 ‘힣’까지 한글 한 자를 넣어 주세요.";
    });
    el("prev-group").addEventListener("click", () => offset(-1));
    el("next-group").addEventListener("click", () => offset(1));
    optionList(el("initial"), initials);
    optionList(el("vowel"), vowels);
    for (const input of [el("initial"), el("vowel")]) {
      input.addEventListener("change", () => {
        openAtlas(at(initials.indexOf(el("initial").value), vowels.indexOf(el("vowel").value)));
      });
    }

    function showReuse(key) {
      const { pen } = current();
      const { a, v } = get(key);
      const line = [0, 1, 4, 18].map(z => at(a, v, z)).join("");
      const reuse = pen.reuse.filter(item => item !== key);
      const keep = Array.from({ length: 27 }, (_, i) => at(a, v, i + 1)).filter(char => pen.cells[char]);
      el("reuse").showModal();
      render(el("reuse-one"), { ...pen, reuse }, line);
      render(el("reuse-all"), { ...pen, reuse: [...reuse, key] }, line);
      el("reuse-detail").textContent = "‘" + key + "’의 획과 간격을 " + padNumber(27 - keep.length) +
        "자에 더 쓰고 받침을 아래에 붙여요." + (keep.length ? " 통째로 그린 " + keep.join("·") + "의 모양은 그대로예요." : "");
      for (const use of [true, false]) {
        el(use ? "reuse-on" : "reuse-off").onclick = () => {
          el("reuse").close();
          if (use !== pen.reuse.includes(key)) change(key, pen.cells[key], origin(key), use);
        };
      }
    }

    return { showFind, openAtlas, showReuse };
  };
})(window.HandwritingGuide, window.PenKit);
