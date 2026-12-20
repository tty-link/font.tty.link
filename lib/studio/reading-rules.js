/* 가독성 검수실에서 요청했을 때만 보정 CSS를 확인한다.
 * 같은 요소·속성에 서로 다른 값을 주는 규칙이 있으면 브라우저에 두 순서로
 * 우선순위를 묻는다. 실제 보정값과 글자의 인라인 스타일은 덮어쓰지 않는다. */
(function () {
  "use strict";

  function check(root, sheet) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    const sources = Array.from(doc.styleSheets).filter(css => {
      const file = css.ownerNode?.dataset.mixResource || (css.href && new URL(css.href).pathname);
      return file && file.split("/").pop() === sheet && !css.disabled;
    });
    if (!sources.length) { throw new Error("보정 스타일을 찾을 수 없습니다."); }
    const entries = [], matched = new Map();
    function visit(rules, layer) {
      for (const rule of rules) {
        if (rule instanceof view.CSSMediaRule) {
          if (view.matchMedia(rule.conditionText).matches) { visit(rule.cssRules, layer); }
        } else if (rule instanceof view.CSSStyleRule) {
          const selector = rule.selectorText;
          const nodes = Array.from(root.querySelectorAll(selector));
          if (root.matches(selector)) { nodes.unshift(root); }
          if (!nodes.length) { continue; }
          const id = entries.length;
          entries.push({ selector, layer, style: rule.style });
          for (const node of nodes) {
            if (!matched.has(node)) { matched.set(node, new Map()); }
            const props = matched.get(node);
            for (const key of rule.style) {
              if (!props.has(key)) { props.set(key, []); }
              props.get(key).push(id);
            }
          }
        } else if (rule.cssRules && rule.cssText.startsWith("@layer ")) {
          visit(rule.cssRules, layer ? layer + "." + rule.name : rule.name);
        } else { throw new Error("아직 검사할 수 없는 CSS 규칙이 있습니다."); }
      }
    }
    for (const css of sources) { visit(css.cssRules, ""); }
    if (!entries.length) { throw new Error("현재 문장에 적용된 보정 규칙을 찾지 못했습니다."); }

    const probes = [], keys = new Map();
    for (const [node, props] of matched) {
      for (const [key, ids] of props) {
        if (ids.length < 2 || new Set(ids.map(i => entries[i].style.getPropertyValue(key))).size === 1) { continue; }
        if (!keys.has(key)) { keys.set(key, keys.size); }
        probes.push({ node, key, index: keys.get(key) });
      }
    }
    const conflicts = [];
    if (!probes.length) { return { count: entries.length, conflicts }; }

    // 속성별로 같은 값을 붙여 놓고 순서를 뒤집는다. A·B·A처럼 첫 값과 끝 값이
    // 같아도 동률인 B가 드러난다. 구체성·레이어·!important는 브라우저가 판별한다.
    const marker = doc.createElement("style");
    const blocks = [];
    for (const [key, index] of keys) {
      const values = entries.map(({ style }, id) => ({ value: style.getPropertyValue(key), id }))
        .filter(item => item.value !== "").sort((a, b) => a.value < b.value ? -1 : a.value > b.value ? 1 : 0);
      function css(side, { id }) {
        const { selector, layer, style } = entries[id];
        const priority = style.getPropertyPriority(key) ? " !important" : "";
        const block = selector + "{--kku-check-" + side + index + ":" + id + priority + "}";
        return layer ? "@layer " + layer + "{" + block + "}" : block;
      }
      blocks.push(...values.map(item => css("a", item)), ...values.reverse().map(item => css("b", item)));
    }
    marker.textContent = blocks.join("");
    const glyphs = Array.from(root.querySelectorAll('[part="glyph"][data-hangul=true]'));
    const seen = new Map();
    try {
      doc.head.append(marker);
      for (const { node, key, index } of probes) {
        const computed = view.getComputedStyle(node);
        const first = computed.getPropertyValue("--kku-check-a" + index).trim();
        const last = computed.getPropertyValue("--kku-check-b" + index).trim();
        if (!first || !last) { throw new Error("비교할 규칙의 적용 순서를 읽지 못했습니다."); }
        const pair = [key, first, last].join("/");
        if (first === last) { continue; }
        const a = entries[first], b = entries[last];
        if (a.style.getPropertyValue(key) === b.style.getPropertyValue(key)) { continue; }
        if (!seen.has(pair)) {
          const conflict = { property: key, selectors: [b.selector, a.selector], positions: [] };
          conflicts.push(conflict);
          seen.set(pair, conflict);
        }
        const { positions } = seen.get(pair);
        const position = glyphs.indexOf(node.closest('[part="glyph"]'));
        if (position >= 0 && !positions.includes(position)) { positions.push(position); }
      }
    } finally { marker.remove(); }
    return { count: entries.length, conflicts };
  }

  window.FontKkuReadingRules = Object.freeze({ check });
})();
