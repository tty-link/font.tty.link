/* 섞기 화면과 파일 화면은 같은 규칙에서 폰꾸 디자인을 만든다.
 * 주소에는 사람이 정한 선택만 넣고 임의의 디자인·CSS·파일 경로는 받지 않는다. */
(function () {
  "use strict";
  const { check, oneOf, string } = window.KkuCreative;
  const keys = ["pilgi", "dunggeun", "butgeul"];
  const faces = Object.fromEntries(keys.map(id => [id, FontKkuFontNames.name(id)]));
  const jamo = Array.from({ length:51 }, (_, i) => String.fromCharCode(0x3131 + i));
  const roles = { initial:"첫소리", medial:"모음", final:"받침" };

  function normalize(data) {
    check(data && data.roles && data.pins);
    const result = {
      unit: oneOf(data.unit, ["jamo", "syllable"]),
      method: oneOf(data.method, ["fixed", "shuffle"]),
      seed: string(data.seed, 24),
      pool: keys,
      roles: {},
      pins: {}
    };
    if (data.pool !== undefined) {
      check(Array.isArray(data.pool) && data.pool.length > 0 && data.pool.length <= keys.length);
      result.pool = [...new Set(data.pool.map(id => oneOf(id, keys)))];
    }
    for (const role of Object.keys(roles)) result.roles[role] = oneOf(data.roles[role], keys);
    for (const unit of ["jamo", "syllable"]) {
      const pins = data.pins[unit];
      check(pins && typeof pins === "object" && !Array.isArray(pins) && Object.keys(pins).length <= 80,
        "고정한 항목을 80개 이내로 줄여 주세요.");
      const valid = unit === "jamo" ? /^[ㄱ-ㅎㅏ-ㅣ]$/u : /^[가-힣]$/u;
      result.pins[unit] = {};
      for (const [letter, face] of Object.entries(pins)) {
        check(valid.test(letter));
        result.pins[unit][letter] = oneOf(face, keys);
      }
    }
    return result;
  }

  // 글자마다 씨앗을 따로 쓰면 앞에 글을 덧붙여도 같은 글자의 모양이 바뀌지 않는다.
  function source(mix, letter) {
    const fixed = mix.pins[mix.unit][letter];
    if (fixed) return fixed;
    if (mix.method === "fixed") return mix.roles.initial;
    let hash = 2166136261;
    for (const ch of letter + "/" + mix.seed) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619);
    return mix.pool[(hash >>> 0) % mix.pool.length];
  }

  function design(mix) {
    check(mix.unit === "jamo", "글꼴 파일에는 자모별 규칙을 담을 수 있어요.");
    const sources = Object.fromEntries(keys.map(key => [key, { kind:"svg", assetSet:key + "-box" }]));
    const selected = mix.method === "shuffle" ? jamo : Object.keys(mix.pins.jamo);
    const profile = "sebul-cases-v1";
    return {
      version:"1.2",
      layout:{ profile, revision:FontKku.layoutProfiles[profile].revision },
      mode:"svg", sources, defaults:{ source:mix.roles.initial },
      roleSources:{ ...mix.roles },
      composition:"whole",
      rules:selected.map(letter => ({
        id:"letter-" + letter.codePointAt(0),
        match:{ jamo:letter },
        apply:{ source:source(mix, letter) }
      }))
    };
  }

  function register(mix) {
    const value = design(mix);
    FontKku.registerDesign("my-mix", value, { replace:true });
    return value;
  }

  window.KkuMix = Object.freeze({ faces, keys, roles, jamo, normalize, source, design, register });
})();
