WorldStage.define("factory", ctx => {
  const { state, frame } = ctx;
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    ctx.show(preview ? ctx.sample : ctx.text, {set:state.round ? "world-round" : "world-square"});
    if (preview) ctx.example();
    frame.classList.toggle("printed", !!state.round);
    const missing = !ctx.word.querySelector('[data-sprite-jamo="ㅁ"]');
    ctx.setAction(preview ? "내 문장 보기" : missing ? "ㅁ 예시 보기" : state.round ? "네모로 돌리기" : null);
    ctx.explain(preview ? "예문에서 ‘꿈’과 ‘봄’의 ㅁ만 둥글게 바꿨어요." :
      missing ? "견본에 ㅁ이 없어요. ‘마음’처럼 ㅁ이 든 말을 적어 보세요." :
      state.round ? "일곱 칸은 그대로 두고 ㅁ 한 칸만 둥글게 바꿨어요." : "‘더 해보기’에서 나만의 ㅁ 도장을 그려 보세요.");
  }
  ctx.control("직접 ㅁ 그리기", () => {
    location.href = "./about.html#world=factory&anchor=maker-draw&cell=" + encodeURIComponent("ㅁ");
  });
  return { render, action() {
    preview = !ctx.word.querySelector('[data-sprite-jamo="ㅁ"]');
    state.round = preview || !state.round;
    render();
    ctx.animate(ctx.word, [{translate:"0 -24px",opacity:0},{translate:"0 3px",opacity:1},{translate:"0 0"}],{ duration:400 });
  }};
});
