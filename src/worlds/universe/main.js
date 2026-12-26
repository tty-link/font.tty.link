WorldStage.define("universe", ctx => {
  const { state, frame, slot, animate } = ctx;
  const roles = [["choseong", "첫소리"], ["jungseong", "모음"], ["jongseong", "받침"]];
  const choices = roles.map(([role, name]) => ctx.control(name + " 빛내기", () => {
    state.light = role;
    state.lit = true;
    render();
  }));
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    ctx.show(preview ? ctx.sample : ctx.text);
    if (preview) ctx.example();
    const present = roles.filter(([role]) => slot.querySelector('[part~="' + role + '"]'));
    const available = present.length > 0;
    const [role, target] = present.find(([id]) => id === state.light) ||
      present.find(([id]) => id === "jongseong") || present[0] || roles[2];
    const lit = preview || (available && state.lit);
    frame.classList.toggle("glowing", !!lit);
    frame.dataset.light = role;
    choices.forEach((button, i) => {
      button.disabled = !present.includes(roles[i]);
      button.setAttribute("aria-pressed", String(Boolean(lit && roles[i][0] === role)));
    });
    ctx.setAction(preview ? "내 문장 보기" : !available ? "받침 예시 보기" :
      lit ? "빛 끄기" : role === "jongseong" ? null : target + " 빛내기");
    ctx.explain(!available ? "한글을 넣으면 첫소리, 모음, 받침을 빛낼 수 있어요." :
      (preview ? "예문의 " : "") + target + (lit ? "만 빛나요. " : "만 빛내 보세요. ") +
      "‘더 해보기’에서 어느 자모를 칠할지 골라 보세요.");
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
    if (preview || !slot.querySelector('[part~="jamo"]')) preview = !preview;
    else state.lit = !state.lit;
    render();
    if (frame.classList.contains("glowing")) slot.querySelectorAll('[part~="' + frame.dataset.light + '"]').forEach(el =>
      animate(el, [{scale:"1"},{scale:"1.25"},{scale:"1"}],{duration:520}));
  }};
});

window.WorldFilm?.define("universe", {
  example: "별밤",
  cues: [
    [0, "내 문장에서 받침만 골라 별처럼 빛낼 수 있어요."],
    [2.5, "‘별밤’의 두 글자에서 받침을 찾아볼까요?"],
    [5, "‘별’ 아래 ㄹ, ‘밤’ 아래 ㅁ. 두 받침에만 빛을 줘요."],
    [7.6, "받침만 빛나도 복사하면 원래 한글이 남아요."]
  ],
  setup({root, text, motion}) {
    let seed = 29;
    const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    // 작은 별은 하나의 경로로 그리고 큰 별만 움직인다.
    const sky = Array.from({length: 3}, (_, i) => {
      const points = Array.from({length: 106}, () => "M" + Math.round(random()*740) + " " + Math.round(random()*570) + "h.1");
      return '<path d="' + points.join("") + '" stroke="#fff" opacity="' + (0.2 + i * 0.17) + '" stroke-linecap="round" stroke-width="' + (.6+i*.5) + '"/>';
    });
    root.innerHTML = `
      <svg class="orbit-map" viewBox="0 0 740 570">
        ${sky.join("")}
        <g fill="none" stroke="#b0c7ff" stroke-width=".9">
          <ellipse cx="375" cy="280" rx="338" ry="123" transform="rotate(-23,375,280)" opacity=".65"/>
          <ellipse cx="375" cy="280" rx="326" ry="168" transform="rotate(25,375,280)" opacity=".55" stroke-dasharray="3 5"/>
          <circle cx="375" cy="280" r="215" opacity=".32"/><circle cx="375" cy="280" r="265" opacity=".16"/>
        </g>
        <g fill="#e4fa7a">
          <path d="M170 121Q171 139 186 139Q170 141 170 157Q169 140 154 139Q169 138 170 121"/>
          <path d="M624 352Q625 370 640 370Q624 372 624 388Q623 371 608 370Q623 369 624 352"/>
          <circle cx="145" cy="433" r="5"/><circle cx="505" cy="106" r="3"/><circle cx="687" cy="158" r="5"/>
        </g>
      </svg>
      <div class="orbit-origin"></div><div class="orbit-word"></div>
      <span class="orbit-label">ㄹ + ㅁ　·　받침만 빛나게</span>`;
    const origin = text(root.querySelector(".orbit-origin"), "밤하늘", {size:"20cqw"});
    const word = text(root.querySelector(".orbit-word"), "별밤", {size:"29cqw"});
    const ease = "cubic-bezier(.3,0,.18,1)";
    motion(root.querySelector("svg"), [{rotate:"-14deg",scale:".82"}, {rotate:"0deg",scale:"1"}], 0, 10, ease);
    motion(origin, [{opacity:1,scale:"1"}, {opacity:0,scale:".76"}], 2, .66);
    motion(word, [{opacity:0,scale:".54"}, {opacity:1,scale:"1"}], 2.55, .87, ease);
    word.querySelectorAll('[part~="jongseong"]').forEach((part, i) => {
      motion(part, [
        {color:"#fffdf7", translate:"0 0", filter:"drop-shadow(0 0 0 transparent)"},
        {color:"#f3ffac", translate:"0 .08em", filter:"drop-shadow(0 0 .11em #efff65)", offset:.46},
        {color:"#e6fe79", translate:"0 0", filter:"drop-shadow(0 0 .065em #bdff65aa)"}
      ], 4.45 + i*1.1, 1.8, ease);
    });
    motion(root.querySelector(".orbit-label"), [{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0"}], 5.5, .9);
  }
});
