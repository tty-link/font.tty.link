/* 손글씨 도구의 실제 견본을 한 칸씩 열어 같은 문장을 다시 조립한다.
 * 시연의 시간과 체험에서 고른 칸 수는 서로 건드리지 않는다. */
(function () {
  "use strict";
  const example = "고마운 사람";
  const options = { frame:"box", stroke:10, cap:"round", join:"round" };
  // 첫소리 ㅁ인 글자와, 그 외의 첫소리에 ㅁ·ㄻ 받침이 오는 글자를 한 번씩 센다.
  const mieum = (21 * 28 + 18 * 21 * 2).toLocaleString("ko-KR");

  function font(n) {
    const id = "notebook-" + n;
    WorldStage.register(id, HandwritingPad.sampleCells(n), options, "0.1em");
    return id;
  }

  function shape(key) {
    const cell = HandwritingPad.sample[key];
    return HandwritingPad.drawing(cell, options.stroke, true);
  }

  WorldStage.define("notebook", ctx => {
    const keys = HandwritingPad.simple;
    const last = keys.length;
    const count = ctx.state.count;
    let n = Number.isInteger(count) && count >= 2 && count <= last ? count : 2;
    const strip = document.createElement("div");
    strip.className = "nb-picker";
    strip.innerHTML = `
      <div role="group" aria-label="견본에서 그린 칸 수 선택"></div>
      <a href="./handwriting.html">내 손으로 두 칸 그리기 ↗</a>`;
    const row = strip.firstElementChild;
    const draw = strip.querySelector("a");
    ctx.frame.after(strip);
    const buttons = keys.slice(1).map((key, index) => {
      const step = index + 2;
      const button = document.createElement("button");
      button.type = "button";
      const form = HandwritingPrinciples.lookup(key);
      const label = step === 2 ? "두 칸으로 시작, 가로선과 동그라미" : step + "칸, " + form.name + " " + key + "까지";
      button.setAttribute("aria-label", label);
      button.title = step === 2 ? "땅을 본뜬 ㅡ와 목구멍을 본뜬 ㅇ" : form.origin;
      if (step === 2) button.append(shape(keys[0]));
      button.append(shape(key));
      row.append(button);
      ctx.listen(button, "click", () => select(step));
      return button;
    });
    ctx.listen(draw, "click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !window.KkuTools) return;
      // 문장만 새 작업에 전달한다. 쓰던 초안이나 그림 견본은 가져오지 않는다.
      try {
        KkuTools.send("handwriting.html", { text:ctx.original });
        event.preventDefault();
      } catch (_) {
        // 탭 저장소가 막힌 환경에서도 일반 링크로 그리기 도구를 연다.
      }
    });
    ctx.control("두 칸으로 돌아가기", () => select(2));
    ctx.control("여덟 칸 한꺼번에 보기", () => select(last));
    function select(step) {
      n = step;
      ctx.state.count = step;
      render();
    }
    function render() {
      const letters = ctx.show(ctx.text, { set:font(n), label:"손글씨 공책 " + n + "칸" });
      buttons.forEach((button, i) => {
        button.toggleAttribute("data-filled", i + 2 <= n);
        button.setAttribute("aria-pressed", String(i + 2 === n));
      });
      ctx.setAction(n === last ? "두 칸과 비교" : (keys[n] === "ㆍ" ? "짧은 획" : keys[n]) + " 더하기");
      ctx.frame.dataset.count = n;
      if (n === 2) {
        ctx.explain("평평한 땅을 본뜬 ㅡ, 목구멍을 본뜬 ㅇ. 폰꾸는 이 두 모양부터 한글을 조립해요.");
        return;
      }
      const key = keys[n - 1];
      const found = letters.querySelector('[data-cell="' + key + '"]');
      const form = HandwritingPrinciples.lookup(key);
      const note = n + "칸 · " + form.origin + (key === "ㅁ" ? "은 한글 " + mieum + "자에 쓰여요. " : ". ");
      ctx.explain(note + (found ?
        "이 문장에서 " + key + " 모양을 주황색으로 표시했어요." :
        "이 문장에는 " + key + " 모양이 쓰이지 않아요."));
    }
    return { render, action:() => select(n === last ? 2 : n + 1) };
  });

  // 획을 긋는 구간 뒤에는 바뀐 자리를 살펴볼 시간을 남긴다.
  const times = [
    [0, 1.1], [2.6, 3.8], [7.3, 8.3], [10, 11], [13.6, 14.6],
    [16.5, 17.6], [18.9, 19.9], [22, 23.2]
  ];

  function write(svg, index, motion) {
    const [start, end] = times[index];
    const strokes = [...svg.querySelectorAll("path")];
    const lengths = strokes.map(path => path.getTotalLength());
    const total = lengths.reduce((a, b) => a + b);
    const pen = document.createElement("span");
    pen.className = "nb-pen";
    pen.innerHTML = `<svg viewBox="0 0 100 100" fill="none">
      <g transform="rotate(${index < 6 ? -55 : -126})" stroke="#183239" stroke-width="3.5" stroke-linejoin="round">
        <path fill="#ffdba3" d="M0 0L35 -14H147V14H35Z"/>
        <path fill="#ffb936" d="M35 -14H140V14H35L40 5 35 -3 40 -9Z"/>
        <path fill="#fff2a1" stroke="none" d="M41 -11H135V-5H37Z"/>
        <path fill="#e47124" stroke="none" d="M41 5H135V12H38Z"/>
        <path fill="#ff866b" d="M134 -14H153Q161 -14 161 -6V6Q161 14 153 14H134Z"/>
        <path fill="#bde3d2" d="M125 -15H140V15H125Z"/>
        <path d="M0 0L12 -5V5Z" fill="#183239"/>
      </g></svg>`;
    svg.after(pen);
    const travel = [];
    let offset = 0;
    strokes.forEach((path, i) => {
      const len = lengths[i];
      const span = (end - start) * len / total;
      const size = len + 1;
      path.style.strokeDasharray = size;
      motion(path, [{strokeDashoffset:size}, {strokeDashoffset:0}], start + offset * (end - start), span);
      // 연필 끝은 실제 획을 따라간다. 재생 중에는 경로를 다시 측정하지 않는다.
      for (let j = 0; j <= 24; j++) {
        const p = path.getPointAtLength(len * j / 24);
        travel.push({ offset:Math.min(1, offset + len / total * j / 24),
          transform:"translate(" + p.x + "%," + p.y + "%)" });
      }
      offset += len / total;
    });
    motion(pen, travel, start, end - start);
    motion(pen, [{opacity:0}, {opacity:1,offset:.03}, {opacity:1,offset:.94}, {opacity:0}], start, end - start);
  }

  window.WorldFilm?.define("notebook", {
    example, duration:29, editLabel:"직접 비교하기 ↓",
    cues:[
      [0, "내 손글씨로 글꼴을 만들어요. 첫 획은 땅을 본뜬 ㅡ, ‘고’의 ㅗ 아래 긴 가로획이에요."],
      [times[1][0], "목구멍을 본뜬 ㅇ은 ‘운’의 첫소리예요."],
      [4.6, "폰꾸가 두 모양을 돌리고 줄여 현대 한글 11,172자를 만들어요."],
      [times[2][0], "서 있는 사람을 본뜬 ㅣ. ‘마’와 ‘사’에 내 세로선이 들어가요."],
      [times[3][0], "둥근 하늘을 본뜬 ㆍ(아래아). 폰꾸에서는 ㅗ 위에 솟은 짧은 획으로 써요."],
      [times[4][0], "혀가 윗잇몸에 닿는 모습을 본뜬 ㄴ. ‘운’의 받침을 이어 써요."],
      [times[5][0], "치아 모양을 본뜬 ㅅ. ‘사’의 두 획을 부드럽게 그어요."],
      [times[6][0], "혀뿌리가 목구멍을 막는 모습을 본뜬 ㄱ. ‘고’의 첫소리예요."],
      [times[7][0], "입 모양을 본뜬 ㅁ. ‘마’의 첫소리와 ‘람’의 받침을 보세요."],
      [24.4, "ㅁ 하나로 ‘마’와 ‘람’을 포함해 " + mieum + "자가 바뀌어요."],
      [26.5, "두 모양으로 한글 11,172자를 쓰고, 더 그릴수록 내 손글씨를 닮아 가요."]
    ],
    setup({ root, text, motion }) {
      root.innerHTML = `
        <div class="nb-book">
          <div class="nb-rings"></div>
          <div class="nb-slots"></div>
          <div class="nb-rule">
            <div class="nb-foundation">
              <div class="nb-fact"><div class="nb-hint"></div><span>두 칸만 그려도</span><b>11,172자</b></div>
              <div class="nb-before"><b>2칸</b><span></span></div>
            </div>
            <div class="nb-current"><b></b><span></span></div>
          </div>
          <div class="nb-foot"><b></b><span></span><i></i></div>
        </div>`;
      const find = s => root.querySelector(s);
      const keys = HandwritingPad.simple;
      const slots = keys.map((key, index) => {
        const box = document.createElement("div");
        box.dataset.key = key;
        box.dataset.model = HandwritingPrinciples.lookup(key).model;
        const ink = shape(key);
        box.append(shape(key), ink);
        find(".nb-slots").append(box);
        write(ink, index, motion);
        return box;
      });
      const badge = find(".nb-current b");
      const word = find(".nb-current > span");
      const note = find(".nb-foot span");
      const from = find(".nb-foot b");
      const notes = ["‘고’의 긴 가로획", "‘운’의 첫소리", "‘마’의 긴 세로획", "‘고’의 짧은 획",
        "‘운’의 받침", "‘사’의 첫소리", "‘고’의 첫소리", "‘마’의 첫소리 · ‘람’의 받침"];
      // 첫 문장이 나타나기 전에도 ㅡ와 ㅇ이 어디에 쓰이는지 같은 두 칸으로 보여 준다.
      for (const key of keys.slice(0, 2)) {
        const form = HandwritingPrinciples.lookup(key);
        text(find(".nb-hint"), form.letter, {set:font(2)}).dataset.hint = key;
      }
      text(find(".nb-before > span"), example, {set:font(2), size:"11.9cqw"});
      let previous = -1, focus;
      return seconds => {
        const active = times.findLastIndex(([start]) => seconds >= start);
        const current = seconds >= 4.6 && seconds < times[2][0] ? -1 : active;
        const pending = times.findIndex(([, end]) => seconds < end);
        const count = pending < 0 ? keys.length : pending;
        if (previous === count && focus === current) return;
        if (focus !== current) {
          const key = keys[current];
          root.dataset.focus = key || "";
          from.textContent = key ? (key === "ㆍ" ? "아래아" : key) + " · " + HandwritingPrinciples.lookup(key).model : "ㅡ + ㅇ";
          note.textContent = key ? notes[current] : "두 모양으로 한글 한 벌";
          slots.forEach((box, i) => box.toggleAttribute("data-latest", i === current));
          focus = current;
        }
        root.toggleAttribute("data-writing", current === count);
        if (previous === count) return;
        const n = Math.max(2, count);
        root.dataset.count = count;
        if (n !== Math.max(2, previous) || previous < 0) {
          word.replaceChildren();
          text(word, example, {set:font(n), size:"11.9cqw"});
        }
        badge.textContent = n + "칸";
        slots.forEach((box, i) => box.toggleAttribute("data-done", i < count));
        previous = count;
      };
    }
  });
})();
