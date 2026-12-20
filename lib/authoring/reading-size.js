/* ADR-044. 코어의 기본 출력과 서체 배정에는 관여하지 않는다.
 * 편집 파일, 화면 검수, 내보낸 웹페이지가 같은 크기와 보정표를 해석한다. */
(function (global, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) { module.exports = factory(); }
  else { global.FontKkuReading = factory(); }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const defaults = Object.freeze({
    profile: "hangul", revision: 1, mode: "auto",
    strength: 100, identity: 0, variants: true, gaps: true, snap: false
  });
  const anchors = [12, 14, 16, 24, 48];

  function check(ok, message) {
    if (!ok) { throw new TypeError("폰꾸 크기별 보정 — " + message); }
  }

  // null은 기존 표시 경로다. 새 보정의 기본 설정({})과 구별한다.
  function normalize(input) {
    if (input == null) { return null; }
    check(typeof input === "object" && !Array.isArray(input), "설정은 객체로 입력하세요.");
    const base = Object.getPrototypeOf(input);
    check(base === null || (Object.getPrototypeOf(base) === null && Object.hasOwn(base, "constructor")),
      "일반 설정 객체를 입력하세요.");
    const s = { ...defaults };
    for (const key of Reflect.ownKeys(input)) {
      const field = Object.getOwnPropertyDescriptor(input, key);
      check(Object.hasOwn(defaults, key) && field.enumerable && Object.hasOwn(field, "value"),
        "알 수 없는 보정 항목입니다.");
      s[key] = field.value;
    }
    check(typeof s.profile === "string" && /^[a-z][a-z0-9-]{0,47}$/.test(s.profile),
      "보정표 이름을 확인하세요.");
    check(Number.isSafeInteger(s.revision) && s.revision > 0, "보정표 판을 확인하세요.");
    check(["auto", "text", "display"].includes(s.mode), "자동, 본문, 제목 가운데 고르세요.");
    for (const n of [s.strength, s.identity]) {
      check(Number.isInteger(n) && n >= 0 && n <= 100, "보정 강도와 개성 유지는 0부터 100 사이의 정수입니다.");
    }
    for (const flag of [s.variants, s.gaps, s.snap]) {
      check(typeof flag === "boolean", "전용 자모, 틈, 화소 정렬의 선택을 확인하세요.");
    }
    return s;
  }

  // 다른 판을 읽은 경우 요청을 보존하되 현재 판으로 임의 대체하지 않는다.
  function available(s) {
    return !!s && s.profile === defaults.profile && s.revision === defaults.revision;
  }

  function interpolate(size, values) {
    check(Number.isFinite(size) && size > 0, "표시 크기를 확인하세요.");
    check(Array.isArray(values) && values.length === anchors.length &&
      anchors.every((_, i) => Number.isFinite(values[i])), "기준 크기마다 유한한 값을 정하세요.");
    if (size <= anchors[0]) { return values[0]; }
    for (let i = 1; i < anchors.length; i++) {
      if (size <= anchors[i]) {
        const t = (size - anchors[i - 1]) / (anchors[i] - anchors[i - 1]);
        return values[i - 1] * (1 - t) + values[i] * t;
      }
    }
    return values[values.length - 1];
  }

  // 실제 표시 크기(CSS px)와 쓰임을 따로 해석한다. 화면 배율은 표의 입력이 아니다.
  // small과 micro는 공간과 획을 보정할 비중, body는 장식과 리듬을 줄일 비중이다.
  function resolve(size, input) {
    const reading = normalize(input);
    const small = interpolate(size, [1, 1, 1, .5, 0]);
    const micro = interpolate(size, [1, .5, 0, 0, 0]);
    const known = available(reading);
    const amount = known ? reading.strength / 100 : 0;
    const body = !known || reading.mode === "display" ? 0 : reading.mode === "text" ? 1 : small;
    const expression = amount ? amount * (1 - reading.identity / 100) : 0;
    return { size, reading, available: known, active: amount > 0, body, amount, expression, small, micro };
  }

  return Object.freeze({ defaults, normalize, available, interpolate, resolve });
});
