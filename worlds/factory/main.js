WorldStage.define("factory", ctx => {
  const { state, frame } = ctx;
  function render() {
    const preview = state.round && !/[ᄆᆷㅁ]/.test(ctx.text.normalize("NFD"));
    ctx.show(preview ? "꿈이 피는 봄" : ctx.text, {set: state.round ? "world-round" : "world-square"});
    if (preview) ctx.example();
    frame.classList.toggle("printed", !!state.round);
    ctx.setAction(state.round ? "네모로 돌리기" : null);
    ctx.explain(!state.round ? "같은 ㅁ을 쓰는 곳이 한꺼번에 바뀝니다." :
      preview ? "입력한 문장에 ㅁ이 없어 예문으로 보여 드려요." : "일곱 칸은 그대로 두고 ㅁ 한 칸만 둥글게 바꿨어요.");
  }
  ctx.control("직접 ㅁ 그리기", () => {
    document.querySelector('[data-maker-cell="ㅁ"]').click();
    document.querySelector("[data-maker-pad]").scrollIntoView({block:"center"});
  });
  return { render, action() {
    state.round = !state.round;
    render();
    ctx.animate(ctx.word, [{translate:"0 -24px",opacity:0},{translate:"0 3px",opacity:1},{translate:"0 0"}],{ duration:400 });
  }};
});
