# 한글 글꼴·입력기 없는 기기

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

한글 글꼴도 한글 입력기도 없는 기기(키오스크, 최소 설치 리눅스, 외국 컴퓨터)에서도 한글을 보이고 쓰게 한다.

- **보이기**: 글꼴을 밝히지 않은 글(세벌식)과 `jikgyeol`·`sebul`·`gothic`·`malang`은 자모를 CSS 획(원소 재료)으로, 그림 자소 글꼴 `pixel`·`dojang`·`chalk`·`crayon`·`jasu`·`pilgi`·`dunggeun`·`butgeul`·`sprite-system`과 0.1.8의 [새 글꼴 21종](fonts.md)은 자소판 그림으로, 그림 세트(`jamo-set="pilgi-box"` 등)는 SVG로 그려 기기 글꼴이 필요 없다(`ㅋㅋ` 같은 낱자도). 칠만 다른 꾸러미 글꼴(`neon`·`sticker` 등)과 `--fy-face: device`를 건 글은 기기 글꼴로 그려 이런 기기에서 네모(두부)로 보인다. `FontKku.hasHangulFont()`가 `false`면 꾸러미 글꼴을 빼고 같은 꾸밈 클래스(`kku-look-*`)를 건다.
- **쓰기**: 입력기 `font-kku-ime.js`가 영문 자판 키를 두벌식(`dubeol`)·세벌식 390(`sebeol-390`)·세벌식 최종(`sebeol-final`)으로 받아 유니코드 한글을 조합한다. 한/영 전환은 Shift+Space.
- 기기 글꼴로 그려지는 `<textarea>`·버튼 글은 이런 기기에서 보이지 않는다. 보이는 한글은 폰꾸로 그리고, 화면 글(단추·안내)은 영어로 둔다.

아래를 `index.html`로 저장해 인터넷에 연결한 브라우저에서 연다. 영문 자판으로 `rksk`를 치면 ‘가나’가 보이고 글을 모두 지우면 ‘어서 오세요’로 돌아간다. 입력기를 두 번 거치지 않게 운영체제의 한글 입력은 끈다.

<!-- example: keyboard -->
```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Korean keyboard</title>
<style>
  #keys { display:block; box-sizing:border-box; max-width:100%; font:inherit }
  p { overflow-wrap:anywhere }
</style>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul sticker" data-addons="looks"></script>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku-ime.js"></script>
<h1 lang="ko"><font-kku size="48" id="title" wrap-unit="glyph">어서 오세요</font-kku></h1>
<p lang="ko"><font-kku font="sticker" size="36" id="badge" wrap-unit="glyph">오늘만 1+1</font-kku></p>
<label>Korean text (try rksk) <input id="keys" autocomplete="off" autocapitalize="off" spellcheck="false" disabled></label>
<p role="status" id="status">Waiting for the keyboard.</p>
<noscript>Enable JavaScript to type Korean.</noscript>
<script>
  const core = window.FontKku;
  const title = document.querySelector("#title");
  const badge = document.querySelector("#badge");
  const field = document.querySelector("#keys");
  const message = document.querySelector("#status");
  if (core?.hasHangulFont() === false) {
    badge.removeAttribute("font");
    badge.classList.add("kku-look-sticker");
  }
  window.addEventListener("load", () => {
    function plainText(host) {
      const span = document.createElement("span");
      span.id = host.id;
      span.textContent = host.dataset.source ?? host.textContent;
      host.replaceWith(span);
      return span;
    }
    if (!core?.fontInfo(badge)?.loaded) plainText(badge);
    const ready = core?.fontInfo(title)?.loaded;
    const plain = ready ? null : plainText(title);
    if (!window.FontKkuIme) {
      message.textContent = "Keyboard unavailable. Check font-kku-ime.js.";
      return;
    }
    field.disabled = false;
    message.textContent = ready ? "Shift + Space switches Korean and English."
      : "Plain text only. Check font-kku.js and both style sheets.";
    FontKkuIme.attach(field, {
      layout: "dubeol",
      onChange({ value }) {
        const text = value || "어서 오세요";
        if (!ready) plain.textContent = text;
        else if (text !== title.dataset.source) core.refresh(title, { text });
      }
    });
  });
</script>
</html>
```

- `hasHangulFont()`는 판단할 수 없으면 `null`을 돌려준다. `false`일 때만 바꾼다.
- 입력기는 코어와 별개다. 입력기를 받지 못하면 입력 칸은 잠긴다. 코어나 기본 CSS가 없을 때도 입력기를 받았다면 일반 글로 쓴다. 이 경우에는 기기에 한글 글꼴이 있어야 한글이 보인다. 꾸밈 CSS만 빠지면 꾸밈이 사라져도 글자는 남는다.
- `onChange`는 글을 쓸 때 외에도 초점과 선택이 바뀌면 불린다. 위 예제에서는 실제 원문이 바뀔 때만 제목을 다시 그린다.
- `FontKkuIme.attach()`는 `<textarea>`나 text·search·url·tel·password `<input>`에 붙인다. `type="email"`·`number`처럼 선택이 없는 칸은 `TypeError`로 거절한다. 친 한글은 Cmd/Ctrl+Z로 되돌린다. `maxlength`를 넘긴 음절은 버린다(두 글자 칸에 ‘가나다’를 치면 ‘가나’가 남는다). 돌려받은 조종기의 `detach()`는 칸을 두고 입력기만 끈다.

