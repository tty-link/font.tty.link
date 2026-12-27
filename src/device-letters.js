/* 같은 입력이 견본·독립 도구·웹 예제에서 같은 서체 순서와 배치를 쓰게 한다.
 * 서체 이름은 요청이다. 설치 목록을 조회하거나 실제 글리프의 출처로 간주하지 않는다. */
(function () {
  "use strict";

  const bases = {
    system: ["이 기기의 기본 글꼴", "system-ui"],
    malgun: ["맑은 고딕", '"Malgun Gothic"'],
    apple: ["Apple SD Gothic Neo", '"Apple SD Gothic Neo"'],
    noto: ["Noto Sans CJK KR", '"Noto Sans CJK KR"']
  };
  const layouts = {
    auto: ["세벌식", "모음이 아래인지 옆인지, 받침이 있는지에 따라 첫소리 자리가 달라져요."],
    gothic: ["네모꼴", "네모 고딕으로 글자 칸을 채워요. 모음마다 자음과 나누는 공간이 달라져요."],
    jikgyeol: ["직결식", "같은 역할의 자모는 자리를 지켜요. 글자에 따라 비는 곳도 생겨요."]
  };
  // 작업실의 자모별 가로 배율과 같은 단위다. 호환 자모로 그려져도 원문의 역할로 고른다.
  const roles = {
    initialB: ["첫소리 ㅂ", "choseong", "\u1107", "봄밤"],
    initialG: ["첫소리 ㄱ", "choseong", "\u1100", "가각 고곡"],
    medialA: ["모음 ㅏ", "jungseong", "\u1161", "가각 고곡"],
    finalG: ["받침 ㄱ", "jongseong", "\u11a8", "가각 고곡"],
    finalM: ["받침 ㅁ", "jongseong", "\u11b7", "마음 봄밤"]
  };
  const limit = 80;
  // 작업 파일 판 1의 단위는 코드 포인트다. UTF-16 두 칸을 쓰는 글자도 하나로 센다.
  function titleIssue(text) {
    if (/[\u0000-\u001f\u007f\ud800-\udfff]/u.test(text)) return "제목의 제어 문자를 지워 주세요.";
    if (Array.from(text).length > limit) return "제목을 " + limit + "자 이내로 줄여 주세요. 분해한 한글은 자모마다 한 자로 세요.";
    return "";
  }
  function create(text = "봄밤") {
    const edits = Object.fromEntries(Object.keys(roles).map(key => [key, 1]));
    return {v:1, text, family:"system", layout:"auto", edits};
  }
  function read(value) {
    function require(condition) {
      if (!condition) throw new TypeError("기기 글꼴 도구에서 만든 링크나 작업 파일인지 확인해 주세요.");
    }
    require(value && value.v === 1 && typeof value.text === "string" && !titleIssue(value.text));
    require(typeof value.family === "string" && Object.hasOwn(bases, value.family) &&
      typeof value.layout === "string" && Object.hasOwn(layouts, value.layout));
    const item = create(value.text);
    item.family = value.family;
    item.layout = value.layout;
    require(value.edits && typeof value.edits === "object" &&
      Object.keys(value.edits).every(key => Object.hasOwn(roles, key)));
    for (const key of Object.keys(roles)) {
      // 모음 조정이 없던 작업은 ㅏ를 원래 너비로 연다.
      if (key === "medialA" && !Object.hasOwn(value.edits, key)) continue;
      const ratio = value.edits[key];
      require(Number.isFinite(ratio) && ratio >= .75 && ratio <= 1.2 && Math.round(ratio * 100) / 100 === ratio);
      item.edits[key] = ratio;
    }
    return item;
  }
  function selector(key) {
    const [, part, jamo] = roles[key];
    return '[part~="' + part + '"][data-jamo="' + jamo + '"]';
  }
  // 작업실에서 선택한 요청 이름과 같은 대체 순서를 쓴다.
  function stack(family) {
    return bases[family][1] + ', "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif';
  }

  function paint(host, item) {
    const text = item.text || " ";
    const layout = item.layout === "auto" ? "" : item.layout;
    const layoutChanged = (host.dataset.font || "") !== layout;
    const refresh = host.dataset.source !== text || layoutChanged || host.dataset.baseFamily !== item.family;
    if (layoutChanged) {
      if (layout) host.dataset.font = layout;
      else delete host.dataset.font;
      if (layout === "gothic") host.style.setProperty("--fy-layout", "square-context-v1");
      else host.style.removeProperty("--fy-layout");
    }
    if (host.dataset.baseFamily !== item.family) {
      host.dataset.baseFamily = item.family;
      host.style.setProperty("--fy-face", "device");
      host.style.setProperty("--fy-font-family", stack(item.family));
    }
    for (const [key, ratio] of Object.entries(item.edits)) {
      if (ratio !== 1) host.style.setProperty("--df-" + key, ratio);
      else host.style.removeProperty("--df-" + key);
    }
    if (!host.classList.contains("font-kku")) {
      host.dataset.size = "1em";
      host.dataset.wrapUnit = "glyph";
      host.textContent = text;
      if (window.FontKku) {
        host.classList.add("font-kku");
        FontKku.upgrade(host);
      }
    } else if (refresh) {
      FontKku.refresh(host, {text});
    }
  }

  function label(item) {
    return bases[item.family][0] + (item.family === "system" ? "" : " 우선");
  }
  function options(select) {
    for (const family of Object.keys(bases)) select.add(new Option(label({family}), family));
  }

  window.DeviceLetters = Object.freeze({bases, layouts, roles, limit, titleIssue, create, read, selector, stack, paint, label, options});
})();
