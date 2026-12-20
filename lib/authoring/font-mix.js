/* 자모별 서체 배정. 기기에서 실제로 고른 폰트와 글자 그리기는 표시 쪽에서 맡는다. */
(function (global, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) { module.exports = factory(); }
  else { global.FontKkuMix = factory(); }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const fonts = Object.freeze([
    ["base", "Noto Sans KR"], ["book", "고운바탕"], ["pen", "개구체"],
    ["block", "검은고딕"], ["soft", "주아체"], ["note", "나눔펜"],
    ["system", "기기 기본"], ["malgun", "맑은 고딕"], ["apple", "Apple SD 고딕"], ["serif", "기기 명조"]
  ].map(([id, name]) => Object.freeze({ id, name })));

  const presets = Object.freeze([
    ["shout", "solo", "함성", "첫소리를 굵고 크게 키우고 받침은 작게 모읍니다.", "공연 포스터", "우리의 목소리"],
    ["plinth", "solo", "주춧돌", "가벼운 첫소리를 넓고 묵직한 받침이 떠받칩니다.", "책 표지", "단단한 마음"],
    ["pinwheel", "solo", "바람개비", "모음을 굵게 세우고 첫소리와 받침을 서로 다른 쪽으로 기울입니다.", "놀이 안내장", "빙글빙글 바람개비"],
    ["shadow", "solo", "긴그림자", "세로 모음을 길게 내려 글자가 아래로 흐릅니다.", "야간 공연", "밤의 산책"],
    ["nest", "solo", "둥지", "작은 첫소리를 넓은 모음과 받침이 감쌉니다.", "가족 소식지", "다정한 우리 집"],
    ["sprout", "solo", "콩나물", "첫소리는 동그랗고 크게, 모음은 길고 가늘게 그립니다.", "어린이 책", "쑥쑥 자라요"],
    ["ridge", "solo", "산등성이", "발을 맞춘 글자 위로 첫소리가 다섯 박자마다 봉우리를 만듭니다.", "산책 지도", "고개 너머 봄날"],
    ["tower", "solo", "활자탑", "자모를 수직으로 쌓아 폭이 좁고 긴 글자를 만듭니다.", "세로 간판", "오래된 책방"],
    ["kite", "solo", "연날리기", "살짝 기울어진 첫소리를 작은 받침이 따라갑니다.", "봄 소풍", "하늘 높이 둥실"],
    ["ripple", "solo", "잔물결", "자모와 글자의 높낮이를 물결처럼 부드럽게 흔듭니다.", "시 제목", "물빛 따라 살랑살랑"],
    ["ink", "rule", "먹과 활자", "첫소리는 검은고딕, 모음은 고운바탕, 받침은 Noto Sans KR로 씁니다.", "문학 잡지", "달빛과 종이"],
    ["round", "rule", "동그라미 편지", "Noto Sans KR 사이에서 ㅇ·ㅎ·ㅁ만 개구체로 씁니다.", "엽서", "엄마의 마음"],
    ["twins", "rule", "짝꿍", "주아체 사이에서 첫소리 쌍자음의 왼쪽은 검은고딕, 오른쪽은 개구체로 씁니다.", "빵집 간판", "꼭꼭 숨은 짝꿍"],
    ["ruler", "rule", "붓과 자", "나눔펜으로 쓴 자음 곁에 반듯한 검은고딕 모음을 세웁니다.", "전시 제목", "봄빛 그리기"],
    ["era", "rule", "옛날과 오늘", "고운바탕 첫소리에 Noto Sans KR 모음과 받침을 붙입니다.", "문화 소식지", "한옥의 하루"],
    ["whisper", "rule", "속삭임", "가늘게 쓴 Noto Sans KR 아래에 나눔펜 받침을 살짝 기울여 놓습니다.", "쪽지", "오늘 밤 우리"],
    ["curves", "rule", "둥근모난", "둥근 획이 있는 자모는 주아체, 나머지는 검은고딕으로 씁니다.", "가게 이름", "둥근 달 네모난 창"],
    ["lottery", "draw", "제비뽑기", "자모마다 한 번 뽑아 같은 자모가 나올 때마다 다시 씁니다.", "행사 제목", "우리 마을 잔치"],
    ["candy", "draw", "별사탕", "음절마다 한 자리만 골라 다른 서체로 꾸밉니다.", "꾸밈 문구", "반짝이는 오늘"],
    ["collage", "draw", "오려붙이기", "첫소리와 모음, 받침을 나올 때마다 따로 뽑습니다.", "축제 포스터", "여름밤 대축제"],
    ["fickle", "draw", "변덕쟁이", "같은 자모가 다시 나오면 앞서 쓴 서체를 바꿉니다.", "말놀이", "가가가 나나나"],
    ["genes", "draw", "유전인자", "두 부모 서체의 특징을 자모별로 물려받습니다.", "가족 이름표", "나를 닮은 너"],
    ["weather", "draw", "날씨", "문장 앞에서 뒤로 갈수록 다음 서체가 나올 확률이 높아집니다.", "노랫말", "비가 그치고 해가 뜨면"],
    ["horizon", "solo", "수평선", "가로획을 길게 펴고 글자의 높이를 낮춰 넓은 띠를 만듭니다.", "가로 간판", "바다 건너"],
    ["rush", "solo", "질주", "굵은 기둥을 한 방향으로 기울이고 가로획은 수평으로 맞춥니다.", "경기 포스터", "끝까지 달려"],
    ["lead", "rule", "첫머리", "한글이 시작될 때마다 검은고딕 자음과 고운바탕 모음을 크게 쓰고, 뒤는 고운바탕과 Noto Sans KR로 잇습니다.", "책의 장 제목", "그날의 작은 약속"],
    ["stepping", "draw", "징검다리", "음절마다 자음과 모음에 쓸 서체를 하나씩 다르게 뽑아 높은 돌과 낮은 돌을 번갈아 놓습니다.", "책방 행사", "건너 건너 만난 우리"]
  ].map(([id, group, name, description, use, sample]) => Object.freeze({ id, group, name, description, use, sample })));

  const palettes = Object.freeze([
    ["차분한 활자", "base", "book"], ["둥근 고딕", "base", "soft"], ["손편지", "pen", "note"]
  ].map(([name, ...ids]) => Object.freeze({ name, ids: Object.freeze(ids) })));

  const defaults = {
    edition: 2, preset: "shout", family: "base", palette: ["base", "book", "pen", "block", "soft", "note"],
    parents: ["base", "pen"], seed: 27, intensity: "normal", protect: true, locks: {}, rolls: {}
  };
  const roles = ["initial", "medial", "final"];
  const targets = new Set(roles.concat(Array.from({ length: 51 }, (_, i) => String.fromCharCode(0x3131 + i))));
  const fontIds = new Set(fonts.map(font => font.id));

  function check(ok, message) {
    if (!ok) { throw new TypeError("폰꾸 서체 조합 — " + message); }
  }

  function record(obj, validKey) {
    check(obj && typeof obj === "object" && !Array.isArray(obj), "설정은 객체로 입력하세요.");
    const prototype = Object.getPrototypeOf(obj);
    check(prototype === null || (Object.getPrototypeOf(prototype) === null &&
      Object.prototype.hasOwnProperty.call(prototype, "constructor")), "설정은 일반 객체로 입력하세요.");
    for (const key of Reflect.ownKeys(obj)) {
      const desc = Object.getOwnPropertyDescriptor(obj, key);
      check(validKey(key) && desc.enumerable && "value" in desc, "설정의 항목 이름과 값을 확인하세요.");
    }
  }

  function fontList(ids, limit) {
    const message = limit === 2 ? "서로 다른 두 부모 서체를 고르세요." :
      "목록에서 서로 다른 서체를 두 가지부터 여섯 가지까지 고르세요.";
    check(Array.isArray(ids) && ids.length >= 2 && ids.length <= limit &&
      Reflect.ownKeys(ids).length === ids.length + 1, message);
    const copy = [];
    for (let i = 0; i < ids.length; i++) {
      const field = Object.getOwnPropertyDescriptor(ids, i);
      check(field && fontIds.has(field.value) && !copy.includes(field.value), message);
      copy.push(field.value);
    }
    return copy;
  }

  function checkCount(n) {
    check(Number.isInteger(n) && n >= 1 && n <= 9999, "조합 번호와 다시 뽑은 횟수는 1부터 9999까지의 정수로 입력하세요.");
  }

  function normalize(options = {}) {
    record(options, key => Object.prototype.hasOwnProperty.call(defaults, key));
    const s = { ...defaults, ...options };
    check(s.edition === 1 || s.edition === 2, "조합의 판을 확인하세요.");
    const index = presets.findIndex(p => p.id === s.preset);
    check(index >= 0 && (s.edition !== 1 || index < 23), "조합을 목록에서 고르세요.");
    check(fontIds.has(s.family), "서체를 목록에서 고르세요.");
    s.palette = fontList(s.palette, 6);
    s.parents = fontList(s.parents, 2);
    checkCount(s.seed);
    check(["soft", "normal", "bold"].includes(s.intensity), "혼합 강도를 확인하세요.");
    check(typeof s.protect === "boolean", "보호 여부를 확인하세요.");
    record(s.locks, key => targets.has(key));
    record(s.rolls, key => targets.has(key));
    Object.values(s.locks).forEach(id => check(fontIds.has(id), "잠글 서체를 목록에서 고르세요."));
    Object.values(s.rolls).forEach(checkCount);
    s.locks = { ...s.locks };
    s.rolls = { ...s.rolls };
    return s;
  }

  function lock(options, key, source) {
    const s = normalize(options);
    check(targets.has(key), "잠글 자모나 역할을 고르세요.");
    check(source === null || fontIds.has(source), "잠글 서체를 목록에서 고르세요.");
    if (source === null) { delete s.locks[key]; }
    else { s.locks[key] = source; }
    return s;
  }

  function reroll(options, target) {
    const s = normalize(options);
    if (target === "all") {
      s.seed = s.seed % 9999 + 1;
      s.rolls = {};
    } else {
      check(targets.has(target), "다시 뽑을 자모나 역할을 고르세요.");
      s.rolls[target] = (s.rolls[target] || 0) % 9999 + 1;
    }
    return s;
  }

  /* 동봉한 서체의 기본 요청 굵기에서 관찰한 값. ㅏ 위에서 1/4 지점의 세로획(1/1000em),
   * ㅁ 잉크 너비/높이(%), ㅇ 안쪽/바깥 윤곽 면적(%). 기기 서체의 실제 모양은 알 수 없다. */
  const samples = {
    base: [119, 120, 37], book: [94, 130, 43], pen: [96, 107, 11],
    block: [186, 94, 28], soft: [130, 136, 28], note: [68, 98, 15]
  };
  const gaps = [30, 20, 10];

  function compatibility(a, b) {
    check(fontIds.has(a) && fontIds.has(b), "비교할 서체를 목록에서 고르세요.");
    if (!samples[a] || !samples[b]) {
      return { level: "unknown", note: "기기에 따라 실제 서체가 달라 미리 비교할 수 없습니다." };
    }
    const delta = gaps.map((gap, i) => Math.abs(samples[a][i] - samples[b][i]) / gap);
    const gap = Math.max(...delta);
    if (gap <= 1) {
      return { level: "near", note: "견본의 ㅏ 획 굵기와 ㅁ 비례, ㅇ 속공간이 비슷합니다." };
    }
    const feature = ["ㅏ 획 굵기", "ㅁ 가로세로 비율", "ㅇ 속공간"][delta.indexOf(gap)];
    return { level: "contrast", note: "견본에서 " + feature + " 차이가 두드러집니다." };
  }

  const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  const finals = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
  const doubles = "ㄲㄸㅃㅆㅉ";

  function decompose(offset) {
    const letters = [initials[Math.floor(offset / 588)], String.fromCharCode(0x314F + Math.floor(offset / 28) % 21)];
    if (offset % 28) { letters.push(finals[offset % 28]); }
    return letters;
  }

  function fixed(s, part, head) {
    const { role, jamo } = part;
    switch (s.preset) {
      case "ink": return { initial: "block", medial: "book", final: "base" }[role];
      case "round": return "ㅇㅎㅁ".includes(jamo) ? "pen" : "base";
      case "twins":
        if (role === "initial" && doubles.includes(jamo)) { part.pair = ["block", "pen"]; }
        return "soft";
      case "ruler": return role === "medial" ? "block" : "note";
      case "era": return role === "initial" ? "book" : "base";
      case "whisper": return role === "final" ? "note" : "base";
      case "curves": return "ㅇㅎㄶㅀ".includes(jamo) ? "soft" : "block";
      case "lead":
        if (head) { return role === "medial" ? "book" : "block"; }
        return role === "initial" ? "book" : "base";
    }
  }

  /* 시안과 같은 번호·자리에서 같은 정수를 만든다. 다른 자리의 잠금이나
   * 추첨 횟수에 따라 소비할 난수 개수가 바뀌지 않도록 자리마다 따로 뽑는다. */
  function draw(seed, salt) {
    let x = (seed + Math.imul(salt + 347, 2654435761)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 2246822507);
    x = Math.imul(x ^ (x >>> 13), 3266489909);
    return (x ^ (x >>> 16)) >>> 0;
  }

  function choose(state, salt, ids, originalLottery) {
    const { s, preferred } = state;
    const n = draw(s.seed, salt);
    if (preferred && draw(s.seed, salt + 1e6) % 4 !== 0) {
      const anchor = s.palette[0];
      if (s.intensity === "soft" && ids.includes(anchor) && n >= 0x80000000) { return anchor; }
      const eligible = ids.filter(id => preferred.has(id));
      if (eligible.length) { return eligible[n % eligible.length]; }
      /* 기기 서체만 고른 경우에도 첫 서체에 두는 무게는 조절할 수 있다. */
      if (ids.includes(anchor) && ids.length > 1) {
        if (s.intensity === "soft") { return anchor; }
        const accents = ids.filter(id => id !== anchor);
        return accents[n % accents.length];
      }
    }
    if (originalLottery) {
      /* 원안의 다섯 서체 순서를 유지하고 나눔펜에 여섯 자리 중 하나를 준다. */
      return n % 6 === 0 ? "note" : ["base", "pen", "book", "soft", "block"][n % 5];
    }
    return ids[n % ids.length];
  }

  function inheritance(s, parts, index) {
    /* 첫소리의 부모가 정해지면 모음은 다른 부모를 따른다. 받침은 따로 물려받는다. */
    const letter = parts[index === 2 ? 2 : 0].jamo;
    const threshold = { soft: 3, normal: 2, bold: 1 }[s.intensity];
    const parent = draw(s.seed, letter.charCodeAt(0)) % 4 < threshold ? 0 : 1;
    return s.parents[index === 1 ? 1 - parent : parent];
  }

  function weather(state, position, salt) {
    const { s, count } = state;
    if (count === 1) { return choose(state, salt, s.palette); }
    const t = position / (count - 1);
    const progress = s.intensity === "soft" ? t * t : s.intensity === "bold" ? 1 - (1 - t) ** 2 : t;
    const last = s.palette.length - 1;
    const center = last * progress;
    /* 글자 수와 서체 수가 같아도 가운데 음절에서는 이웃 서체가 섞이게 한다.
     * 양 끝으로 갈수록 흔들림을 줄여 첫 서체와 마지막 서체는 지킨다. */
    const spread = Math.min(0.5, center, last - center);
    const phase = center + (draw(s.seed, salt + 2e6) / 2147483648 - 1) * spread;
    const first = Math.floor(phase);
    const next = draw(s.seed, salt) / 4294967296 < phase - first;
    return s.palette[first + Number(next)];
  }

  /* 겹쳐 쓰는 좁은 자리에서 극단적인 획과 좁은 속공간을 피한다. 팔레트 밖의
   * 서체를 끌어오거나 사용자가 지정한 잠금·두 부모·별사탕의 한 자리 약속을 깨지 않는다. */
  const dense = doubles + "ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄㅘㅙㅚㅝㅞㅟㅢ";
  function crowded(id) {
    const sample = samples[id];
    return sample && (sample[0] < 75 || sample[0] > 170 || sample[2] < 16);
  }

  function fickle(state, part, steps) {
    const { s, cycles } = state;
    const key = part.jamo;
    const shared = state.usage.get(key) === "shared";
    if (!cycles.has(key)) {
      const order = [];
      const remaining = s.palette.slice();
      while (remaining.length) {
        const id = choose(state, key.charCodeAt(0) * 10 + order.length, remaining);
        order.push(id);
        remaining.splice(remaining.indexOf(id), 1);
      }
      /* ‘맘’의 두 ㅁ처럼 역할을 오가는 자모는 홀수·짝수 차례의 서체를 나눈다.
       * 한 역할만 다시 뽑을 때 두 칸씩 돌면 이웃과 겹치거나 반대쪽까지 바뀌지 않는다. */
      if (shared && order.length % 2) { order.push(order[1]); }
      const adjusted = order.slice();
      if (s.protect && dense.includes(key)) {
        const n = order.length;
        order.forEach((id, i) => {
          if (!crowded(id)) { return; }
          const before = adjusted[(i + n - 1) % n], after = adjusted[(i + 1) % n];
          adjusted[i] = order.find((alt, j) => (!shared || i % 2 === j % 2) &&
            alt !== before && alt !== after && samples[alt] && !crowded(alt)) || id;
        });
      }
      cycles.set(key, { order, adjusted, cursor: 0 });
    }
    const cycle = cycles.get(key);
    if (shared) { steps += s.rolls[part.role] || 0; }
    const i = (cycle.cursor++ + steps) % cycle.order.length;
    if (cycle.order[i] !== cycle.adjusted[i]) { part.protected = true; }
    return cycle.adjusted[i];
  }

  function drawPart(state, position, parts, index) {
    const { s, original } = state;
    const part = parts[index];
    const { jamo, role } = part;
    let ids = s.palette;
    const pos = 1400 + position * 13;
    const salt = 9000 + pos + index;
    const steps = (s.rolls[role] || 0) + (s.rolls[jamo] || 0);
    let pick;
    switch (s.preset) {
      case "lottery":
        pick = choose(state, 100 + jamo.charCodeAt(0) - 0x3131, ids, original);
        break;
      case "candy": {
        /* 서체가 둘뿐이어도 강도를 바꿀 수 있도록 첫소리와 끝자리의 확률을 조절한다. */
        const weighted = s.intensity !== "normal" && draw(s.seed, pos + 1) % 2 === 0;
        const accent = weighted ? (s.intensity === "soft" ? parts.length - 1 : 0) : draw(s.seed, pos) % parts.length;
        if (accent !== index) { return ids[0]; }
        ids = original ? ["pen", "book", "note"] : ids.slice(1);
        pick = choose(state, pos + 2, ids);
        break;
      }
      case "collage":
        pick = choose(state, salt, ids);
        break;
      case "fickle":
        return fickle(state, part, steps);
      case "genes":
        ids = s.parents;
        pick = inheritance(s, parts, index);
        break;
      case "weather":
        pick = weather(state, position, salt);
        break;
      case "stepping": {
        // 두 추첨을 먼저 끝낸다. 낱자 잠금·다시 뽑기·겹친 자리 보호는 해당 자리만 덮는다.
        const consonant = choose(state, pos, ids);
        pick = index === 1 ? choose(state, pos + 1, ids.filter(id => id !== consonant)) : consonant;
        break;
      }
    }
    if (steps) { pick = ids[(ids.indexOf(pick) + steps) % ids.length]; }
    if (s.protect && dense.includes(jamo) && crowded(pick)) {
      const alternative = ids.find(id => samples[id] && !crowded(id));
      if (alternative) {
        part.protected = true;
        return alternative;
      }
    }
    return pick;
  }

  function plan(text, options) {
    check(typeof text === "string", "글을 문자열로 입력하세요.");
    const s = normalize(options);
    const group = presets.find(p => p.id === s.preset).group;
    const original = s.palette.length === defaults.palette.length && s.palette.every((id, i) => id === defaults.palette[i]);
    const normalized = text.normalize("NFC");
    const state = { s, original, cycles: new Map(), usage: new Map(), count: 0 };
    if (group === "draw" && s.intensity !== "normal") {
      const level = s.intensity === "soft" ? "near" : "contrast";
      state.preferred = new Set(s.palette.filter(id => compatibility(s.palette[0], id).level === level));
    }
    const glyphs = Array.from(normalized, ch => {
      const offset = ch.codePointAt(0) - 0xAC00;
      if (offset < 0 || offset >= 11172) { return { text: ch, parts: [] }; }
      state.count++;
      const parts = decompose(offset).map((jamo, index) => {
        const role = roles[index];
        if (s.preset === "fickle") {
          const seen = state.usage.get(jamo);
          state.usage.set(jamo, seen && seen !== role ? "shared" : role);
        }
        return { role, jamo };
      });
      return { text: ch, parts };
    });
    let position = 0, first = true;
    for (const glyph of glyphs) {
      const { parts } = glyph;
      if (!parts.length) { first = true; continue; }
      if (s.preset === "lead" && first) { glyph.head = true; }
      first = false;
      parts.forEach((part, index) => {
        const locked = s.locks[part.jamo] || s.locks[part.role];
        if (group === "solo") { part.source = s.family; }
        else if (group === "rule") { part.source = locked || fixed(s, part, glyph.head); }
        else {
          const chosen = drawPart(state, position, parts, index);
          part.source = locked || chosen;
          if (locked) { delete part.protected; }
        }
      });
      position++;
    }
    return { settings: s, text: normalized, glyphs };
  }

  return Object.freeze({ fonts, presets, palettes, normalize, lock, reroll, compatibility, plan });
});
