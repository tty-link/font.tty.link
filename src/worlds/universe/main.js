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

window.WorldFilm?.define("universe", {
  title: "한글의 끝에서 시작으로",
  duration: 19,
  cues: [
    [0, "마지막 글자 ‘힣’에서 한 발씩 물러나 볼까요?"],
    [3.6, "첫소리 19개와 모음 21개, 받침 28가지로 한글 11,172자를 조립해요."],
    [7.6, "폰꾸의 시작은 여덟 칸. 직접 그리거나 AI와 함께 만들어요."],
    [11.4, "ㅁ 하나를 둥글리면 ‘꿈’과 ‘봄’의 받침이 함께 바뀌어요."],
    [15.2, "웹에서 받침만 별처럼 빛내도, 복사하면 원래 문장이 남아요."]
  ],
  setup({root, text, cell, motion}) {
    root.innerHTML = `
      <canvas class="orbit-map" width="1800" height="850"></canvas>
      <div class="orbit-opening">
        <div class="orbit-heading"><small>한글 우주 탐사</small>마지막 글자 <br>‘힣’ 너머로</div>
        <div class="orbit-system">
          <i></i><i></i><i></i><div class="orbit-moon"></div>
          <div class="orbit-glyph"></div>
        </div>
      </div>
      <div class="orbit-count"><strong>11,172</strong><span>첫소리 19　×　모음 21　×　받침 28</span><small>받침이 없는 경우도 포함해요</small></div>
      <div class="orbit-desk"><strong>여덟 칸의 원형</strong><div class="orbit-cells"></div></div>
      <div class="orbit-sentence"><div class="orbit-heavens"></div><div class="orbit-before"></div><div class="orbit-after"></div></div>
      <div class="orbit-legend">한글의 좌표　<span>힣　/　U+D7A3</span></div>`;
    const find = s => root.querySelector(s);
    // 별 하나가 음절 하나다. 글자 수만큼 DOM을 만들지 않고 한 번만 그려 카메라를 움직인다.
    const canvas = find("canvas");
    const brush = canvas.getContext("2d");
    let seed = 11172;
    const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
    if (brush) {
      for (let i = 0; i < 11172; i++) {
        const r = Math.sqrt(random()), t = 4.6*r + i%4*Math.PI/2 + (random()-.5)*1.38;
        const x = 900 + 870*r*Math.cos(t);
        const y = 425 + 290*r*Math.sin(t) - (x-900)*.13;
        const d = 1.1 + Math.pow(random(), 6)*3.4;
        brush.fillStyle = ["#ffcf86","#acb6ff","#fcfaff","#94d9ff"][i%4];
        brush.globalAlpha = .23+random()*.76;
        brush.fillRect(x-d/2,y-d/2,d,d);
      }
    }
    const move = (el, frames, start, span) => motion(el, frames, start, span, "cubic-bezier(.42,0,.21,1)");
    const show = (node, start, end) => motion(node, [
      {opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.87},{opacity:0}
    ], start, end-start);
    const opening = find(".orbit-opening");
    const last = text(find(".orbit-glyph"), "힣", {size:"min(24cqw,43cqh)", width:".103em"});
    const state = find(".orbit-legend span");
    last.querySelectorAll('[part~="jamo"]').forEach((part,i) => {
      move(part,[{translate:"0 0"},{translate:"0 "+(i-1)*21+"%",color:"#ffdc86"},{translate:"0 0"}],.32+i*.19,2.35);
    });
    root.querySelectorAll(".orbit-system i").forEach((ring,i) => {
      motion(ring,[{rotate:"0deg"},{rotate:(i%2?-80:72)+"deg"}],0,4);
    });
    move(opening,[{transform:"scale(1)",opacity:1},{transform:"scale(.08)",opacity:0}],2.55,1.3);
    motion(canvas,[
      {transform:"scale(2.8) rotate(-19deg)",opacity:.32},
      {transform:"scale(2.5) rotate(-16deg)",opacity:.39,offset:.14},
      {transform:"scale(1.02) rotate(-3deg)",opacity:1,offset:.26},
      {transform:"scale(1) rotate(4deg)",opacity:.9,offset:.39},
      {transform:"scale(1.25) rotate(10deg)",opacity:.3,offset:.51},
      {transform:"scale(1.8) rotate(20deg)",opacity:.5}
    ],0,19);
    const count = find(".orbit-count");
    show(count,3.18,7.9);
    move(count,[{transform:"scale(1.32)"},{transform:"scale(1)"}],3.1,1.5);
    show(find(".orbit-desk"),7.28,12.6);
    FontKkuWorlds.topics.build.cells.forEach((key,i) => {
      const tile = document.createElement("div");
      tile.append(cell(key));
      find(".orbit-cells").append(tile);
      const angle = i*2.39996;
      move(tile, [{transform:"translate("+Math.cos(angle)*185+"%,"+Math.sin(angle)*155+"%) scale(.05)",opacity:.1},
        {transform:"none",opacity:1}],7.45+i*.105,1.12);
      if (key === "ㅁ") {
        const next = cell(key, "world-round");
        tile.append(next);
        move(tile,[{color:"inherit"},{color:"#ffe389",transform:"scale(1.16)"}],10.1,.56);
        move(tile.firstChild,[{opacity:1},{opacity:0}],10.75,.45);
        move(next,[{opacity:0},{opacity:1}],10.75,.45);
      }
    });
    const phrase = "꿈이 피는 봄";
    const size = "min(13cqw,32cqh)";
    const original = text(find(".orbit-before"), phrase, {size});
    const final = text(find(".orbit-after"), phrase, {size,set:"world-round"});
    for (const node of [original,final]) node.querySelectorAll('[data-cell="ㅁ"]').forEach(piece => {
      piece.style.color = "#ffdc86";
    });
    move(find(".orbit-sentence"),[{opacity:0, transform:"scale(.74)"},{opacity:1,transform:"scale(1)"}],11.97,.8);
    move(original,[{opacity:1},{opacity:0}],13.43,.47);
    move(final,[{opacity:0},{opacity:1}],13.43,.47);
    final.querySelectorAll('[part~="jongseong"]').forEach((piece,i) => {
      move(piece,[{translate:"0 0"},{translate:"0 16%",scale:"1.18",filter:"drop-shadow(0 0 10px #ffd25b)"},
        {translate:"0 0",scale:"1",color:"#ffdc86",filter:"drop-shadow(0 0 5px #ffd25b)"}],15.1+i*.34,1.7);
    });
    let phase;
    const labels = ["힣　/　U+D7A3","가　―　힣","ㄱ　―　ㅣ","꿈이 피는 봄"];
    return t => {
      const step = t < 3.5 ? 0 : t < 7.6 ? 1 : t < 12.2 ? 2 : 3;
      if (phase !== step) state.textContent = labels[phase = step];
    };
  }
});
