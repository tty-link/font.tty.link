WorldStage.define("playground", ctx => {
  const { frame, state, slot, animate } = ctx;
  const effects = ["튕기기","물결","흩뿌리기","늘이기"];
  state.effect = ctx.indexOf("effect", effects);
  let dragged = null, preview = false, all;
  function render(edited) {
    if (edited) preview = false;
    dragged = null;
    delete slot.dataset.emphasis;
    ctx.show(preview ? ctx.sample : ctx.text);
    if (preview) ctx.example();
    const final = !!slot.querySelector('[part~="jongseong"]');
    const available = !!slot.querySelector('[part~="jamo"]');
    all = state.all || !final;
    toggle.hidden = !final;
    toggle.textContent = all ? "받침만 선택" : "전체 선택";
    effect.hidden = !available || ctx.quiet;
    ctx.explain(!available ? "한글을 넣어 자모를 따로 움직여 보세요." :
      !final ? "받침이 없어 모든 자모를 골랐어요." :
      ctx.quiet ? "움직임을 줄인 화면에서는 고른 부분을 색으로 구분해요." : "글자를 당겼다 놓거나 ‘더 해보기’에서 효과를 골라 보세요.");
    const target = all ? "전체" : "받침";
    ctx.setAction(preview ? "내 문장 보기" : !available ? "한글 예시 보기" :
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
    if (preview || !slot.querySelector('[part~="jamo"]')) {
      preview = !preview;
      render();
      if (!preview) return;
    }
    bounce();
  }};
});
