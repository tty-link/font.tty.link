# 조합하기 — 꾸밈 · 변주 · 움직임 · 상호작용 (테마)

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

글자 모양은 여섯 축의 조합이다: **글꼴**(`font`) · **꾸밈**(`class="kku-look-…"`) · **변주**(`jamo-seeds` + `class="kku-vary-…"`, `seed`로 표정 선택) · **움직임**(`animate`) · **상호작용**(`data-kku-fx`) · **바탕**(페이지 배경). 축마다 하나씩 고르면 된다. 자주 쓰는 조합에는 이름(테마)이 있다. 움직이는 모습은 `https://font.tty.link/effects.html`에서 본다.

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>네온과 색동, 칠판 손글씨</title>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul gothic chalk" data-addons="looks motion fx"></script>

<!-- 고장 난 네온: 세벌 + 네온 꾸밈 + 깜빡임 (어두운 바탕) -->
<div style="background: #16172e; padding: 1.5rem">
  <h1 class="font-kku kku-look-neon" data-font="sebul" data-animate="flicker" data-size="clamp(32px, 10vw, 64px)">을지로 네온</h1>
</div>
<!-- 색동 물결: 고딕 + 색동 꾸밈 + 물결 -->
<font-kku font="gothic" class="kku-look-saekdong" animate="wave" size="48">한글날 잔치</font-kku>
<!-- 칠판 손글씨: 분필 + 기울기·들썩임 변주, 그릴 때마다 새로. 흰 분필이라 칠판색 바탕에 둔다 -->
<div style="background: #2b4a3b; padding: 1em">
  <font-kku font="chalk" seed="auto" jamo-seeds class="kku-vary-tilt kku-vary-bob kku-vary-width" size="48">가나다 시간표</font-kku>
</div>
<!-- 누를 때마다 다시 섞기 -->
<div style="background: #ffd7c2; padding: 1em">
  <font-kku font="sebul" class="kku-look-sticker kku-vary-tilt" seed="auto" jamo-seeds data-kku-fx="shuffle">스티커 한 장</font-kku>
