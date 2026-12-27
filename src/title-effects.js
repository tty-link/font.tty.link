/* 견본에서 제목으로 옮길 수 있는 선택지. 받는 쪽은 식별자로만 모양을 정한다.
 * 카드를 나란히 보여 주는 예제는 그중 한 가지 동작을 골라 보낸다. */
(function () {
  "use strict";
  const language = new URLSearchParams(location.search).get("hangul-font");
  const english = language === "none" || (language !== "device" && FontKku.hasHangulFont() === false);
  const choices = {
    assemble: { en:"Assemble", name:"자모 조립", duration:820, stagger:60, once:true },
    drop: { en:"Drop final consonants", name:"받침 톡", duration:1100, stagger:180, once:true },
    mine: { en:"Eight-cell drawing", name:"그린 8칸도 그대로", animate:"assemble", duration:820, stagger:60, once:true,
      set:"claude-marker-1", style:"--fy-element-width: 0.13em" },
    wave: { en:"Wave", name:"물결", duration:1600, look:"sticker" },
    flicker: { en:"Neon flicker", name:"고장 난 네온", duration:4200, look:"neon", dark:true },
    cycle: { en:"Color cycle", name:"색 순환", duration:4800 },
    shine: { en:"Foil shine", name:"금박 반짝", duration:3000, stagger:140, font:"sprite-system", style:"color: #d9a43a", dark:true },
    draw: { en:"Draw strokes", name:"획순 그리기", duration:300, once:true, font:"sprite-system", set:"sprite-system" },
    syllable: { en:"Assemble syllables", name:"음절로 조립", card:"compose", animate:"assemble", duration:820, stagger:60, once:true, style:"--fy-composition: syllable" },
    jamo: { en:"Assemble letters", name:"자모로 조립", card:"compose", animate:"assemble", duration:820, stagger:60, once:true, style:"--fy-composition: jamo" },
    rise: { en:"Rise", name:"떠올라", card:"basic", duration:360, once:true },
    fade: { en:"Fade", name:"나타나", card:"basic", duration:400, once:true },
    stagger: { en:"Stagger", name:"차례로", card:"basic", duration:400, once:true },
    bounce: { en:"Bounce", name:"통통통", card:"basic", duration:1200 },
    wiggle: { en:"Wiggle", name:"흔들흔", card:"basic", duration:1600 },
    drift: { en:"Drift", name:"둥실둥", card:"basic", duration:4000 }
  };

  function literal(value) {
    return "{ " + Object.keys(value).map(function (key) { return key + ": " + JSON.stringify(value[key]); }).join(", ") + " }";
  }

  /* AI 8칸 세트의 등록 코드 — 이 페이지가 등록한 답의 칸 그대로(landing-ai-sets.js). */
  function setCode(name) {
    var sets = window.FontKkuLandingSets;
    var set = sets && sets.byId(name);
    var answer = set && sets.read(set);
    if (!answer) return "";
    return [
      "  /* 8칸 그림 세트 「" + set.feel + "」 — 소개(https://font.tty.link/about.html#ai-answers)에 실은 AI 답을 고치지 않고 옮겼다.",
      "     원형 8칸만 그렸고 나머지 자모는 폰꾸가 조립한다. 내 세트로 바꾸려면 칸만 바꾼다 */",
      '  FontKku.registerJamo("' + name + '", {',
      Object.keys(answer.cells).map(function (key) {
        return "    " + JSON.stringify(key) + ": " + literal(answer.cells[key]);
      }).join(",\n"),
      "  }, " + literal(answer.options) + ");"
    ].join("\n");
  }

  window.KkuTitleEffects = Object.freeze({ choices, setCode, english });
})();
