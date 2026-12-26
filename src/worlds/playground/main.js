WorldStage.define("playground", ctx => {
  const { frame, state, slot, animate } = ctx;
  const effects = ["튕기기","물결","흩뿌리기","늘이기"];
  state.effect = ctx.indexOf("effect", effects);
  let dragged = null, preview = false, other = "", all;
  function render(edited) {
    if (edited) { preview = false; other = ""; }
    if (dragged) dragged.target.style.removeProperty("translate");
    dragged = null;
    delete slot.dataset.emphasis;
    ctx.show(other || (preview ? ctx.sample : ctx.text));
    if (preview || other) ctx.example();
    const final = !!slot.querySelector('[part~="jongseong"]');
    const available = !!slot.querySelector('[part~="jamo"]');
    all = state.all || !final;
    toggle.hidden = !final;
    toggle.textContent = all ? "받침만 선택" : "전체 선택";
    effect.hidden = !available || ctx.quiet;
    compare.hidden = !available || preview;
    compare.textContent = other ? "내 문장과 비교" : ctx.quiet ? "다른 말에 같은 색" : "다른 말로 같은 박자";
    ctx.explain(!available ? "한글을 넣어 자모를 따로 움직여 보세요." :
      !final ? "받침이 없어 모든 자모를 골랐어요." :
      ctx.quiet ? "움직임을 줄인 화면에서는 고른 부분을 색으로 구분해요." : "글자를 당겼다 놓거나 ‘더 해보기’에서 효과를 골라 보세요.");
    const target = all ? "전체" : "받침";
    ctx.setAction(preview || other ? "내 문장 보기" : !available ? "한글 예시 보기" :
      target + (ctx.quiet ? " 표시" : " " + effects[state.effect]));
  }
  function bounce() {
    const role = all ? "jamo" : "jongseong";
    const items = slot.querySelectorAll('[part~="' + role + '"]');
    ctx.cancel();
    items.forEach((el, i) => {
      const frames = [
        [{translate:"0 0"}, {translate:"0 -0.65em",scale:"1.08"}, {translate:"0 0",scale:".95"},
          {translate:"0 -0.18em"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:"0 -.24em",rotate:"15deg"}, {translate:"0 .24em",rotate:"-15deg"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:Math.cos(i*2.4)*45+"px "+Math.sin(i*2.4)*45+"px",rotate:"80deg"}, {translate:"0 0"}],
        [{scale:"1"}, {scale:".62 1.5"}, {scale:"1.25 .7"}, {scale:"1"}]
      ];
      animate(el, frames[state.effect], {duration:780,delay:(i%14)*32,easing:"ease-in-out"});
    });
    ctx.explain(all ? "모든 자모가 차례대로 움직여요." : "받침만 움직여요. 문장을 바꿔도 같은 규칙이 적용돼요.");
    if (ctx.quiet) ctx.explain(all ? "모든 조각을 골랐어요." : "받침만 골라 칠했어요.");
    slot.dataset.emphasis = role;
  }
  const toggle = ctx.control("", () => {
    state.all = !state.all;
    render();
    bounce();
  });
  const effect = ctx.control("효과 바꾸기", () => {
    state.effect = (state.effect + 1) % effects.length;
    render();
    bounce();
  });
  const compare = ctx.control("", () => {
    // 받침이 없어 전체를 골랐으면 새 낱말에서도 그대로 비교한다. 입력 칸과 내보낼 원문은 보존한다.
    const samples = all && !state.all ? ["나비야", "무지개"] : ["달빛 숲", "별빛 길"];
    other = other ? "" : samples.find(text => text !== ctx.text);
    render();
    bounce();
    const part = all ? "모든 자모" : "받침";
    ctx.explain((other ? "예문" : "내 문장") + "의 " + part +
      (ctx.quiet ? "에 같은 색을 입혔어요." : "에 같은 박자로 ‘" + effects[state.effect] + "’를 적용했어요."));
  });
  ctx.listen(frame, "pointerdown", event => {
    const target = event.target.closest('[part~="jamo"]');
    if (!target || !event.isPrimary || ctx.quiet) return;
    dragged = { target, x:event.clientX, y:event.clientY };
    frame.setPointerCapture(event.pointerId);
  });
  ctx.listen(frame, "pointermove", event => {
    if (!dragged) return;
    const damp = d => Math.round(56 * Math.tanh(d / 75)) + "px";
    dragged.target.style.translate = damp(event.clientX - dragged.x) + " " + damp(event.clientY - dragged.y);
  });
  ctx.listen(frame, "lostpointercapture", () => {
    if (!dragged) return;
    const el = dragged.target;
    const translate = el.style.translate;
    el.style.removeProperty("translate");
    if (translate) animate(el,[{translate},{translate:"0 0"}],{duration:570,easing:"cubic-bezier(.25,1.9,.4,.82)"});
    dragged = null;
  });
  return {render, onMotionChange:render, action() {
    if (other) { other = ""; render(); bounce(); return; }
    if (preview || !slot.querySelector('[part~="jamo"]')) {
      preview = !preview;
      render();
      if (!preview) return;
    }
    bounce();
  }};
});

window.WorldFilm?.define("playground", {
  example: "쿵짝쿵",
  cues: [
    [0, "어떤 말을 써도 받침만 통통 뛰게 해 볼까요?"],
    [2, "‘두비둥’에서 뛸 수 있는 받침은 ‘둥’의 ㅇ 하나."],
    [4.8, "말을 ‘쿵짝쿵’으로 바꿔 볼게요. 이번엔 ㅇ, ㄱ, ㅇ."],
    [7.5, "‘두비둥’이 ‘쿵짝쿵’으로 바뀌어도 받침만 뛰어요."]
  ],
  setup({root, text, motion, flower}) {
    root.innerHTML = `
      <span class="pg-flower">${flower()}</span>
      <div class="pg-note"></div><div class="pg-note"></div><div class="pg-note"></div>
      <i>✳</i><b>♪</b>`;
    motion(root.querySelector("svg"), [{rotate:"0deg"}, {rotate:"130deg"}], 0, 10);
    const notes = root.querySelectorAll(".pg-note");
    for (const [i, note] of notes.entries()) {
      const old = text(note, "두비둥"[i], {size:"1em",width:".11em"});
      const next = text(note, "쿵짝쿵"[i], {size:"1em",width:i === 1 ? ".09em" : ".11em"});
      old.classList.add("pg-first");
      next.classList.add("pg-next");
      const change = 4.54 + i*.16;
      motion(note, [{rotate:"0deg"}, {rotate:((-1)**(i+1)*9)+"deg"}], change, .6, "ease-out");
      motion(old, [{opacity:1,scale:"1"}, {opacity:0,scale:".4"}], change, .19);
      motion(next, [{opacity:0,scale:".35"}, {opacity:1,scale:"1"}], change+.19, .25);
      function beat(word, start, count) {
        // ㅈ·ㅏ에는 손대지 않는다. 글자가 바뀌어도 선택 조건은 받침 한 가지다.
        const tail = word.querySelector('[part~="jongseong"]');
        if (!tail) return;
        const frames = [];
        for (let j=0; j<count; j++) {
          frames.push({translate:"0 0"}, {translate:"0 .13em", easing:"ease-in"}, {translate:"0 -.025em"}, {translate:"0 0"});
        }
        motion(tail, frames, start, count*.86);
      }
      beat(old, 1.25, 4);
      beat(next, 5.45 + .18*i, 4);
    }
  }
});