## 화면 자판과 연결하기

`attach`로 받은 조종기를 보관하고 자판 버튼마다 `feed`에 영문 키 한 글자를 준다. 위 예제와 별개의 입력 칸이다.

```js
const field = document.createElement("textarea");
document.body.append(field);
const ime = FontKkuIme.attach(field, { layout: "dubeol" });
for (const key of "rksk") ime.feed(key);
console.log(field.value, ime.state().composing?.text); // 가나, 나
ime.commit();
ime.backspace();
console.log(field.value); // 가
ime.detach();
```

한글 모드에서 `feed("rksk")`로 한꺼번에 주면 입력 칸에 영문 `rksk`가 들어간다. 키 문자열 전체를 바꿀 때는 `convert("rksk")`를 쓴다. `commit()`은 조합 중인 글자를 확정한다.

0.1.9의 한 줄 입력 칸에서 `ime.feed("\n")`은 쓰던 음절을 확정한다. 선택해 둔 글과 캐럿 위치를 지키고 폼을 제출하지 않는다. 여러 줄 입력 칸에서는 줄을 바꾼다. `input`을 받은 페이지가 값을 비우거나 캐럿을 옮겨도 그 편집을 유지한다.

지울 때는 선택한 구간이 먼저다. 조합 중에는 자모 하나를 지우고, 확정한 글에서 선택 구간이 없으면 캐럿 앞의 글자 하나를 지운다. 스크립트가 ‘앞😃뒤’의 이모지 **안**에 캐럿을 놓은 경우에도 `ime.backspace()`는 ‘앞뒤’를 남긴다. `Intl.Segmenter`가 없으면 확정한 글은 코드 포인트 단위로 지운다.

폰꾸 사이트의 웹 앱 전광판 `https://font.tty.link/sign.html`과 메모장 `https://font.tty.link/memo.html`. 주소에 `?hangul-font=none`을 붙이면 글꼴 없는 기기처럼 보인다.

## 입력과 타자 효과가 달라지는 순간

글을 입력받을 때는 키와 다음 키 사이에 조합 중인 음절이 있다. 완성된 문장을 효과로 보여 줄 때는 다음 음절이 무엇인지 이미 안다. `@tty.link/font-kku`가 설치된 폴더에서 아래 코드를 `keys.cjs`로 저장해 `node keys.cjs`로 실행한다. 두 모듈의 이 함수들은 브라우저 없이 쓸 수 있다.

<!-- example: keyboard-steps -->
```js
const FontKkuIme = require("@tty.link/font-kku/ime");
const FontKkuFx = require("@tty.link/font-kku/fx");
const composer = FontKkuIme.createComposer(FontKkuIme.defaultLayout);
let done = "";
const steps = [];
for (const key of "rksk") {
  const { commit, composing } = composer.key(key);
  done += commit;
  steps.push(done + composing);
}
done += composer.flush();
console.log(steps.join(" → "));
console.log(FontKkuFx.typingFrames(done).join(" → "));
```

<!-- example: keyboard-results -->
```text
ㄱ → 가 → 간 → 가나
ㄱ → 가 → 가ㄴ → 가나
```

세 번째 키에서 입력기는 ㄴ을 ‘가’의 받침으로 붙인다. 다음 모음이 오면 ㄴ을 다음 음절로 넘긴다. `commit`만 확정한 글 뒤에 붙이고 `composing`은 매번 교체한다. 조합 중인 글은 `peek()`로 보고 끝날 때는 `flush()`로 한 번 받아 비운다. `backspace().handled`가 거짓이면 조합기에서 지울 자모가 없으므로 확정한 글은 호출한 쪽에서 처리한다. 중간 과정 없이 바꿀 때는 `FontKkuIme.convert("rksk")`로 충분하다.

## 화면 자판에 보일 글자

아래 코드를 같은 파일 뒤에 붙인다. 두벌식의 R 키에는 ㄱ과 ㄲ을 적고, 입력기에는 각각 `r`과 `R`을 보낸다. `compat`는 자판에 표시할 글자이고 `value`에는 조합용 첫가끝 자모가 들어갈 수 있다.

<!-- example: keyboard-caps -->
```js
const layout = FontKkuIme.normalizeLayout("2");
const cap = FontKkuIme.keyMap(layout).flat().find(k => k.code === "KeyR");
console.log(cap.plain.compat, cap.shift.compat); // ㄱ ㄲ
const key = FontKkuIme.keyFromEvent({ code: "KeyR", key: "r", shiftKey: true });
console.log(key, FontKkuIme.lookup(layout, key).compat); // R ㄲ
```

`layouts`에서 배열 이름을 고른다. `normalizeLayout("390")`은 `sebeol-390`, `normalizeLayout("final")`은 `sebeol-final`이다. 모르는 이름이면 `RangeError`가 난다. `keyFromEvent`는 물리 키 `code`를 먼저 본다. 코드가 없으면 출력 가능한 영문 자판 문자 한 개만 사용한다. 대응하지 않는 키는 `null`이다. `attach`로 연결한 칸에는 같은 키를 다시 보내지 않는다.
