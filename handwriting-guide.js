/* 손글씨 도구 전용. 자모의 조립 방법은 공개 planJamo에 묻고, 후보 한 칸이
 * 들어갈 자리만 한글 음절 순서에 맞춰 센다. 실제 획이나 입력 문장은 등록하지 않는다. */
(function (K, frequency) {
  "use strict";

  const stages = K.authoringProgress([]).stages;
  const basic = stages.find(stage => stage.stage === "basic24").missing;
  const common = stages.find(stage => stage.stage === "full40").missing;
  const initials = common.slice(0, 19);
  const vowels = common.slice(19);
  const finals = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];
  const simple = window.HandwritingPad.simple;
  const roles = [
    ...initials.map(j => "초" + j), ...vowels, ...finals.slice(1).map(j => "종" + j),
  ];
  const total = Object.values(frequency).reduce((sum, n) => sum + n, 0);
  const isLetter = key => /^[가-힣]$/.test(key);
  const at = (a, v, z = 0) => String.fromCharCode(0xac00 + (a * 21 + v) * 28 + z);
  const index = key => key.charCodeAt(0) - 0xac00;
  const group = key => key.length === 2 ? "role" : isLetter(key) ? "letter" : simple.includes(key) ? "simple" : "common";

  // '초'와 '종' 한 글자는 각각 통째로 그린 음절이다. 중성은 공통 모음과 한 칸을 쓴다.
  function ids(key) {
    if (key.length === 1) return [key];
    return key[0] === "초" ? [key[1] + "@cho", key[1] + "@bar"] : [key[1] + "@jong"];
  }
  function source(id) {
    if (!id.includes("@")) return id;
    return (id.endsWith("@jong") ? "종" : "초") + id[0];
  }
  function label(key, mode) {
    if (key.length === 2) return (key[0] === "초" ? "초성 " : "종성 ") + key[1];
    return (mode === "role" && vowels.includes(key) ? "중성 " : "") + key;
  }

  const contexts = [
    ...initials.map(j => [j, "initial", "cho"]),
    ...initials.map(j => [j, "initial", "bar"]),
    ...vowels.map(j => [j, "medial", ""]),
    ...finals.slice(1).map(j => [j, "final", "jong"]),
  ];
  const overBar = vowels.map((_, v) => K.decomposeGlyph(at(0, v)).topology.jungLayout !== "right");
  const letters = Array.from({ length: 11172 }, (_, i) => {
    const a = Math.floor(i / 588);
    const v = Math.floor(i / 28) % 21;
    const z = i % 28;
    const key = at(a, v, z);
    return {
      key, a, v, z, head: at(a, v), weight: frequency[key] || 0,
      first: a + (overBar[v] ? 19 : 0), middle: 38 + v, end: z ? 58 + z : -1,
    };
  });
  const get = key => letters[index(key)];
  const open = letters.filter(letter => !letter.z);
  const closed = letters.filter(letter => letter.z);
  const placeholder = { box: [5, 5, 95, 95], shapes: ["M10 10L90 90"] };

  function plan(keys) {
    const cells = {};
    for (const key of keys) {
      if (!isLetter(key)) for (const id of ids(key)) cells[id] = placeholder;
    }
    K.registerJamo("pen-measure", cells, { frame: "box", stroke: 10 });
    return contexts.map(([j, role, context]) => {
      const options = {
        set: "pen-measure", role, context, composition: "whole",
        layout: context === "bar" ? "bottom" : "right",
      };
      return [...new Set(K.planJamo(j, options).items.map(part => source(part.drawing || part.alias || "")))];
    });
  }

  // 같은 칸에 획을 덧그리거나 문장을 고칠 때는 후보의 적용 범위를 다시 계산하지 않는다.
  let previous;
  function forPen(pen) {
    const keys = Object.keys(pen.cells);
    const signature = keys.join(" ") + ":" + pen.reuse.join(" ");
    if (previous?.signature === signature) return previous;
    const drawn = new Set(keys);
    const reused = new Set(pen.reuse);
    const jamo = keys.filter(key => !isLetter(key));
    const table = plan(jamo);
    const refined = table.map(parts => parts.some(key => !["ㅡ", "ㅇ", "ㅣ", "ㆍ"].includes(key)));
    const scores = new Map();
    const seenA = new Set();
    const seenV = new Set();
    for (const letter of open) {
      if (drawn.has(letter.key)) {
        seenA.add(letter.a);
        seenV.add(letter.v);
      }
    }

    // 한 글자를 고르면 이산적인 자리별 출처와 공통 자모·조립에 쓰인 재료를 모두 알려 준다.
    function parts(char) {
      if (!isLetter(char)) return [];
      if (drawn.has(char)) return [{ key: char, sources: [char] }];
      const { a, v, z, head, first, middle, end } = get(char);
      const list = reused.has(head)
        ? [{ key: head, sources: [head] }]
        : [
            { key: "초" + initials[a], sources: table[first] },
            { key: vowels[v], sources: table[middle] },
          ];
      if (z) list.push({ key: "종" + finals[z], sources: table[end] });
      return list;
    }

    function uses(char, key) {
      return parts(char).some(part => part.sources.includes(key));
    }

    function score(key, withFinal) {
      const cacheKey = key + (withFinal ? "+" : "");
      if (scores.has(cacheKey)) return scores.get(cacheKey);
      let count = 0;
      let mass = 0;
      let newMass = 0;
      let diversity = 1;
      let example = "";
      let most = -1;
      let affects;
      let rows;

      if (isLetter(key)) {
        const target = get(key);
        const extend = withFinal && !target.z;
        affects = char => extend ? get(char).head === key && !drawn.has(char) : char === key;
        rows = extend ? letters.slice(index(key), index(key) + 28) : [target];
        if (!target.z) {
          if (seenA.has(target.a)) diversity *= 0.78;
          if (seenV.has(target.v)) diversity *= 0.78;
        }
      } else {
        const after = plan([...jamo, key]);
        const changed = after.map(parts => parts.includes(key));
        affects = char => {
          const row = get(char);
          return !drawn.has(char) && (changed[row.end] ||
            (!reused.has(row.head) && (changed[row.first] || changed[row.middle])));
        };
        rows = letters;
      }
      for (const row of rows) {
        if (!affects(row.key)) continue;
        count++;
        mass += row.weight;
        if (isLetter(key) || !(refined[row.first] || refined[row.middle] || refined[row.end] || reused.has(row.head))) {
          newMass += row.weight;
        }
        if (row.weight > most) {
          most = row.weight;
          example = row.key;
        }
      }
      const balanced = diversity * ((0.6 * mass + 0.3 * newMass) / total + 0.1 * count / letters.length);
      const result = { key, count, mass, example, balanced, affects };
      scores.set(cacheKey, result);
      return result;
    }

    function rank(mode, { text, strategy, range, withFinal }) {
      // 긴 메모에 받침 있는 글자 10,773개를 추천해도 원문을 후보마다 다시 훑지 않는다.
      const mine = new Map();
      for (const char of text.normalize("NFC")) {
        if (!isLetter(char)) continue;
        const key = mode === "letter" && withFinal && range !== "closed" ? get(char).head : char;
        if (mode === "letter" && drawn.has(char)) continue;
        mine.set(key, (mine.get(key) || 0) + 1);
      }
      const options = [];
      const add = key => {
        if (drawn.has(key)) return;
        const stat = score(key, mode === "letter" && withFinal);
        if (!stat.count) return;
        let hits = 0;
        if (mode === "letter") hits = mine.get(key) || 0;
        else {
          for (const [char, n] of mine) if (stat.affects(char)) hits += n;
        }
        const balance = mode === "role" && key.length === 2 && drawn.has(key[1]) ? 0.5 : 1;
        options.push({ ...stat, hits, balanced: stat.balanced * balance });
      };
      if (mode === "letter") {
        for (const row of range === "closed" ? closed : open) add(row.key);
      } else {
        (mode === "common" ? common : mode === "role" ? roles : simple).forEach(add);
      }
      // 간편 모드의 기본 순서는 처음 볼 때도, 다시 찾아올 때도 같다.
      if (mode === "simple" && strategy === "balanced") return options;
      return options.sort((a, b) =>
        (strategy === "mine" && b.hits - a.hits) ||
        (strategy === "frequent" && b.mass - a.mass) ||
        b.balanced - a.balanced || b.count - a.count || index(a.key) - index(b.key));
    }

    previous = { signature, parts, uses, rank };
    return previous;
  }

  window.HandwritingGuide = { simple, basic, common, initials, vowels, finals, roles, get, at, label, group, ids, isLetter, forPen };
})(window.FontKku, window.HandwritingFrequency);
