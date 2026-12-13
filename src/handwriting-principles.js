/* 『훈민정음』 해례의 모양 설명과 폰꾸에서 획을 쓰는 자리를 함께 읽는다.
 * 여기에는 그리기 순서나 사용자의 그림을 보관하지 않는다. 순서는 HandwritingPad가 정한다.
 * https://contents.history.go.kr/front/nh/view.do?levelId=nh_026_0020_0020_0020_0040 */
(function () {
  "use strict";

  const forms = {
    "ㅡ": {
      name:"긴 가로획", model:"땅", origin:"평평한 땅을 본뜬 ㅡ",
      letter:"고", part:"earth", use:"‘고’에서 ㅗ의 아래쪽 긴 가로획을 그려요."
    },
    "ㅇ": {
      name:"동그라미", model:"목구멍", origin:"목구멍 모양을 본뜬 ㅇ",
      first:"운", last:"강", letter:"운", part:"choseong", use:"‘운’의 첫소리처럼 둥글게 그려요."
    },
    "ㅣ": {
      name:"긴 세로획", model:"사람", origin:"서 있는 사람을 본뜬 ㅣ",
      letter:"마", part:"person", use:"‘마’의 ㅏ에서 길게 내려오는 획이에요."
    },
    "ㆍ": {
      name:"짧은 획", model:"하늘", origin:"둥근 하늘을 본뜬 ㆍ(아래아)",
      letter:"고", part:"heaven", use:"짧은 선을 그리면 ‘고’의 ㅗ 위에 세워 써요."
    },
    "ㄴ": {
      name:"니은", model:"혀끝", origin:"ㄴ은 혀끝이 윗잇몸에 닿는 모습",
      first:"나", last:"운", letter:"운", part:"jongseong", use:"‘운’의 받침처럼 내려 긋고 오른쪽으로 꺾어요."
    },
    "ㅅ": {
      name:"시옷", model:"치아", origin:"치아 모양을 본뜬 ㅅ",
      first:"사", last:"옷", letter:"사", part:"choseong", use:"‘사’의 첫소리처럼 두 획을 벌려요."
    },
    "ㄱ": {
      name:"기역", model:"혀뿌리", origin:"ㄱ은 혀뿌리가 목구멍을 막는 모습",
      first:"고", last:"국", letter:"고", part:"choseong", use:"‘고’의 첫소리처럼 가로로 긋고 내려요."
    },
    "ㅁ": {
      name:"미음", model:"입", origin:"입 모양을 본뜬 ㅁ",
      first:"마", last:"람", letter:"맘", part:"both", use:"‘맘’의 첫소리와 받침에 모두 쓰여요."
    }
  };

  function lookup(key) {
    if (key.length === 1) return forms[key];
    // ‘초’와 ‘종’ 한 글자는 통글자다. 초성·종성 전용 칸에서만 자리별 예문을 쓴다.
    if (key.length !== 2 || !["초","종"].includes(key[0])) return;
    const shape = forms[key[1]];
    if (!shape?.first) return;
    const first = key[0] === "초";
    const letter = first ? shape.first : shape.last;
    return { ...shape, letter, part:first ? "choseong" : "jongseong",
      use:"‘" + letter + "’의 " + (first ? "첫소리" : "받침") + " 자리에 들어갈 " + key[1] + "을 그려요." };
  }

  // 예시 글자는 폰꾸의 기본 글꼴로 한 번만 조립한다. 선택이 그대로면 덧그려도 안내를 다시 읽지 않는다.
  function show(node, key) {
    const shape = lookup(key);
    if (!node || node.dataset.form === key) return;
    node.hidden = !shape;
    if (!shape) {
      delete node.dataset.form;
      node.replaceChildren();
      return;
    }
    node.dataset.form = key;
    const example = document.createElement("span");
    example.className = "kk-example";
    example.dataset.mark = shape.part;
    example.setAttribute("aria-hidden", "true");
    const glyph = document.createElement("span");
    glyph.className = "font-kku";
    glyph.dataset.font = "sebul";
    glyph.dataset.size = "1em";
    glyph.textContent = shape.letter;
    example.append(glyph);
    const copy = document.createElement("span");
    const heading = document.createElement("strong");
    heading.textContent = shape.origin;
    const use = document.createElement("span");
    use.textContent = shape.use;
    copy.append(heading, use);
    node.replaceChildren(example, copy);
    FontKku.upgrade(glyph);
  }

  window.HandwritingPrinciples = Object.freeze({ lookup, show });
})();
