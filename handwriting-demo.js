/* 시연은 편집면과 별도 글꼴·타이머를 쓴다. 사용자가 고르기 전에는 견본이 원본으로 들어가지 않는다. */
(function (G, P, Pad) {
  "use strict";
  const captions = {
    "ㅇ": "두 모양을 돌리고 줄여 한글 한 벌을 조립해요.",
    "ㅣ": "‘마’와 ‘사’의 모음에 기울어진 세로선이 들어갔어요.",
    "ㆍ": "‘고’와 ‘운’의 모음에도 짧은 획이 들어갔어요.",
    "ㄴ": "‘운’ 받침의 두 획을 한 번에 이어 썼어요.",
    "ㅅ": "‘사’의 첫소리가 부드럽게 휘어졌어요.",
    "ㄱ": "‘고’의 첫소리를 한 획으로 꺾었어요.",
    "ㅁ": "기울여 쓴 네모가 ‘마’의 첫소리와 ‘람’의 받침에 들어갔어요.",
  };

  window.HandwritingDemo = function ({ el, current, render, separate }) {
    const dialog = el("demo");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    let stage = 2;

    function pause() {
      clearTimeout(timer);
      timer = null;
      el("play").textContent = stage === 8 ? "다시 보기" : "재생";
    }
    function compare() {
      pause();
      el("demo-comparison").hidden = false;
      render(el("demo-first"), P.samplePen(2));
      render(el("demo-last"), P.samplePen(8));
      render(el("demo-line"), P.samplePen(8));
    }
    function draw(n) {
      stage = n;
      const key = G.simple[n - 1];
      const pen = P.samplePen(n);
      const pad = el("demo-pad");
      pad.replaceChildren(Pad.drawing(pen.cells[key], pen.stroke, true));
      for (const path of pad.querySelectorAll("path")) path.setAttribute("pathLength", "1");
      const form = window.HandwritingPrinciples?.lookup(key);
      el("demo-key").textContent = n === 2 ? "긴 가로획 ㅡ와 동그라미 ㅇ" : (form?.name || "더 그린 모양") + " " + key;
      el("demo-comparison").hidden = true;
      el("demo-origin").textContent = n === 2 ? "평평한 땅을 본뜬 ㅡ와 목구멍 모양의 ㅇ" : form?.origin || "";
      el("demo-impact").textContent = captions[key];
      render(el("demo-line"), pen, pen.text, n === 2 ? "" : key);
      const slots = G.simple.map((item, index) => {
        const slot = document.createElement("span");
        if (index < n) slot.append(Pad.drawing(pen.cells[item]));
        else slot.textContent = item;
        if (index + 1 === n) slot.dataset.current = "";
        return slot;
      });
      el("demo-slots").replaceChildren(...slots);
      for (const button of el("steps").children) button.setAttribute("aria-pressed", Number(button.dataset.step) === n);
    }
    function play(n) {
      pause();
      draw(n);
      el("play").textContent = "멈추기";
      timer = setTimeout(n === 8 ? compare : () => play(n + 1), 2350);
    }
    function select(n) {
      draw(n);
      pause();
      if (n === 8) compare();
    }
    for (let n = 2; n <= 8; n++) {
      const button = document.createElement("button");
      button.dataset.step = n;
      button.textContent = n + "칸";
      button.addEventListener("click", () => select(n));
      el("steps").append(button);
    }
    el("play").addEventListener("click", () => {
      if (timer) pause();
      else play(stage === 8 ? 2 : stage);
    });
    dialog.addEventListener("close", pause);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && dialog.open) pause();
    });
    reduced.addEventListener("change", () => {
      if (reduced.matches && dialog.open) select(8);
    });
    el("demo-return").addEventListener("click", () => dialog.close());
    el("demo-use").addEventListener("click", () => {
      dialog.close();
      const pen = P.samplePen(stage);
      separate({ ...pen, handwriting: { samples: Object.keys(pen.cells) } });
    });

    return () => {
      el("demo-return").textContent = Object.keys(current().pen.cells).length ? "내 글씨로 돌아가기" : "내 글씨로 시작";
      dialog.showModal();
      if (reduced.matches) select(8);
      else play(2);
    };
  };
})(window.HandwritingGuide, window.HandwritingProject, window.HandwritingPad);
