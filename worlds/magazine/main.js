WorldStage.define("magazine", ctx => {
  const { state, frame } = ctx;
  const headlines = ["봄날의 기록", "우리는 글을 짓는다", "나의 작은 활자"];
  let example = "";
  function render(edited) {
    if (edited) example = "";
    ctx.show(example || ctx.text, {width:"0.165em"});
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
  title: "한 원고, 두 표지",
  duration: 18,
  cues: [
    [0, "같은 제목 ‘봄을 품다’. 어느 쪽이 더 봄 같나요?"],
    [2.4, "왼쪽은 직선과 원, 오른쪽은 AI가 그린 풍선 글씨예요."],
    [5, "직접 그리든 AI에 맡기든 여덟 칸으로 한글 11,172자를 조립해요."],
    [7.8, "왼쪽 ㅁ 한 칸을 둥글리니 ‘봄’과 ‘품’이 함께 바뀌어요."],
    [11, "웹 표지에선 받침에만 별색을 찍고 움직여 봅니다."],
    [14.6, "제목을 바꿔도 필체는 그대로. 복사하면 원문이 남아요."]
  ],
  setup({root, text, cell, motion}) {
    const get = s => root.querySelector(s);
    const petals = Array.from({length:10}, (_, i) =>
      `<ellipse cy="-28" rx="11" ry="23" transform="rotate(${36*i})"/>`).join("");
    const flower = `<svg class="mf-flower" viewBox="-52 -52 104 104" fill="currentColor">
      ${petals}<circle r="14" fill="#ffdc44"/><circle r="5" fill="#272335"/></svg>`;
    const page = (side, name) => `
      <div class="mf-page mf-${side}">
        <div class="mf-folio"><b>한글 잡지</b>봄호</div>
        ${flower}
        <div class="mf-type"></div>
        <div class="mf-blocks"></div>
        <div class="mf-credit">${name}</div>
      </div>`;
    const issue = title => `<div class="mf-issue">
      <div class="mf-headline"></div>
      <div class="mf-markup">&lt;font-kku jamo-set="my-font"&gt;<b>${title}</b>&lt;/font-kku&gt;</div>
    </div>`;
    root.innerHTML = `
      <div class="mf-spread">
        ${page("a","A　/　도형")}${page("b","B　/　AI 풍선")}
        <div class="mf-proof"></div>
        <div class="mf-band">여덟 칸　→　<strong>11,172</strong>자</div>
      </div>
      <div class="mf-web">
        <div class="mf-top">한글 잡지　/　웹판</div>
        ${flower}${issue("봄을 품다")}${issue("꿈이 피는 봄")}
      </div>`;

    const ease = "cubic-bezier(.22,.8,.2,1)";
    function headline(host, set) {
      for (const word of ["봄을", "품다"]) {
        text(host, word, {set, size:"var(--mf-size)", width:set === "claude-balloon-2" ? ".119em" : ".096em"});
      }
    }
    for (const [index, sheet] of root.querySelectorAll(".mf-page").entries()) {
      const set = index ? "claude-balloon-2" : "world-square";
      const line = sheet.querySelector(".mf-type");
      headline(line, set);
      motion(line, [{scale:".9"}, {scale:"1"}], index*.15, 2.3, ease);
      const tray = sheet.querySelector(".mf-blocks");
      for (const key of "ㄱㄴㅁㅅㅇㆍㅡㅣ") tray.append(cell(key, set));
      tray.querySelectorAll("svg").forEach((svg,i) =>
        motion(svg, [{opacity:.55}, {opacity:1, scale:"1.4",translate:"0 -1.5cqh"}, {opacity:1, scale:"1"}], 2.3+i*.24, .75));
    }
    root.querySelectorAll(".mf-flower").forEach((el,i) =>
      motion(el, [{rotate:"0deg"}, {rotate:i ? "-95deg" : "95deg"}], 0, 18));
    motion(get(".mf-band"), [{translate:"-100%"}, {translate:"0", offset:.23},
      {translate:"0", offset:.76}, {translate:"100%"}], 4.85, 2.95, "ease-in-out");

    // 두 지면의 세 번째 칸은 정확히 반 쪽만큼 떨어져 있다.
    const proof = get(".mf-proof");
    proof.append(cell("ㅁ", "world-round"));
    motion(proof, [{opacity:0}, {opacity:1, scale:"1.6", translate:"0 0", offset:.18},
      {translate:"-25cqw -9cqh", scale:"2.25", rotate:"-12deg"}, {translate:"-50cqw 0", scale:"1"}],
      7.85, 1.65, "ease-in-out");
    const old = get(".mf-a .mf-type"), revised = old.cloneNode(false);
    revised.classList.add("mf-edited");
    old.after(revised);
    headline(revised, "world-round");
    motion(old, [{opacity:1},{opacity:0}], 9.4, .1);
    motion(revised, [{opacity:0},{opacity:1}], 9.4, .1);
    revised.querySelectorAll('[data-cell="ㅁ"]').forEach(el =>
      motion(el.closest('[part~="jamo"]'), [{translate:"0 0"}, {translate:"0 .14em"}, {translate:"0 0"}], 9.48, .7));

    motion(get(".mf-web"), [{clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0)"}], 10.95, .85, ease);
    root.querySelectorAll(".mf-issue").forEach((cover,i) => {
      const title = cover.querySelector("b").textContent;
      const letters = text(cover.querySelector(".mf-headline"), title, {set:"world-round",size:"min(12cqw,32cqh)", width:".096em"});
      letters.querySelectorAll('[part~="jongseong"]').forEach((el,n) =>
        motion(el, [{translate:"0 0"}, {translate:"0 .18em"}, {translate:"0 0"}], (i ? 15.3 : 11.75)+n*.23, .9));
      motion(cover, i ? [{opacity:0,translate:"0 10%"},{opacity:1,translate:"0 0"}] :
        [{opacity:1},{opacity:0,translate:"0 -10%"}], i ? 14.86 : 14.6, .34, ease);
    });
    motion(get(".mf-issue:last-child b"), [{backgroundColor:"transparent"}, {backgroundColor:"#2042be",color:"white"}], 16.3, .38);
  }
});
