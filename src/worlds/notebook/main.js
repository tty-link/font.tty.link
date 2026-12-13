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
      button.setAttribute("aria-label", step === 2 ? "두 칸으로 시작, 가로선과 동그라미" : step + "칸, " + key + "까지");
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
      ctx.setAction(n === last ? "두 칸과 비교" : keys[n] + " 더하기");
      ctx.frame.dataset.count = n;
      if (n === 2) {
        ctx.explain("두 칸 견본이에요. 가로선과 동그라미로 나머지를 조립했어요.");
        return;
      }
      const key = keys[n - 1];
      const found = letters.querySelector('[data-cell="' + key + '"]');
      const note = key === "ㅁ" ? "8칸 견본에서 ㅁ은 한글 " + mieum + "자에 쓰여요. " : n + "칸 견본이에요. ";
      ctx.explain(note + (found ?
        "이 문장에서 " + key + " 모양을 주황색으로 표시했어요." :
        "이 문장에는 " + key + " 모양이 쓰이지 않아요."));
    }
    return { render, action:() => select(n === last ? 2 : n + 1) };
  });

  // 획을 긋는 구간 뒤에는 바뀐 자리를 살펴볼 시간을 남긴다.
  const times = [
    [0, .75], [.8, 1.8], [4.2, 5], [6.3, 7], [8.3, 9.1],
    [10.4, 11.4], [12.6, 13.4], [14.7, 15.8]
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
    example, duration:20, editLabel:"직접 비교하기 ↓",
    cues:[
      [0, "가로선과 동그라미를 그려 내 글꼴을 만들어 볼까요?"],
      [1.8, "폰꾸가 두 모양을 돌리고 줄여 현대 한글 11,172자를 만들어요."],
      [4.2, "세로선을 따로 그리면 ‘마’와 ‘사’의 모음이 살짝 기울어요."],
      [6.3, "짧은 획 하나가 ‘고’와 ‘운’의 모음에도 들어가요."],
      [8.3, "ㄴ을 이어 쓰면 ‘운’의 받침도 내 손을 따라 휘어요."],
      [10.4, "ㅅ을 그릴 때의 부드러운 곡선이 ‘사’에 남아요."],
      [12.6, "ㄱ을 한 번에 꺾어 쓰면 ‘고’의 첫소리도 바뀌어요."],
      [14.7, "ㅁ 하나로 ‘마’와 ‘람’을 포함해 " + mieum + "자가 바뀌어요."],
      [17.5, "가로선과 동그라미로 한글 11,172자. 한 칸씩 더 그릴수록 내 손글씨를 닮아 가요."]
    ],
    setup({ root, text, motion }) {
      root.innerHTML = `
        <div class="nb-book">
          <div class="nb-rings"></div>
          <div class="nb-slots"></div>
          <div class="nb-rule">
            <div class="nb-foundation">
              <div class="nb-fact"><span>두 칸만 그려도</span><b>11,172자</b></div>
              <div class="nb-before"><b>2칸</b><span></span></div>
            </div>
            <div class="nb-current"><b></b><span></span></div>
          </div>
          <div class="nb-foot"><span></span><i></i></div>
        </div>`;
      const find = s => root.querySelector(s);
      const keys = HandwritingPad.simple;
      const slots = keys.map((key, index) => {
        const box = document.createElement("div");
        box.dataset.key = key;
        const ink = shape(key);
        box.append(shape(key), ink);
        find(".nb-slots").append(box);
        write(ink, index, motion);
        return box;
      });
      const badge = find(".nb-current b");
      const word = find(".nb-current > span");
      const note = find(".nb-foot span");
      const notes = ["가로선 하나", "동그라미 하나", "두 모양으로 한글 한 벌", "세로선이 기울었어요",
        "모음에 짧은 획이 쏙", "‘운’의 받침", "‘사’의 첫소리", "‘고’의 첫소리", "‘마’의 첫소리 · ‘람’의 받침"];
      text(find(".nb-before > span"), example, {set:font(2), size:"11.9cqw"});
      let previous = -1;
      return seconds => {
        const pending = times.findIndex(([, end]) => seconds < end);
        const count = pending < 0 ? keys.length : pending;
        if (previous === count) return;
        const n = Math.max(2, count);
        root.dataset.count = count;
        if (n !== Math.max(2, previous) || previous < 0) {
          word.replaceChildren();
          text(word, example, {set:font(n), size:"11.9cqw"});
        }
        badge.textContent = n + "칸";
        note.textContent = notes[count];
        slots.forEach((box, i) => {
          box.toggleAttribute("data-done", i < count);
          box.toggleAttribute("data-latest", count > 2 && i + 1 === count);
        });
        previous = count;
      };
    }
  });
})();
