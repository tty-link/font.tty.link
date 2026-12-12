WorldStage.define("universe", ctx => {
  const { state, frame, slot, animate } = ctx;
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    ctx.show(preview ? ctx.sample : ctx.text);
    if (preview) ctx.example();
    // 받침 없는 문장도 직접 체험할 수 있도록 첫소리를 고른다.
    const final = !!slot.querySelector('[part~="jongseong"]');
    const available = final || !!slot.querySelector('[part~="choseong"]');
    const target = final ? "받침" : "첫소리";
    const lit = preview || (available && state.lit);
    frame.classList.toggle("glowing", !!lit);
    frame.dataset.light = final ? "jongseong" : "choseong";
    ctx.setAction(preview ? "내 문장 보기" : !available ? "받침 예시 보기" :
      lit ? "빛 끄기" : final ? null : "첫소리 빛내기");
    ctx.explain(preview ? "예문의 받침에만 별빛을 입혔어요." :
      !available ? "한글을 넣으면 첫소리나 받침을 빛낼 수 있어요." :
      lit ? target + "만 별빛으로 칠했어요. 나머지 자모와 원문은 그대로예요." :
      !final ? "받침이 없는 문장이라 첫소리를 골랐어요." :
      ctx.quiet ? "입력한 글자에서 받침의 색이 달라져요." : "‘더 해보기’에서 자모를 별처럼 흩어 보세요.");
    scatterButton.hidden = !available || ctx.quiet;
  }
  function scatter() {
    const pieces = [...slot.querySelectorAll('[part~="jamo"]')];
    ctx.cancel();
    pieces.forEach((el, i) => {
      const t = i * 2.39996, dist = 24 + 42 * ((i % 5) / 4);
      const far = (Math.cos(t) * dist) + "px " + (Math.sin(t) * dist) + "px";
      animate(el, [{translate:"0 0"},{translate:far,scale:".68",opacity:.6},{translate:"0 0"}],
        {duration:1250, delay:i%12*17, easing:"ease-in-out"});
    });
    ctx.explain("각 자모가 제자리로 모여 한 글자가 됩니다.");
  }
  const scatterButton = ctx.control("자모 흩어 보기", scatter);
  return { render, onMotionChange:render, action() {
    if (preview || !slot.querySelector('[part~="choseong"], [part~="jongseong"]')) preview = !preview;
    else state.lit = !state.lit;
    render();
    if (frame.classList.contains("glowing")) slot.querySelectorAll('[part~="' + frame.dataset.light + '"]').forEach(el =>
      animate(el, [{scale:"1"},{scale:"1.25"},{scale:"1"}],{duration:520}));
  }};
});