</div>
```

| 축 | 고를 수 있는 것 | 확장(`data-addons`) |
|---|---|---|
| 꾸밈 `kku-look-` | `neon` 네온 · `sticker` 스티커 · `geumbak` 금박 · `glitch` 글리치 · `retro` 레트로 · `saekdong` 색동 · `riso` 리소 · `blueprint` 도면 · `outline` 외곽선 · `pastel` 파스텔 · `shadow` 입체 · `inju` 인주 (그림 자소 글꼴에서 `outline`은 옅은 속에 글자 테두리를 두르고, 속 빈 `neon`·`blueprint`는 관 색으로 채운다) | `looks` |
| 변주 `kku-vary-` | `tilt` 기울기 · `bob` 들썩임 · `weight` 굵기(그림 자소 글꼴을 뺀 글꼴) · `width` 너비 · `hue` 색조 · `ink` 농담 · `hoek` 벡터 자소의 획마다 흔들기 | `looks` |
| 움직임 `animate` | 글자: `rise` `fade` `stagger` `bounce` `wiggle` `drift` · 자모: `assemble` 자모 조립 · `drop` 받침 톡 · `wave` 물결 · `flicker` 깜빡임 · `cycle` 색 순환 · `shine` 반짝 · `scroll-assemble` 스크롤 조립 · `draw` 획순 그리기 | 자모 움직임만 `motion` |
| 상호작용 `data-kku-fx` | `type` 자모 단위 타자(`data-kku-phrases="첫 문장\|둘째 문장"`) · `scatter` 흩어졌다 모이기 · `magnet` 커서 자석 · `shuffle` 씨앗 섞기 | `fx` |

## 조합 요령

- **조합이 필요하면 조합한다.** "고딕인데 네온처럼", "도트 글자에 레트로 색", "붓글씨를 인주색으로"처럼 글꼴과 칠·움직임을 따로 말하면 꾸러미 글꼴을 찾지 말고 `font` + 꾸밈 `kku-look-*` + `animate`로 만든다. 꾸러미 글꼴은 그 칠이 그 글꼴에 맞을 때 쓰는 지름길이다 — `font="neon"`은 확장 없이 CSS 한 장이고 기기 한글 글꼴로 그린다. 같은 칠을 `class="kku-look-neon"`으로 글꼴을 비운 세벌식이나 `sebul`·`gothic`에 걸면 CSS 획(원소 재료)에 칠해 한글 글꼴이 없는 기기에서도 보인다.
- 꾸밈은 글꼴의 칠을 **바꾼다**(섞지 않는다). 그림 자소 글꼴(`pixel`·`chalk`·`pilgi`…)에서는 색과 글자 그림자(외곽선은 글자 테두리)만 바뀌고 획 질감은 남는다.
- 꾸밈마다 어울리는 바탕이 있다 — `neon`·`geumbak`·`glitch`는 어두운 바탕, `blueprint`는 파란 도면 바탕, `sticker`는 색 바탕, `riso`·`inju`는 종이색 바탕.
- 변주는 `jamo-seeds`로 켠다. `seed`를 생략해도 같은 자모·역할·순서에는 같은 값이 붙는다. `seed="7"`처럼 주면 다른 한 벌을 고정하고, `seed="auto"`면 그릴 때마다 다시 뽑는다.
- 변주가 잘 보이지 않으면 먼저 움직임을 뺀다. `wave`가 자모를 움직이는 동안에는 `bob`의 들썩임이 가려진다. 들썩인 위치를 그대로 두고 글자를 올리려면 `rise`를 쓴다. `cycle`이 도는 동안에는 인주의 빨강도 순환하는 색으로 바뀐다.
- `kku-vary-hoek`은 획마다 다르게 기울이는 변주다. 스크립트에 `data-fonts="sprite-system" data-jamo-sets="sprite-system" data-addons="looks"`를 주고, `font="sprite-system" jamo-set="sprite-system" class="kku-vary-hoek" seed="7" jamo-seeds`로 ‘봄’을 그린다. 원래 자소판 그림만 사용하면 획이 나뉘지 않는다. 자모마다 색과 농담을 바꿀 때는 `hue`·`ink`와 [씨앗 반응 글꼴](https://font.tty.link/lib/skill/styling.md)을 본다.
- `draw` 획순 그리기는 그림 자소 글꼴의 벡터 자소(`font="sprite-system" jamo-set="sprite-system"` 등)에서만 획 단위로 움직이고, 원소 획·그림 세트(`jamo-set="pilgi-box"` 등)에서는 자모 단위로 나타난다 — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md)의 획 깊이.
- 움직임은 사용자의 '동작 줄이기' 설정에서 저절로 꺼진다. 페이지가 세우려면 감싼 요소에 `data-kku-paused`를 준다(`motion` 확장, 스크롤 조립 제외).
- `animate`에는 이름 하나만 소문자로 적는다. 빠르기는 바탕 요소의 CSS로 바꾼다. `--kku-motion-duration: 3s`는 한 바퀴 길이다(`assemble`·`drop`·`wave`·`flicker`·`cycle`·`shine`). `--kku-motion-stagger: 100ms`는 글자 사이 시차다(`assemble`·`drop`·`shine`).
- 자모 움직임에서 `2027 새해!`의 숫자와 느낌표, `SALE`, `ㅋㅋㅋ`는 글자 하나가 한 덩이로 함께 움직인다. `drop`만 받침이 있는 글자가 아니면 가만히 서 있다. `flicker`는 낱말의 둘째 글자부터 세 글자마다 깜빡인다. 한 글자 낱말 ‘봄’에서는 0.1.7에서 움직임이 없고 0.1.8부터는 받침이 깜빡인다.
- `shine`은 짙은 글자에서 보인다. 어두운 바탕의 흰 글자에는 `--kku-shine-color: #ffb300`처럼 더 짙은 빛 색을 준다.
- `scroll-assemble`을 쓰는 페이지에는 `html, body { overflow-x: clip; }`를 준다. 흩어진 자모가 화면 밖으로 나가 휴대폰에서 페이지가 옆으로 밀리기 때문이다. `body`에만 주면 듣지 않는다.
- `cycle`·`shine`은 짧은 제목에만 건다. 보이는 동안 자모마다 색을 계속 다시 계산한다. 화면 밖에서는 런타임이 쉬게 한다.
- 흩기(`scatter`)와 섞기(`shuffle`)는 단추와 링크에 직접 걸어도 된다. `<summary>`에는 클래스를 붙이지 않으므로([setup.md](https://font.tty.link/lib/skill/setup.md)의 "두 가지 쓰는 법") 그 안에 넣은 `<font-kku>`에 건다. 제출·펼침·이동은 그대로 되고 효과가 함께 나온다(0.1.7까지는 키보드로 누르기가 막힌다). 단추나 `<summary>` 안에 폰꾸 요소를 넣어도 초점은 바깥 요소 하나에만 간다.

## 상호작용을 JS로 걸 때

`type`·`scatter`·`magnet`·`shuffle`을 직접 불렀으면 돌려받은 조종기의 `stop()`으로 멈춘다. 선언형으로 붙인 효과는 `FontKkuFx.unbind(영역)`로 뗀다. `replay`·`bind`·`unbind`는 요소 배열을 돌려준다. 문장을 자모 순서로 보여 주는 `typingFrames`와 [실제 키를 조합하는 입력기](no-hangul-device.md#입력과-타자-효과가-달라지는-순간)는 중간 글자가 다를 수 있다.

- 선언형 `data-kku-fx`는 저절로 붙는다. 0.1.8부터는 떼었다가 다시 붙인 요소에도 돌아온다. `type`은 `data-kku-phrases`로 문장을 지정했을 때만 돌아온다.
- 0.1.9 전용 태그에 `text` 속성을 두면 `FontKkuFx.replay(host)`가 그 원문을 다시 읽는다. 타자 효과가 남긴 글을 유지하려면 자식 글로 시작하거나 타자를 멈춘 뒤 `text`도 바꾼다.
- 타자(`type`)로 칠 문장이 줄을 넘기면 바탕 요소에 가장 긴 문장이 들어갈 `min-height`를 준다. 없으면 지우고 칠 때마다 아래 내용이 오르내린다.
- 문장을 되풀이해 치는 제목·단추·링크에는 고정된 `aria-label`을 준다. 타자는 낭독기가 읽는 글도 함께 바꾸므로, 없으면 이름이 `ㅊ`, `첫 무`처럼 조각으로 바뀐다.
- JS로 걸 때는 `data-addons`로 붙인 `font-kku-fx.js`가 늦게 실행되므로 `load` 뒤에 부른다.

```js
window.addEventListener("load", () => {
  FontKkuFx.type(document.querySelector("#hello"), ["첫 문장", "둘째 문장"]);
});
```

- scatter와 magnet을 함께 쓰면 활성 magnet이 우선한다. magnet을 멈추면 남아 있는 scatter 상태가 다시 적용되고, 마지막 효과를 멈추면 원래 inline 스타일과 `!important`가 복원된다. 두 효과의 이동량을 더하는 방식은 아니다.

### 같은 글씨로 도장 두 판 비교하기

**봄날** 도장을 누르면 자모가 흩어지고 다시 누르면 모인다. **다음 판**은 글자를 바꾸지 않고 색과 기울기, 들썩임을 바꾼다. **처음 판**을 누르면 처음 정한 7번 판으로 돌아온다. ㅂ과 ㄴ의 색이 같은지 확인한다.

<!-- example: seal -->
```html
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>봄날 도장</title>
<style>
  body { margin:1rem auto; padding:0 .75rem; text-align:center; line-height:1.6;
         word-break:keep-all; overflow-wrap:anywhere; background:#fffaf1; color:#382e2d }
  p { max-width:19em; margin:1em auto }
  .still { display:none }
  @media (prefers-reduced-motion:reduce) {
    .still { display:block }
    .move { display:none }
  }
  button { min-height:44px; padding:.5em .95em; font:inherit; cursor:pointer;
           color:#fff; background:#502b25; border:1px solid; border-radius:.5em }
  button:disabled { opacity:.65; cursor:default }
  button:focus-visible { outline:3px solid #237076; outline-offset:3px }
  #seal { color:#a23224; border:.06em solid; border-radius:.25em; background:#fff;
          padding:.75em; font-size:clamp(32px,14vw,64px) }
</style>
<link id="looks" rel="stylesheet" onload="this.dataset.ready = 'yes'"
      href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku-looks.min.css">
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js"
        data-fonts="sebul" data-addons="fx"></script>
<p class="move">도장을 누르면 자모가 흩어지고 다시 누르면 모입니다.</p>
<p class="still">동작 줄이기가 켜져 있습니다. 판을 바꿔 색을 비교하세요.</p>
<button type="button" id="seal" class="font-kku kku-vary-hue kku-vary-tilt kku-vary-bob"
        data-font="sebul" data-seed="7" data-jamo-seeds disabled>봄날</button>
<p>
  <button type="button" id="next" disabled>다음 판</button>
  <button type="button" id="first" disabled>처음 판</button>
</p>
<p role="status">글꼴과 효과를 불러오면 도장을 누를 수 있습니다.</p>
<script>
window.addEventListener("load", () => {
  const seal = document.querySelector("#seal");
  const next = document.querySelector("#next");
  const first = document.querySelector("#first");
  const note = document.querySelector('[role="status"]');
  const looks = document.querySelector("#looks").dataset.ready;
  if (!looks || !window.FontKkuFx || !window.FontKku?.fontInfo(seal)?.loaded) {
    seal.replaceWith(document.createTextNode("봄날"));
    note.textContent = "글꼴과 효과 파일을 확인하세요.";
    return;
  }
  seal.disabled = next.disabled = first.disabled = false;
  const parts = FontKkuFx.scatter(seal, { on: "click" });
  const ink = FontKkuFx.shuffle(seal, { on: null });
  function show() { note.textContent = "봄날 · " + ink.seed + "번 판"; }
  next.onclick = () => {
    parts.set(false);
    ink.reseed(String(Number(ink.seed) + 1));
    show();
  };
  first.onclick = () => { parts.set(false); ink.reset(); show(); };
  show();
});
</script>
</html>
```

- `scatter`는 도장 자체를 눌렀을 때만 열고 닫는다. 키보드로 도장에 초점을 두고 Enter나 스페이스를 누른다. 초점을 옮기면 다시 모인다. 동작 줄이기를 켜면 흩어지는 움직임은 생략한다.
- `shuffle`을 `on: null`로 연결해 도장을 누르는 일과 판을 바꾸는 일을 나눴다. `reseed("8")`은 같은 문구에 8번 판을 다시 그린다. `reset()`은 이 예제의 `data-seed="7"`을 되살린다.
- 두 효과를 모두 떼려면 `parts.stop()`과 `ink.stop()`을 부르고 페이지에서 연결한 두 단추의 `onclick`도 지운다. 0.1.7에서는 효과가 있는 단추에 양식 제출이나 페이지 이동을 함께 맡기지 않는다.

## 이름 있는 조합(테마)

`neon-sign` 고장 난 네온, `sticker-pack` 스티커 한 장, `glitch-shuffle` 글리치 섞기, `gold-invite` 붓 금박 초대장, `saekdong-wave` 색동 물결, `saekdong-magnet` 색동 자석, `blueprint-assemble` 도면 조립, `riso-zine` 리소 진, `outline-wiggle` 선 글자 흔들, `pastel-drop` 파스텔 받침 톡, `shadow-type` 입체 타자, `pixel-retro` 도트 오락실, `chalk-hand` 칠판 손글씨, `crayon-diary` 크레용 일기, `stamp-ink` 도장 농담, `stitch-saekdong` 색동 자수, `neon-dots` 도트 네온, `brush-stamp` 붓 인주, `hoek-note` 획순 공책, `pilgi-note` 필기 메모, `round-sticker` 둥근 스티커 …

테마 목록(글꼴·꾸밈·변주·움직임·상호작용·바탕)은 `https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/spec/themes.json`의 `themes`에 있다. 테마의 각 값을 위 속성과 클래스로 옮긴다. 획순 공책은 `fonts["sprite-system"].jamoSet`도 읽어 위의 획 흔들림 예에 `animate="draw"`를 더하고 `data-addons="looks motion"`으로 두 확장을 읽는다. 테마와 같이 매번 다르게 그리려면 `seed="auto"`로 바꾼다.
