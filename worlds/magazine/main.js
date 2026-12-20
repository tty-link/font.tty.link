WorldStage.define("magazine", ctx => {
  const { state, frame } = ctx;
  const headlines = ["봄날의 기록", "우리는 글을 짓는다", "나의 작은 활자"];
  let example = "";
  function render(edited) {
    if (edited) example = "";
    // ㅏ·ㅓ·ㅜ의 짧은 획과 받침 ㄹ의 틈이 남도록 한다. 파일과 코드에도 같은 굵기를 쓴다.
    ctx.show(example || ctx.text, {width:"0.08em"});
    if (example) ctx.example();
    ctx.setAction(example ? "내 문장 보기" : null);
    copy.textContent = example ? "예시 제목 복사" : "제목 복사";
    ctx.explain(example ? "예시 제목이에요. 입력한 문장은 그대로 남아 있어요." :
      "‘더 해보기’에서 제목을 기울이거나 글자로 복사해 보세요.");
    frame.classList.toggle("oblique", !!state.oblique);
  }
  const copy = ctx.control("제목 복사", () => FontKkuSite.copyText(example || ctx.original, copy));
  const tilt = ctx.control(state.oblique ? "바로 세우기" : "기울여 보기", () => {
    state.oblique = !state.oblique;
    frame.classList.toggle("oblique", state.oblique);
    tilt.textContent = state.oblique ? "바로 세우기" : "기울여 보기";
  });
  return {render,action() {
    if (example) example = "";
    else {
      state.index = (ctx.indexOf("index", headlines, -1) + 1) % headlines.length;
      if (headlines[state.index] === ctx.text) state.index = (state.index + 1) % headlines.length;
      example = headlines[state.index];
    }
    render();
  }};
});

window.WorldFilm?.define("magazine", {
  example: "봄날",
  cues: [
    [0, "직접 만든 글꼴을 파일로 받아 다음 호에도 써 보세요."],
    [2.5, "‘봄날’에 직접 그린 자모는 TTF 글꼴 파일로 받을 수 있어요."],
    [5, "그 글꼴 파일로 다음 호 제목 ‘가을’을 써 볼게요."],
    [7.6, "‘봄날’을 만든 글꼴로 새 제목 ‘가을’도 쓸 수 있어요."]
  ],
  setup({root, text, motion, flower}) {
    root.innerHTML = `
      <div class="mag-issue">계간　한글</div>
      <div class="mag-title"></div>
      <div class="mag-petals">${flower(11)}</div>
      <span>봄 호　　01</span>`;
    text(root.querySelector(".mag-title"), "봄날", {set:"product-three",size:"31cqw"});
    const lead = root.closest(".wh-hero").querySelector(".wh-lead");
    const issue = document.createElement("div");
    issue.className = "mag-note";
    issue.setAttribute("aria-hidden", "true");
    issue.innerHTML = '<b>가을 호　02</b><div class="mag-word"><span>가을</span></div>';
    const word = issue.querySelector(".mag-word");
    text(word, "가을", {set:"product-three",size:"1em"});
    lead.append(issue);
    const route = document.createElement("small");
    route.textContent = "글꼴 작업실　→　나의봄.ttf　→　문서";
    lead.prepend(route);
    // 가을 호는 같은 자모로 내보낸 두 글자짜리 실제 TTF다. 웹폰트를 쓸 수 없으면 원본으로 그린다.
    if (document.fonts && location.protocol !== "file:") {
      document.fonts.load("48px MagazineAutumn", "가을").then(faces => {
        if (faces.length && word.isConnected) word.dataset.ttf = "true";
      }).catch(() => {});
    }
    motion(root.querySelector(".mag-petals"), [{rotate:"-25deg",scale:".68"},{rotate:"0deg",scale:"1"}], 0, 4.5, "ease-out");
    motion(route, [{opacity:.28}, {opacity:1}], 2.5, 1.5);
    for (const layer of word.children) {
      motion(layer, [
        {clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0 49% 0 0)"}, {clipPath:"inset(0 0% 0 0)"}
      ], 5.1, 1.75, "steps(1,end)");
    }
  }
});
