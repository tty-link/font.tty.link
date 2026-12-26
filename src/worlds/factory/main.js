WorldStage.define("factory", ctx => {
  const { state, frame } = ctx;
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    ctx.show(preview ? ctx.sample : ctx.text, {set:state.round ? "world-round" : "world-square"});
    if (preview) ctx.example();
    frame.classList.toggle("printed", !!state.round);
    const count = ctx.word.querySelectorAll('[data-cell="ㅁ"]').length;
    const missing = count === 0;
    ctx.setAction(preview ? "내 문장 보기" : missing ? "ㅁ 예시 보기" : state.round ? "네모로 돌리기" : null);
    ctx.explain(preview ? "예문에서 ‘꿈’과 ‘봄’ 두 곳의 ㅁ만 둥글게 바꿨어요." :
      missing ? "견본에 ㅁ이 없어요. ‘마음’처럼 ㅁ이 든 말을 적어 보세요." :
      state.round ? "ㅁ 도장 하나로 견본 " + count + "곳을 바꿨어요. ‘몸’도 찍어 보세요." :
      "도장을 바꾸면 ㅁ이 찍힌 " + count + "곳이 함께 바뀌어요.");
  }
  ctx.control("직접 ㅁ 그리기", () => {
    location.href = "./about.html#world=factory&anchor=maker-draw&cell=" + encodeURIComponent("ㅁ");
  });
  return { render, action() {
    preview = !ctx.word.querySelector('[data-cell="ㅁ"]');
    state.round = preview || !state.round;
    render();
    ctx.animate(ctx.word, [{translate:"0 -24px",opacity:0},{translate:"0 3px",opacity:1},{translate:"0 0"}],{ duration:400 });
  }};
});

window.WorldFilm?.define("factory", {
  example: "마음 봄",
  cues: [
    [0, "ㅁ 하나를 고쳐 여러 글자를 한 번에 바꿔 볼까요?"],
    [2.4, "‘마’, ‘음’, ‘봄’ — 첫소리에도 받침에도 같은 ㅁ을 씁니다."],
    [5, "ㅁ 도장의 모서리만 둥글리면,"],
    [7.4, "도장 하나를 바꾸자 ‘마’, ‘음’, ‘봄’이 함께 바뀌었어요."]
  ],
  setup({root, text, cell, motion}) {
    root.innerHTML = `
      <div class="press-mold"><i></i><b>→</b><i></i></div>
      ${["마", "음", "봄"].map((_, i) => '<div class="press-tile"><small>0' + (i+1) + '</small></div>').join("")}
      <div class="press-belt"></div>`;
    const ease = "cubic-bezier(.41,0,.2,1)";
    const molds = root.querySelectorAll(".press-mold i");
    molds[0].append(cell("ㅁ", "world-square"));
    molds[1].append(cell("ㅁ", "world-round"));
    motion(molds[1], [{scale:".72",opacity:.24}, {scale:"1.1",opacity:1}, {scale:"1",opacity:1}], 4.4, 1.3, ease);
    motion(root.querySelector(".press-belt"), [{backgroundPositionX:"0"}, {backgroundPositionX:"19.2cqw"}], .5, 5.7, ease);
    root.querySelectorAll(".press-tile").forEach((tile, i) => {
      const word = "마음봄"[i];
      const old = text(tile, word, {size:"1em"});
      const next = text(tile, word, {set:"world-round",size:"1em"});
      motion(tile, [{translate:"0 12%",opacity:.48}, {translate:"0 0",opacity:1}], .08+i*.32, .77, ease);
      motion(old.querySelector('[data-cell="ㅁ"]'), [{color:"#171910"}, {color:"#ba3118"}], 2.15+i*.35, .43);
      const flip = 5.9 + i*.45;
      motion(old, [{opacity:1}, {opacity:0}], flip, .11);
      motion(next, [{opacity:0}, {opacity:1}], flip, .11);
      motion(tile, [{scale:"1"}, {scale:".93"}, {scale:"1"}], flip-.23, .57, ease);
    });
  }
});
