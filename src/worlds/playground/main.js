WorldStage.define("playground", ctx => {
  const { frame, state, slot, animate } = ctx;
  let dragged = null;
  function render() {
    dragged = null;
    ctx.show(ctx.text);
    ctx.explain(ctx.quiet ? "움직임을 줄인 화면에서는 고른 부분을 색으로 구분해요." : "글자를 당겼다 놓거나 움직일 자모와 효과를 고르세요.");
    const target = state.all ? "전체" : "받침";
    ctx.setAction(target + (ctx.quiet ? " 표시" : " " + ["튕기기","물결","흩뿌리기","늘이기"][state.effect || 0]));
  }
  function bounce() {
    const role = state.all ? "jamo" : "jongseong";
    let items = [...slot.querySelectorAll('[part~="' + role + '"]')];
    if (!items.length) {
      ctx.explain("받침이 없는 문장이에요. ‘전체’로 바꾸거나 받침을 넣어 보세요.");
      return;
    }
    ctx.cancel();
    items.forEach((el, i) => {
      const frames = [
        [{translate:"0 0"}, {translate:"0 -0.65em",scale:"1.08"}, {translate:"0 0",scale:".95"},
          {translate:"0 -0.18em"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:"0 -.24em",rotate:"15deg"}, {translate:"0 .24em",rotate:"-15deg"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:Math.cos(i*2.4)*45+"px "+Math.sin(i*2.4)*45+"px",rotate:"80deg"}, {translate:"0 0"}],
        [{scale:"1"}, {scale:".62 1.5"}, {scale:"1.25 .7"}, {scale:"1"}]
      ];
      animate(el, frames[state.effect || 0], {duration:780,delay:(i%14)*32,easing:"ease-in-out"});
    });
    ctx.explain(state.all ? "모든 자모가 차례대로 움직여요." : "받침만 움직여요. 문장을 바꿔도 같은 규칙이 적용돼요.");
    if (ctx.quiet) ctx.explain(state.all ? "모든 조각을 골랐어요." : "받침만 골라 칠했어요.");
    slot.dataset.emphasis = role;
  }
  const toggle = ctx.control("", () => {
    state.all = !state.all;
    update();
    render();
    bounce();
  });
  if (!ctx.quiet) {
    ctx.control("효과 바꾸기", () => {
      state.effect = ((state.effect || 0) + 1) % 4;
      render();
      bounce();
    });
  }
  function update() { toggle.textContent = state.all ? "받침만 선택" : "전체 선택"; }
  update();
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
  return {render,action:bounce};
});
