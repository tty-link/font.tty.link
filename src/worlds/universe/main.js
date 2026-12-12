WorldStage.define("universe", ctx => {
  const { state, frame, slot, animate } = ctx;
  function render() {
    ctx.show(ctx.text);
    frame.classList.toggle("glowing", !!state.lit);
    ctx.setAction(state.lit ? "빛 끄기" : null);
    const count = slot.querySelectorAll('[part~="jongseong"]').length;
    ctx.explain(count ? (state.lit ? "받침만 별빛으로 칠했어요. 나머지 자모와 원문은 그대로예요." :
      "글자 안에서 받침만 골라 빛낼 수 있어요.") : "받침이 있는 글자를 적어 보세요. ‘꿈’이나 ‘봄’은 어떨까요?");
  }
  function scatter() {
    const pieces = [...slot.querySelectorAll('[part~="jamo"]')];
    pieces.forEach((el, i) => {
      const t = i * 2.39996, dist = 24 + 42 * ((i % 5) / 4);
      const far = (Math.cos(t) * dist) + "px " + (Math.sin(t) * dist) + "px";
      animate(el, [{translate:"0 0"},{translate:far,scale:".68",opacity:.6},{translate:"0 0"}],
        {duration:1250, delay:i%12*17, easing:"ease-in-out"});
    });
    ctx.explain("각 자모가 제자리로 모여 한 글자가 됩니다.");
  }
  ctx.control("자모 흩어 보기", scatter);
  return { render, action() {
    state.lit = !state.lit;
    render();
    if (state.lit) slot.querySelectorAll('[part~="jongseong"]').forEach(el =>
      animate(el, [{scale:"1"},{scale:"1.25"},{scale:"1"}],{duration:520}));
  }};
});
