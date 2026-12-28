/* font-kku-fx — 폰꾸 상호작용 확장 (ADR-017, 상호작용 축).
 *
 * 입력에 반응하는 움직임 넷을 JS로 단다. 폰꾸 런타임(font-kku.js) 뒤에 붙인다 —
 * 한 줄 설치 `data-addons="fx"`가 런타임 옆의 이 파일을 차례대로 실행한다.
 *
 *   type     두벌식 타자 — 자모 단위로 지웠다 다시 쓴다(ㅎ → 하 → 한). 앞부분이 같으면 남긴다
 *   scatter  흩어졌다 모이기 — 올리거나(마우스) 누르면(터치·Enter·Space) 자모가 역할 쪽으로
 *            흩어졌다가 떼면 제자리로 돌아온다
 *   magnet   커서 자석 — 커서에 가까운 자모만 밀려난다
 *   shuffle  씨앗 섞기 — 누르거나(click) 올리거나(hover) 일정 간격(every)마다 seed를 새로 뽑아
 *            다시 그린다. jamo-seeds가 없으면 켠다(씨앗 반응 글꼴·kku-vary-* 꾸밈이 매번 달라진다)
 *
 * 두 가지로 쓴다.
 *   선언   <font-kku font="sebul" data-kku-fx="magnet shuffle">…</font-kku>
 *          type은 data-kku-phrases="문장|문장"(없으면 지금 글을 한 번 쳐 넣는다)과
 *          data-kku-caret="클래스", scatter는 data-kku-scatter="hover|click",
 *          shuffle은 data-kku-shuffle="click | hover | 2000(ms 간격)"(여럿은 공백으로)
 *          로 고른다. 문서가 준비되면 한 번, 그 뒤로는 런타임이 처음 그린 바탕 요소마다
 *          (font-kku:render 이벤트) 저절로 붙는다. 끄려면 이 파일보다 먼저
 *          globalThis.FontKkuFxConfig = { autoBind: false }.
 *   JS     FontKkuFx.type(host, ["문장", …], options) 등 — 모두 stop()이 있는 조종기를 돌려준다.
 *
 * 공통 규칙
 * - 바탕 요소의 조상(또는 자신)에 data-kku-paused가 있거나 탭이 가려졌거나(타자는) 화면 밖이면
 *   다음 걸음을 미룬다. 사용자가 움직임 줄이기를 켜면 타자는 문장을 바로 보이고, 자석·간격
 *   섞기는 쉬고, 흩어지기는 옮기지 않는다(누르는 섞기는 그대로 — 사용자가 고른 변화다).
 * - 자모를 옮길 때는 코어가 쓰는 transform을 건드리지 않고 개별 속성 translate·rotate를
 *   인라인으로 준다. 바탕 요소가 다시 그려지면 자모 노드가 새로 생기므로 다시 잰다.
 * - 단추·summary·링크에 걸거나 그 안에 두면 누르는 일은 브라우저가 맡는다. 제출·펼침·이동이 그대로 일어나고 효과는
 *   그 누르기에 한 번 따라온다.
 * - 순수 함수 typingFrames·transitionFrames는 DOM 없이 Node에서도 돈다. 불러올 때 DOM에
 *   손대지 않는다. */
(function (global) {
  "use strict";

  // ── 두벌식 타자 프레임 (순수 함수) ────────────────────────

  var SYLLABLE_BASE = 0xac00;
  var SYLLABLE_LAST = 11171;
  var CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  /* 합자 모음은 앞 모음부터(ㅘㅙㅚ ← ㅗ, ㅝㅞㅟ ← ㅜ, ㅢ ← ㅡ), 겹받침은 앞 자음부터 친다. */
  var VOWEL_FIRST = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 };
  var CODA_FIRST = { 3: 1, 5: 4, 6: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 18: 17 };

  function syllable(l, v, t) {
    return String.fromCharCode(SYLLABLE_BASE + (l * 21 + v) * 28 + t);
  }

  /* 한 글자를 칠 때 화면에 차례로 보이는 모양. 한글 음절이 아니면 그 글자 하나. */
  function keySteps(ch) {
    var code = ch.charCodeAt(0) - SYLLABLE_BASE;
    if (ch.length !== 1 || code < 0 || code > SYLLABLE_LAST) {
      return [ch];
    }
    var l = Math.floor(code / 588);
    var v = Math.floor(code / 28) % 21;
    var t = code % 28;
    var steps = [CHO.charAt(l)];
    if (VOWEL_FIRST[v] !== undefined) {
      steps.push(syllable(l, VOWEL_FIRST[v], 0));
    }
    steps.push(syllable(l, v, 0));
    if (CODA_FIRST[t] !== undefined) {
      steps.push(syllable(l, v, CODA_FIRST[t]));
    }
    if (t) {
      steps.push(ch);
    }
    return steps;
  }

  /* 앞부분은 이미 보인다. 달라지는 글자부터 화면을 만든다. */
  function framesFrom(chars, start, head) {
    var frames = [];
    for (var i = start; i < chars.length; i += 1) {
      keySteps(chars[i]).forEach(function (step) {
        frames.push(head + step);
      });
      head += chars[i];
    }
    return frames;
  }

  /* 결합 문자와 복합 그림 문자는 한 번에 보인다. 흔한 한글 완성형·호환 자모·영문은
   * 코드 포인트와 글자 경계가 같아 바로 나눈다. 원문의 결합 방식은 바꾸지 않는다. */
  var graphemeSegmenter;
  function frameLetters(raw) {
    var text = String(raw);
    if (!/[^\t\n\x20-\x7e\u3131-\u318e\uac00-\ud7a3]/.test(text) ||
        typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") {
      return Array.from(text);
    }
    if (!graphemeSegmenter) {
      graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    }
    return Array.from(graphemeSegmenter.segment(text), function (item) { return item.segment; });
  }

  function typingFrames(text) {
    return framesFrom(frameLetters(text), 0, "");
  }

  /* 같은 앞부분은 글자 단위로 남긴다. 결과의 keep은 기존대로 남긴 코드 포인트 수다. */
  function transitionFrames(from, to) {
    var a = frameLetters(from);
    var b = frameLetters(to);
    var keep = 0;
    while (keep < a.length && keep < b.length && a[keep] === b[keep]) {
      keep += 1;
    }
    var head = a.slice(0, keep).join("");
    var erase = framesFrom(a, keep, head);
    if (erase.length) {
      erase.pop(); // 이미 보이는 from
      erase.reverse().push(head);
    }
    return { keep: head.length === keep ? keep : Array.from(head).length, erase: erase, write: framesFrom(b, keep, head) };
  }

  function defaultTypeDelay(frame) {
    var last = frame.charAt(frame.length - 1);
    if (last === "\n") {
      return 360;
    }
    if (last === "," || last === ".") {
      return 260;
    }
    if (last === " ") {
      return 110;
    }
    return 65 + Math.random() * 70;
  }

  // ── DOM 도움 ──────────────────────────────────────────────

  var RENDER_EVENT = "font-kku:render";
  var PAUSE_SELECTOR = "[data-kku-paused]";

  /* 페이지 스크립트가 둔 전역만 읽는다. 같은 이름의 id·프레임도 window에서 읽히지만 제 속성은 아니고, 다른 출처의 프레임은 읽기만 해도
   * 던진다(font-kku.js pageGlobal) */
  function pageGlobal(name) {
    return Object.prototype.hasOwnProperty.call(global, name) ? global[name] : undefined;
  }

  function runtime() {
    return pageGlobal("FontKku") || null;
  }

  function toHosts(target) {
    if (!target) {
      return [];
    }
    if (typeof target.length === "number" && typeof target.getAttribute !== "function") {
      return Array.prototype.slice.call(target).filter(Boolean);
    }
    return [target];
  }

  function requireHosts(target, name) {
    var hosts = toHosts(target);
    if (!hosts.length || hosts.some(function (host) { return typeof host.getAttribute !== "function"; })) {
      throw new TypeError("FontKkuFx." + name + ": needs a font-kku host element (or a list of them)");
    }
    return hosts;
  }

  function motionQuery() {
    return global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)");
  }

  function prefersReducedMotion() {
    var query = motionQuery();
    return Boolean(query && query.matches);
  }

  function documentHidden() {
    return Boolean(global.document && global.document.hidden);
  }

  function pausedBy(host) {
    return typeof host.closest === "function" && Boolean(host.closest(PAUSE_SELECTOR));
  }

  /* 사용자 정의 요소는 속성 이름 그대로, 꾸밈 클래스(.font-kku)는 data- 이름을 쓴다. */
  function optionAttr(host, name) {
    return String(host.localName || host.tagName || "").toLowerCase() === "font-kku" ? name : "data-" + name;
  }

  function isUpgraded(host) {
    return host.getAttribute("data-fy-upgraded") === "true";
  }

  function hiddenBreak(line, host) {
    for (var node = line; node && node !== host && !node.textContent.trim(); node = node.parentElement) {
      if (global.getComputedStyle(node).display === "none") { return true; }
    }
    return false;
  }

  function readText(host) {
    if (isUpgraded(host) && typeof host.querySelector === "function") {
      var source = host.querySelector('[part="sr-source"]');
      if (source) {
        return source.textContent;
      }
    }
    /* 런타임보다 먼저 읽을 때도 <br>은 줄바꿈이고 옆의 빈칸은 글이 아니다. 페이지가 감춘 <br>은 줄이 아니고 양옆이 빈칸 하나로 이어진다
     * (font-kku.js gatherText·hiddenBreak와 같은 규칙) */
    var from = host;
    var lines = typeof host.querySelectorAll === "function" ? host.querySelectorAll("br") : [];
    if (lines.length) {
      from = host.cloneNode(true);
      Array.prototype.forEach.call(from.querySelectorAll("br"), function (line, index) {
        line.replaceWith(hiddenBreak(lines[index], host) ? "\u0001" : "\u0000");
      });
    }
    var text = String(from.textContent || "");
    return !lines.length ? text.trim() : text.replace(/[ \t\r\n\f]*\u0001[ \t\r\n\f\u0001]*/g, function (gap) {
      return /[^\u0001]/.test(gap) ? " " : "";
    }).trim().replace(/[ \t\r\n\f]*\u0000[ \t\r\n\f]*/g, "\n").trim();
  }

  /* JS 옵션으로 그린 바탕 요소(render(host, { font, size, … }))의 그 값들. 런타임은 옵션을 부른 그 한 번에만 쓰므로(ADR-002), 효과가 다시
   * 그릴 때 돌려주지 않으면 첫 걸음에 기본 글꼴 24px로 바뀐다. 속성에 없고 런타임의 도장(data-fy-*)에만 있는 값이 그것이다. 기본값의
   * 도장은 뺀다. 속성으로만 고른 바탕 요소는 빈 객체다. */
  var DRAWN_OPTIONS = [["font", "font"], ["size", "size", "24px"], ["spacing", "spacing"], ["wrap-unit", "wrapUnit", "word"], ["animate", "animate"],
    ["seed", "seed"], ["jamo-seeds", "jamoSeeds"], ["jamo-set", "jamoSet"], ["stroke-depth", "strokeDepth"]];
  function drawnOptions(host) {
    var drawn = {};
    if (!isUpgraded(host)) { return drawn; }
    DRAWN_OPTIONS.forEach(function (option) {
      var name = option[0];
      var value = host.getAttribute("data-fy-" + name);
      if (value === null || value === option[2] || host.getAttribute(optionAttr(host, name)) !== null) { return; }
      if (name === "font" && (host.getAttribute(optionAttr(host, "profile")) !== null ||
          /* 글꼴을 고르지 않은 기본도 도장은 sebul이다. 배치 도장이 함께 서므로 가린다 — 이름을 넘기면 세벌 제목 글꼴로 바뀐다 */
          (value === "sebul" && (host.isConnected === false || host.getAttribute("data-fy-layout") !== null)))) { return; }
      /* 획 깊이의 도장은 페이지 CSS로 골랐을 때도 선다 */
      if (name === "stroke-depth") {
        if (global.getComputedStyle && global.getComputedStyle(host).getPropertyValue("--fy-stroke-depth").trim() === "stroke") { return; }
        value = "stroke";
      }
      drawn[option[1]] = name === "jamo-seeds" ? true : value;
    });
    return drawn;
  }

  /* 효과가 속성을 고친 바탕 요소를 JS 옵션째 다시 그린다. 그런 옵션이 없으면 런타임이 속성이 바뀐 것을 보고 그린다. */
  function redrawKept(host, drawn) {
    var FontKku = runtime();
    if (FontKku && typeof FontKku.refresh === "function" && Object.keys(drawn).length) { FontKku.refresh(host, drawn); }
  }

  function setText(host, text, drawn) {
    var FontKku = runtime();
    if (FontKku && typeof FontKku.refresh === "function" && isUpgraded(host)) {
      drawn.text = text;
      FontKku.refresh(host, drawn);
    } else {
      host.textContent = text;
    }
  }

  function jamoNodes(host) {
    return typeof host.querySelectorAll === "function"
      ? Array.prototype.slice.call(host.querySelectorAll('[part~="jamo"]'))
      : [];
  }

  function partTokens(node) {
    return String(node.getAttribute("part") || "").split(/\s+/);
  }

  /* 자모의 역할 단계: 초성·완성형 head 0, 중성 1, 받침 2. */
  function roleStep(node) {
    var parts = partTokens(node);
    if (parts.indexOf("jongseong") !== -1) {
      return 2;
    }
    if (parts.indexOf("jungseong") !== -1) {
      return 1;
    }
    return 0;
  }

  function glyphIndexOf(node) {
    var value = node.style && typeof node.style.getPropertyValue === "function"
      ? node.style.getPropertyValue("--fy-glyph-index") : "";
    var cursor = node;
    while (!value && cursor && cursor.parentNode) {
      cursor = cursor.parentNode;
      if (cursor.getAttribute && cursor.getAttribute("data-glyph-index") !== null) {
        value = cursor.getAttribute("data-glyph-index");
      }
    }
    var index = parseInt(value, 10);
    return isNaN(index) ? 0 : index;
  }

  /* 자모의 씨앗값(0–1): jamo-seeds가 켜져 있으면 런타임이 준 값, 아니면 순번에서 정한 값. */
  function jamoSeed(node, order) {
    var value = node.style && typeof node.style.getPropertyValue === "function"
      ? parseFloat(node.style.getPropertyValue("--fy-jamo-seed")) : NaN;
    if (!isNaN(value)) {
      return value;
    }
    var x = Math.sin((order + 1) * 12.9898 + roleStep(node) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /* 한 자모의 같은 속성을 여러 controller가 빌려 쓴다. 자석 > 흩어짐,
   * 같은 효과는 나중에 만든 controller가 우선한다. 반환할 때 다른 소유자의 값을
   * 드러내고 마지막 반환만 작성자의 원래 값과 !important를 복원한다. */
  var MOTIONS = new WeakMap();
  var motionOrder = 0;
  var MOTION_PROPERTIES = ["translate", "rotate", "animation-name"];
  var TRANSITION_PROPERTIES = ["transition-property", "transition-duration", "transition-timing-function", "transition-delay"];

  function motionOwner(priority) {
    return { priority: priority, order: ++motionOrder, nodes: new Set() };
  }

  /* animation-name을 돌려주면 브라우저가 끝난 움직임(assemble·drop·draw)도 처음부터 다시 돌려, 커서가 떠날 때마다 글자가 사라졌다 날아온다.
   * 돌려준 노드에서 끝이 있는 움직임은 화면에 그리기 전에 끝으로 보낸다. 되풀이하는 움직임과 스크롤 조립은 그대로 이어진다.
   * 노드마다 바로 하면 그때마다 스타일을 다시 계산하므로 모아서 읽고 나서 쓴다. */
  var RETURNED = [];
  function endReturned() {
    var ending = [];
    RETURNED.splice(0).forEach(function (node) {
      if (typeof node.getAnimations !== "function") { return; }
      node.getAnimations().forEach(function (motion) {
        if (motion.animationName && motion.effect && motion.timeline === node.ownerDocument.timeline && motion.playbackRate > 0 &&
            isFinite(motion.effect.getComputedTiming().endTime)) {
          ending.push(motion);
        }
      });
    });
    ending.forEach(function (motion) { motion.finish(); });
  }

  function ownStyles(owner, node, values) {
    var state = MOTIONS.get(node);
    if (!state && !values) { return; }
    if (!state) {
      state = { owners: new Map(), original: new Map() };
      MOTIONS.set(node, state);
    }
    if (values) {
      state.owners.set(owner, values);
      owner.nodes.add(node);
      Object.keys(values).forEach(function (name) {
        if (!state.original.has(name)) {
          state.original.set(name, {
            value: node.style.getPropertyValue(name),
            priority: node.style.getPropertyPriority(name)
          });
        }
      });
    } else {
      state.owners.delete(owner);
      owner.nodes.delete(node);
    }
    state.original.forEach(function (original, name) {
      var winner = null;
      var value;
      state.owners.forEach(function (props, candidate) {
        if (Object.prototype.hasOwnProperty.call(props, name) && (!winner ||
            candidate.priority > winner.priority ||
            (candidate.priority === winner.priority && candidate.order > winner.order))) {
          winner = candidate;
          value = props[name];
        }
      });
      if (winner) {
        node.style.setProperty(name, value, original.priority);
      } else {
        if (original.value) {
          node.style.setProperty(name, original.value, original.priority);
        } else {
          node.style.removeProperty(name);
        }
        state.original.delete(name);
        if (name === "animation-name" && RETURNED.push(node) === 1) { Promise.resolve().then(endReturned); }
      }
    });
    if (!state.owners.size) { MOTIONS.delete(node); }
  }

  function releaseMotion(owner) {
    owner.nodes.forEach(function (node) { ownStyles(owner, node, null); });
  }

  function setMotion(owner, node, translate, rotate, transition, still) {
    var values = {};
    if (translate || rotate) {
      MOTION_PROPERTIES.forEach(function (name, index) {
        values[name] = [translate, rotate, "none"][index];
      });
    } else if (still) {
      values["animation-name"] = "none";
    }
    if (transition) {
      TRANSITION_PROPERTIES.forEach(function (name, index) { values[name] = transition[index]; });
    }
    ownStyles(owner, node, Object.keys(values).length ? values : null);
  }

  /* 여러 상호작용이 공유하는 포커스 진입점은 마지막 controller가 반환한다. */
  var FOCUS_OWNERS = new WeakMap();
  function ensureFocusable(host, added) {
    var count = FOCUS_OWNERS.get(host);
    if (count) {
      FOCUS_OWNERS.set(host, count + 1);
      added.push(host);
    } else if (host.getAttribute("tabindex") === null && !presser(host)) {
      host.setAttribute("tabindex", "0");
      FOCUS_OWNERS.set(host, 1);
      added.push(host);
    }
  }
  function releaseFocusable(added) {
    added.splice(0).forEach(function (host) {
      var count = FOCUS_OWNERS.get(host) - 1;
      if (count) {
        FOCUS_OWNERS.set(host, count);
      } else {
        FOCUS_OWNERS.delete(host);
        if (host.getAttribute("tabindex") === "0") { host.removeAttribute("tabindex"); }
      }
    });
  }

  /* 브라우저가 키를 click으로 바꾸는 요소(링크는 Enter만) — 그 노드 자신이거나 그것을 감싼 것. 감싼 것이 초점을 받으므로
   * 안쪽 바탕 요소에는 tabindex를 주지 않는다. 컴포넌트 단추의 slot에 넣은 글자도 있어 화면에 놓인 차례(slot, 그림자 트리의 주인)로 오른다. */
  function presser(node) {
    while (node && !(typeof node.matches === "function" && node.matches("button, summary, a[href]"))) {
      node = node.assignedSlot || node.parentNode || node.host;
    }
    return node || null;
  }

  /* 누르기를 듣는다. 키가 click으로 바뀌는 요소에서는 키를 막지 않고 keyed(true)만 부른다 — 막으면 제출·이동·펼침이 되지 않는다.
   * 감싼 단추는 안의 아이콘이나 다른 글자를 눌러도 눌린다. 바탕 요소가 먼저 받은 click과 안쪽의 다른 단추·링크를 누른 click은 세지 않는다. */
  function listenPress(list, hosts, clicked, keyed) {
    var nodes = hosts.slice();
    var heard = new WeakSet();
    hosts.forEach(function (host) {
      var button = presser(host);
      if (button && nodes.indexOf(button) < 0) { nodes.push(button); }
    });
    nodes.forEach(function (node, index) {
      var inner = index < hosts.length;
      listen(list, node, "click", function (event) {
        if (!heard.has(event) && (inner || presser(event.target) === node)) {
          heard.add(event);
          clicked();
        }
      });
      listen(list, node, "keydown", function (event) {
        if ((event.key !== "Enter" && event.key !== " ") || !(inner || event.target === node)) {
          return;
        }
        if (presser(node) === node && (event.key === "Enter" || node.localName !== "a")) {
          keyed(true);
        } else if (inner) {
          event.preventDefault();
          keyed(false);
        }
      });
    });
    return nodes;
  }

  var OPEN_OWNERS = new WeakMap();
  function scatterClass(host, owner, open) {
    var state = OPEN_OWNERS.get(host);
    if (!state && !open) { return; }
    if (!state) {
      state = { owners: new Set(), original: host.classList.contains("kku-fx-open") };
      OPEN_OWNERS.set(host, state);
    }
    if (open) { state.owners.add(owner); } else { state.owners.delete(owner); }
    toggleClass(host, "kku-fx-open", state.original || state.owners.size > 0);
    if (!state.owners.size) { OPEN_OWNERS.delete(host); }
  }

  function listen(list, target, type, handler, options) {
    target.addEventListener(type, handler, options);
    list.push([target, type, handler, options]);
  }

  function unlistenAll(list) {
    list.splice(0).forEach(function (entry) {
      entry[0].removeEventListener(entry[1], entry[2], entry[3]);
    });
  }

  function toggleClass(host, name, on) {
    if (!name || !host.classList) {
      return;
    }
    if (on) {
      host.classList.add(name);
    } else {
      host.classList.remove(name);
    }
  }

  /* 미뤄도 되는 타이머: 불렀을 때 blocked()면 잠깐 뒤에 다시 본다(wake는 기다리지 않고 바로). hosts가 모두 문서에서
   * 빠지면 멈춘다 — 지운 바탕 요소에 타자·섞기가 계속 돌지 않게. */
  function scheduler(blocked, hosts, onDetach) {
    var timers = [];
    var stopped = false;
    function detached() {
      return Boolean(hosts && hosts.length) && hosts.every(function (host) { return host.isConnected === false; });
    }
    function later(fn, ms, held) {
      if (stopped) {
        return;
      }
      var timer = { fn: fn, held: held };
      timer.id = setTimeout(function () {
        timers.splice(timers.indexOf(timer), 1);
        if (stopped) {
          return;
        }
        if (detached()) {
          later.stop();
          if (onDetach) { onDetach(); }
          return;
        }
        if (blocked()) {
          later(fn, 300, true);
          return;
        }
        fn();
      }, ms);
      timers.push(timer);
    }
    later.clear = function () {
      timers.splice(0).forEach(function (timer) { clearTimeout(timer.id); });
    };
    later.wake = function () {
      timers.slice().forEach(function (timer) {
        if (timer.held) {
          clearTimeout(timer.id);
          timers.splice(timers.indexOf(timer), 1);
          later(timer.fn, 0);
        }
      });
    };
    later.stop = function () {
      stopped = true;
      later.clear();
    };
    return later;
  }

  // ── type ──────────────────────────────────────────────────

  /* 한 번 도는 움직임 — 타자는 글을 바꿀 때마다 다시 그리므로 이것들은 매 걸음 다시 날아온다.
   * 계속 도는 움직임(물결·깜빡임 …)은 그대로 둔다. */
  var ONE_SHOT_MOTIONS = ["rise", "fade", "stagger", "assemble", "drop", "draw"];

  /* 바탕 요소마다 지금 도는 타자의 stop. 둘이 한 요소에 쓰면 문장이 뒤섞인다. */
  var TYPING = new WeakMap();
  /* 바탕 요소마다 타자가 마지막에 쓴 글. 지금 글이 이것과 다르면 페이지가 새로 넣은 것이다. */
  var TYPED = new WeakMap();

  /* hosts가 둘 이상이면 문장의 "\n"이 줄을 나눠 바탕 요소마다 한 줄씩 쓴다. */
  function type(target, phrases, options) {
    var hosts = requireHosts(target, "type");
    var list = (Array.isArray(phrases) ? phrases : [phrases]).map(function (phrase) {
      return String(phrase === undefined || phrase === null ? "" : phrase);
    });
    if (!list.length) {
      throw new TypeError("FontKkuFx.type: needs at least one phrase");
    }
    var opts = options || {};
    var caret = opts.caret || "";
    var typeDelay = typeof opts.typeDelay === "function" ? opts.typeDelay : defaultTypeDelay;
    var eraseDelay = opts.eraseDelay === undefined ? 26 : opts.eraseDelay;
    var hold = opts.hold === undefined ? 2200 : opts.hold;
    var firstHold = opts.firstHold === undefined ? 2400 : opts.firstHold;
    var caretLead = Math.min(opts.caretLead || 0, firstHold);
    var gap = opts.gap === undefined ? 380 : opts.gap;
    var loop = opts.loop === undefined ? list.length > 1 : Boolean(opts.loop);
    var intro = opts.intro === undefined ? list.length === 1 : Boolean(opts.intro);
    var shuffleOrder = opts.order === "shuffle";
    var index = opts.start === "random"
      ? Math.floor(Math.random() * list.length)
      : Math.max(0, Math.min(list.length - 1, parseInt(opts.start, 10) || 0));
    hosts.forEach(function (host) {
      if (TYPING.has(host)) { TYPING.get(host)(); }
    });
    hosts.forEach(function (host) { TYPING.set(host, stop); });
    var shown = hosts.map(readText);
    var queue = [];
    /* 한 번 섞을 때는 시작 문장을 뺀 나머지를 모두 쓴다. 차례대로면 시작 위치부터 끝까지만 쓴다. */
    var remaining = loop ? Infinity : list.length - 1 - (shuffleOrder ? 0 : index);
    var inView = true;
    var observer = null;
    var watched = opts.observe || hosts[0];
    var motion = motionQuery();
    var ended = false;
    var later = scheduler(function () {
      return documentHidden() || !inView ||
        hosts.some(pausedBy) || (typeof opts.paused === "function" && Boolean(opts.paused()));
    }, hosts, stop);
    var started = false;

    function paint(frame) {
      var parts = hosts.length > 1 ? frame.split("\n") : [frame];
      hosts.forEach(function (host, i) {
        var text = parts[i] || "";
        if (text !== shown[i]) {
          shown[i] = text;
          setText(host, text, drawnFor(host));
        }
        TYPED.set(host, text);
      });
      if (started && !ended) {
        var last = Math.min(parts.length, hosts.length) - 1;
        hosts.forEach(function (host, i) {
          toggleClass(host, caret, i === last);
        });
      }
    }

    function announce() {
      if (typeof opts.onPhrase === "function") {
        opts.onPhrase(index, list[index]);
      }
    }

    /* 한 번 도는 움직임은 다시 그릴 때마다 다시 날아온다 — 타자가 시작되면 끈다. */
    function dropsMotion(value) {
      return opts.keepAnimate === false || (opts.keepAnimate !== true && ONE_SHOT_MOTIONS.indexOf(value.trim().toLowerCase()) !== -1);
    }
    function drawnFor(host) {
      var drawn = drawnOptions(host);
      if (started && drawn.animate && dropsMotion(drawn.animate)) {
        /* 획순 그리기가 켠 획 깊이도 함께 돌려놓는다 */
        if (drawn.animate === "draw") { delete drawn.strokeDepth; }
        delete drawn.animate;
      }
      return drawn;
    }
    function begin() {
      if (started) {
        return;
      }
      started = true;
      hosts.forEach(function (host) {
        ["animate", "data-animate"].forEach(function (name) {
          var value = host.getAttribute(name);
          if (value !== null && dropsMotion(value)) {
            host.removeAttribute(name);
            redrawKept(host, drawnFor(host));
          }
        });
      });
      paint(shown.join("\n"));
    }

    function play(frames, delay, done) {
      var i = 0;
      (function step() {
        if (ended) {
          return;
        }
        if (i >= frames.length) {
          done();
          return;
        }
        var frame = frames[i];
        i += 1;
        paint(frame);
        later(step, typeof delay === "function" ? delay(frame) : delay);
      })();
    }

    function nextIndex() {
      if (!shuffleOrder) {
        return (index + 1) % list.length;
      }
      if (!queue.length) {
        queue = list.map(function (_, i) { return i; }).filter(function (i) { return i !== index; });
        for (var i = queue.length - 1; i > 0; i -= 1) {
          var j = Math.floor(Math.random() * (i + 1));
          var swap = queue[i];
          queue[i] = queue[j];
          queue[j] = swap;
        }
      }
      return queue.shift();
    }

    function afterWrite() {
      if (remaining && list.length > 1) {
        later(cycle, hold);
      } else {
        finish();
      }
    }

    function cycle() {
      if (!remaining) {
        finish();
        return;
      }
      remaining -= 1;
      var from = list[index];
      index = nextIndex();
      var plan = transitionFrames(from, list[index]);
      announce();
      play(plan.erase, eraseDelay, function () {
        later(function () {
          play(plan.write, typeDelay, afterWrite);
        }, gap);
      });
    }

    function finish() {
      if (ended) { return; }
      ended = true;
      later.stop();
      hosts.forEach(function (host) {
        if (TYPING.get(host) === stop) { TYPING.delete(host); }
      });
      if (observer) { observer.disconnect(); }
      if (motion && motion.removeEventListener) {
        motion.removeEventListener("change", onMotion);
      } else if (motion && motion.removeListener) {
        motion.removeListener(onMotion);
      }
    }

    function stop() {
      finish();
      hosts.forEach(function (host) { toggleClass(host, caret, false); });
    }

    /* 설정을 되돌려도 저절로 다시 시작하지 않는다. 처음부터 줄였을 때처럼 고른 문장을 남긴다. */
    function onMotion() {
      if (!ended && motion.matches) {
        stop();
        paint(list[index]);
      }
    }

    /* 화면에서 문장을 쳐 넣기 시작한다. 처음부터 창 밖이면 빈 화면을 거치지 않고 문장에서 첫 자모로 바로 넘어간다. */
    function introduce() {
      begin();
      play(typingFrames(list[index]), typeDelay, afterWrite);
    }

    function outsideWindow() {
      var view = watched.ownerDocument && watched.ownerDocument.defaultView;
      if (!global.IntersectionObserver || !view || typeof watched.getBoundingClientRect !== "function") {
        return false;
      }
      var box = watched.getBoundingClientRect();
      return box.bottom < 0 || box.top > view.innerHeight;
    }

    var active = !(motion && motion.matches) && (intro || list.length > 1);
    if (!active) {
      paint(list[index]);
      announce();
    } else if (intro) {
      /* 빈 화면에서 첫 문장을 쳐 넣는다(문장이 하나면 그것으로 끝). 창 밖이면 보일 때까지 문장을 그대로 둔다 — 비워 두면
       * 스크롤해 올 때까지 낭독기와 인쇄에서 제목·단추의 이름이 사라진다. */
      announce();
      if (outsideWindow()) {
        inView = false;
        paint(list[index]);
      } else {
        begin();
        paint("");
      }
      later(introduce, opts.delay || 0);
    } else {
      paint(list[index]);
      announce();
      later(function () {
        begin();
        later(cycle, caretLead);
      }, firstHold - caretLead);
    }

    if (active && global.IntersectionObserver) {
      var firstLook = true;
      observer = new global.IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) {
          later.wake();
        } else if (firstLook && intro) {
          /* 창 안이지만 넘침에 가려졌다(가로로 미는 목록 등) */
          later.clear();
          paint(list[index]);
          later(introduce, opts.delay || 0);
        }
        firstLook = false;
      });
      observer.observe(watched);
    }
    if (active && motion) {
      if (motion.addEventListener) { motion.addEventListener("change", onMotion); }
      else if (motion.addListener) { motion.addListener(onMotion); }
    }

    return {
      hosts: hosts,
      get index() {
        return index;
      },
      stop: stop
    };
  }

  // ── scatter ───────────────────────────────────────────────

  function scatter(target, options) {
    var hosts = requireHosts(target, "scatter");
    var opts = options || {};
    var reach = opts.distance === undefined ? 1 : Number(opts.distance);
    var duration = opts.duration === undefined ? 650 : opts.duration;
    var on = opts.on || "auto";
    var hover = on === "hover" || (on === "auto" && Boolean(global.matchMedia) &&
      global.matchMedia("(hover: hover)").matches);
    var listeners = [];
    var focusable = [];
    var open = false;
    var stopped = false;
    var owner = motionOwner(1);
    var easing = "cubic-bezier(0.2, 0.9, 0.25, 1.25)";
    var away = new Map();
    var returning = 0;

    /* 되풀이하는 움직임(wave)은 transition을 덮어, 돌아오기 시작할 때 다시 돌리면 자모가 한 프레임에 제자리로 튄다. 다 돌아온 뒤에 다시 돌린다. */
    function resume() {
      away.forEach(function (transition, node) {
        if (owner.nodes.has(node)) { setMotion(owner, node, "", "", transition); }
      });
      away.clear();
    }

    function apply() {
      var still = prefersReducedMotion();
      var last = 0;
      clearTimeout(returning);
      hosts.forEach(function (host) {
        jamoNodes(host).forEach(function (node, order) {
          var glyph = glyphIndexOf(node);
          var transition = ["translate, rotate", duration + "ms", easing, glyph * 25 + "ms"];
          if (!open || still) {
            if (away.has(node)) {
              away.set(node, transition);
              last = Math.max(last, glyph * 25);
            }
            setMotion(owner, node, "", "", transition, away.has(node));
            return;
          }
          away.set(node, transition);
          var seed = jamoSeed(node, order);
          var step = roleStep(node);
          var dx;
          var dy;
          var turn;
          if (step === 0) {
            dx = -(0.2 + seed * 0.3);
            dy = -(0.18 + seed * 0.25);
            turn = -(8 + seed * 16);
          } else if (step === 1) {
            dx = 0.18 + seed * 0.3;
            dy = (seed - 0.5) * 0.4;
            turn = 6 + seed * 14;
          } else {
            dx = (seed - 0.5) * 0.4;
            dy = 0.22 + seed * 0.25;
            turn = (seed - 0.5) * 30;
          }
          setMotion(owner, node, (dx * reach).toFixed(3) + "em " + (dy * reach).toFixed(3) + "em", turn.toFixed(1) + "deg", transition);
        });
      });
      if ((!open || still) && away.size) { returning = setTimeout(resume, Number(duration) + last + 20); }
    }

    function set(next) {
      if (stopped) { return; }
      open = Boolean(next);
      hosts.forEach(function (host) {
        scatterClass(host, owner, open);
      });
      apply();
    }

    hosts.forEach(function (host) {
      if (hover) {
        listen(listeners, host, "pointerenter", function () { set(true); });
        listen(listeners, host, "pointerleave", function () { set(false); });
      }
      ensureFocusable(host, focusable);
      listen(listeners, host, RENDER_EVENT, function (event) {
        if (event.target === host) {
          releaseMotion(owner);
          away.clear();
          if (open) { apply(); }
        }
      });
    });
    /* 올리기로 여닫는 동안에는 click을 세지 않는다. 뒤따르는 click이 여닫을 키는 여기서 세지 않는다. */
    listenPress(listeners, hosts, function () {
      if (!hover) { set(!open); }
    }, function (clicks) {
      if (hover || !clicks) { set(!open); }
    }).forEach(function (node) {
      listen(listeners, node, "blur", function () { set(false); });
    });

    return {
      hosts: hosts,
      get open() {
        return open;
      },
      set: set,
      toggle: function () {
        set(!open);
        return open;
      },
      stop: function () {
        if (stopped) { return; }
        stopped = true;
        clearTimeout(returning);
        away.clear();
        unlistenAll(listeners);
        releaseFocusable(focusable);
        releaseAndSettle(owner);
        open = false;
        hosts.forEach(function (host) { scatterClass(host, owner, false); });
      }
    };
  }

  // ── magnet ────────────────────────────────────────────────

  function nextFrame(fn) {
    return typeof global.requestAnimationFrame === "function"
      ? global.requestAnimationFrame(fn)
      : setTimeout(fn, 16);
  }

  function cancelFrame(id) {
    if (typeof global.cancelAnimationFrame === "function") {
      global.cancelAnimationFrame(id);
    } else {
      clearTimeout(id);
    }
  }

  /* WebKit은 개별 translate·rotate가 0으로 돌아와도 넓어진 스크롤 영역을 줄이지 않는다 — 음절 상자(transform이 없는 조상)의
   * transform을 한 번 바꿨다 같은 작업 안에 되돌리면 그 바탕 요소 전체를 다시 잰다. transition으로 돌아오는 움직임은 코어가
   * transitionend에서 같은 일을 한다(font-kku.js nudgeBoxes). 자석은 프레임마다 인라인 값을 써서 끝 사건이 없고, 멈추기(stop)는
   * 인라인 값을 지워 자모가 바로 제자리로 오므로 여기서 한다. 코어와 같은 규칙: WebKit 엔진에서만, 줄 덩이마다 상자 하나, transform
   * 하나만 CSSOM으로 바꾸고 값·우선순위째 되돌린다(transition은 그대로, style 속성 글은 쓰지 않는다 — CSP style-src), 이미 transform이
   * 있거나 transform을 transition하는 상자는 건너뛴다. */
  function webkitEngine() {
    var ua = (global.navigator && global.navigator.userAgent) || "";
    return /AppleWebKit\//.test(ua) && !/(?:Chrome|Chromium|Edg|OPR|SamsungBrowser)\//.test(ua);
  }

  /* transform을 transition하는지 — all·transform·-webkit-transform, 시간이나 늦춤이 0보다 크면(시간 0 + 늦춤도 transition이 선다) */
  function transitionsTransform(style) {
    var names = String(style.transitionProperty || "").split(",");
    var times = String(style.transitionDuration || "0s").split(",");
    var delays = String(style.transitionDelay || "0s").split(",");
    return names.some(function (name, i) {
      var trimmed = name.trim();
      return (trimmed === "all" || trimmed === "transform" || trimmed === "-webkit-transform") &&
        (parseFloat(times[i % times.length]) > 0 || parseFloat(delays[i % delays.length]) > 0);
    });
  }

  function settleParents(nodes) {
    if (!nodes.length || !webkitEngine()) {
      return;
    }
    var roots = [];
    var ready = [];
    nodes.forEach(function (node) {
      var box = node && typeof node.closest === "function" ? node.closest('[part~="glyph"]') : null;
      if (!box || box === node || !box.style || box.isConnected === false) {
        return;
      }
      /* 줄 덩이(part="line", 줄바꿈마다)마다 상자 하나 — 상자 하나로 그 줄 덩이만 다시 잰다 */
      var root = typeof box.closest === "function" ? box.closest('[part="line"]') || box.closest('[part="root"]') || box.parentElement : null;
      if (roots.indexOf(root) >= 0) {
        return;
      }
      var view = box.ownerDocument && box.ownerDocument.defaultView;
      var style = view && typeof view.getComputedStyle === "function" ? view.getComputedStyle(box) : null;
      if (style && (style.transform !== "none" || transitionsTransform(style))) {
        return;
      }
      roots.push(root);
      ready.push(box);
    });
    if (!ready.length) {
      return;
    }
    var saved = ready.map(function (box) {
      return [box.hasAttribute("style"), box.style.getPropertyValue("transform"), box.style.getPropertyPriority("transform")];
    });
    ready.forEach(function (box) { box.style.setProperty("transform", "translateZ(0)", "important"); });
    void ready[0].offsetWidth;
    ready.forEach(function (box, i) {
      if (saved[i][1]) {
        box.style.setProperty("transform", saved[i][1], saved[i][2]);
      } else {
        box.style.removeProperty("transform");
      }
      if (!saved[i][0] && box.getAttribute("style") === "") {
        box.removeAttribute("style");
      }
    });
  }

  /* 움직임을 거두고(releaseMotion) 그 자모의 바탕 요소를 다시 재게 한다 — 인라인 값을 지우면 transition 없이 바로 제자리라 끝 사건이 없다 */
  function releaseAndSettle(owner) {
    var nodes = [];
    owner.nodes.forEach(function (node) { nodes.push(node); });
    releaseMotion(owner);
    settleParents(nodes);
  }

  /* 자모 중심은 커서가 들어올 때 한 번 재고(다시 그려지면 다시), 매 프레임 조금씩 따라간다. */
  function magnet(target, options) {
    var hosts = requireHosts(target, "magnet");
    var opts = options || {};
    var reachEm = opts.reach === undefined ? 1.3 : Number(opts.reach);
    var strength = opts.strength === undefined ? 0.55 : Number(opts.strength);
    var listeners = [];
    var controllers = hosts.map(function (host) {
      var area = opts.area || host;
      var items = [];
      var pointer = null;
      var frame = 0;
      var owner = motionOwner(2);

      function scroll() {
        return { x: global.scrollX || 0, y: global.scrollY || 0 };
      }
      function measure() {
        var size = parseFloat(global.getComputedStyle ? global.getComputedStyle(host).fontSize : "16") || 16;
        var offset = scroll();
        releaseAndSettle(owner);
        endReturned();
        rested = [];
        items = jamoNodes(host).map(function (node) {
          var box = node.getBoundingClientRect();
          return { node: node, x: box.left + box.width / 2 + offset.x, y: box.top + box.height / 2 + offset.y, dx: 0, dy: 0, size: size };
        });
      }
      var rested = [];
      function place(item) {
        item.moved = true;
        setMotion(owner, item.node, item.dx.toFixed(1) + "px " + item.dy.toFixed(1) + "px", (item.dx * 0.6).toFixed(1) + "deg", ["none", "0s", "linear", "0s"]);
      }
      function tick() {
        frame = 0;
        var moving = false;
        items.forEach(function (item) {
          var tx = 0;
          var ty = 0;
          if (pointer) {
            var ax = item.x - pointer.x;
            var ay = item.y - pointer.y;
            var distance = Math.sqrt(ax * ax + ay * ay) || 1;
            var force = Math.max(0, 1 - distance / (item.size * reachEm));
            tx = (ax / distance) * force * force * item.size * strength;
            ty = (ay / distance) * force * force * item.size * strength;
          }
          item.dx += (tx - item.dx) * 0.2;
          item.dy += (ty - item.dy) * 0.2;
          if (Math.abs(tx - item.dx) > 0.1 || Math.abs(ty - item.dy) > 0.1) {
            moving = true;
          }
          if (Math.abs(tx) < 0.1 && Math.abs(ty) < 0.1 && Math.abs(item.dx) < 0.1 && Math.abs(item.dy) < 0.1) {
            /* 제자리에 돌아왔다 — 인라인 값을 지워 자모 움직임이 다시 돈다 */
            if (item.moved) {
              rested.push(item.node);
              item.moved = false;
            }
            item.dx = 0;
            item.dy = 0;
            setMotion(owner, item.node, "", "");
            return;
          }
          place(item);
        });
        if (moving) {
          frame = nextFrame(tick);
        } else if (rested.length) {
          /* 움직임이 멎을 때 한 번 — 프레임마다 하면 긴 페이지에서 강제 배치가 프레임을 떨군다 */
          settleParents(rested.splice(0));
        }
      }
      function wake() {
        if (!frame) {
          frame = nextFrame(tick);
        }
      }
      listen(listeners, area, "pointerenter", function () {
        if (!prefersReducedMotion()) {
          measure();
        }
      });
      listen(listeners, area, "pointermove", function (event) {
        if (prefersReducedMotion() || pausedBy(host)) {
          return;
        }
        if (!items.length) {
          measure();
        }
        var offset = scroll();
        pointer = { x: event.clientX + offset.x, y: event.clientY + offset.y };
        wake();
      });
      listen(listeners, area, "pointerleave", function () {
        pointer = null;
        wake();
      });
      listen(listeners, host, RENDER_EVENT, function (event) {
        if (event.target === host) {
          /* 자모 노드가 그대로인 다시 그리기(Firefox 칸 그림만 바뀜 등)는 제자리만 다시 재고 밀어 둔 자리는 둔다 — 같은 작업 안에서
           * 다시 놓으니 자모가 제자리로 튀었다가 다시 밀려 나가지 않는다 */
          var nodes = jamoNodes(host);
          var kept = items.length === nodes.length && items.every(function (item, i) { return item.node === nodes[i]; }) ? items : null;
          releaseMotion(owner);
          items = [];
          if (pointer && !prefersReducedMotion()) {
            measure();
            if (kept) {
              items.forEach(function (item, i) {
                item.dx = kept[i].dx;
                item.dy = kept[i].dy;
                if (kept[i].moved) { place(item); }
              });
            }
            wake();
          }
        }
      });
      return {
        stop: function () {
          if (frame) {
            cancelFrame(frame);
            frame = 0;
          }
          releaseAndSettle(owner);
          rested = [];
          items = [];
        }
      };
    });

    return {
      hosts: hosts,
      stop: function () {
        unlistenAll(listeners);
        controllers.forEach(function (controller) {
          controller.stop();
        });
      }
    };
  }

  // ── shuffle ───────────────────────────────────────────────

  function makeSeed() {
    return "kku-" + Math.floor(Math.random() * 0x7fffffff).toString(36);
  }

  function shuffle(target, options) {
    var hosts = requireHosts(target, "shuffle");
    var opts = options || {};
    var on = opts.on === undefined ? "click" : opts.on;
    var every = Number(opts.every) || 0;
    var listeners = [];
    var focusable = [];
    var initial = hosts.map(function (host) { return host.getAttribute(optionAttr(host, "seed")); });
    var drawnSeeds = hosts.map(function (host) { return drawnOptions(host).seed; });
    var current = initial[0];
    var later = scheduler(function () {
      return documentHidden() || hosts.some(pausedBy);
    }, hosts);

    if (opts.jamoSeeds !== false) {
      hosts.forEach(function (host) {
        var name = optionAttr(host, "jamo-seeds");
        if (host.getAttribute(name) === null) {
          host.setAttribute(name, "");
          redrawKept(host, drawnOptions(host));
        }
      });
    }

    function reseed(seed) {
      var next = seed === undefined || seed === null || seed === ""
        ? (typeof opts.seed === "function" ? String(opts.seed()) : makeSeed())
        : String(seed);
      current = next;
      hosts.forEach(function (host) {
        host.setAttribute(optionAttr(host, "seed"), next);
        redrawKept(host, drawnOptions(host));
      });
      if (typeof opts.onSeed === "function") {
        opts.onSeed(next);
      }
      return next;
    }

    function reset() {
      current = initial[0];
      hosts.forEach(function (host, i) {
        if (initial[i] === null) {
          host.removeAttribute(optionAttr(host, "seed"));
        } else {
          host.setAttribute(optionAttr(host, "seed"), initial[i]);
        }
        var drawn = drawnOptions(host);
        delete drawn.seed;
        if (drawnSeeds[i] !== undefined) { drawn.seed = drawnSeeds[i]; }
        redrawKept(host, drawn);
      });
      if (typeof opts.onSeed === "function") {
        opts.onSeed(current);
      }
      return current;
    }

    /* 섞으면 누른 글자 노드가 사라진다. click을 돌리는 동안 사라지면 WebKit은 단추의 제출과 summary의 펼침을 건너뛰고, 문서에서
     * 링크를 가로채는 라우터는 누른 자리에서 a를 찾지 못한다. 단추와 링크에서는 그 일이 끝난 뒤 섞는다. */
    var pressed = 0;
    function press() {
      if (hosts.some(presser)) {
        clearTimeout(pressed);
        pressed = setTimeout(reseed, 0);
      } else {
        reseed();
      }
    }

    if (on === "click") {
      hosts.forEach(function (host) { ensureFocusable(host, focusable); });
      listenPress(listeners, hosts, press, function (clicks) {
        if (!clicks) { press(); }
      });
    } else if (on === "hover") {
      hosts.forEach(function (host) {
        listen(listeners, host, "pointerenter", function () { reseed(); });
      });
    }

    if (every > 0) {
      (function tick() {
        later(function () {
          if (!prefersReducedMotion()) {
            reseed();
          }
          tick();
        }, every);
      })();
    }

    return {
      hosts: hosts,
      get seed() {
        return current;
      },
      reseed: reseed,
      reset: reset,
      stop: function () {
        later.stop();
        clearTimeout(pressed);
        unlistenAll(listeners);
        releaseFocusable(focusable);
      }
    };
  }

  // ── replay ────────────────────────────────────────────────

  /* 한 번 도는 움직임(assemble·drop 등)을 처음부터: 다시 그리면 자모 노드가 새로 생긴다.
   * seed="auto"면 다시 그릴 때 씨앗도 새로 뽑는다. */
  function replay(target) {
    var FontKku = runtime();
    var hosts = toHosts(target);
    if (FontKku && typeof FontKku.refresh === "function") {
      hosts.forEach(function (host) {
        FontKku.refresh(host, drawnOptions(host));
      });
    }
    return hosts;
  }

  // ── 선언형 연결 ───────────────────────────────────────────

  var FX_NAMES = ["type", "scatter", "magnet", "shuffle"];
  /* 효과마다 제가 읽는 속성 */
  var FX_INPUTS = { type: ["data-kku-phrases", "data-kku-caret"], scatter: ["data-kku-scatter"], magnet: [], shuffle: ["data-kku-shuffle"] };
  var BOUND = [];
  var BINDING = new WeakSet();

  function boundEntry(host) {
    for (var i = 0; i < BOUND.length; i += 1) {
      if (BOUND[i].host === host) {
        return BOUND[i];
      }
    }
    return null;
  }

  function warn(message) {
    if (typeof console !== "undefined" && console.warn) {
      console.warn(message);
    }
  }

  function shuffleOptions(value) {
    var options = { on: null };
    String(value || "click").split(/\s+/).filter(Boolean).forEach(function (token) {
      if (/^\d+$/.test(token)) {
        options.every = parseInt(token, 10);
      } else if (token === "click" || token === "hover") {
        options.on = token;
      }
    });
    return options;
  }

  /* 문서 감시에는 그림자 트리 안의 변경이 오지 않는다. 각 트리를 한 번씩,
   * 중첩된 그림자 트리의 바깥 요소가 지워지는 곳까지 지켜본다. 효과를 고르는 속성이 바뀌는 것도 함께 본다. */
  var reapers = new Map();
  function watchRemovals(host, used) {
    if (typeof global.MutationObserver !== "function") { return; }
    var node = host;
    while (node) {
      var root = typeof node.getRootNode === "function" && node.getRootNode();
      if (!root || root.nodeType !== 11) { root = node.ownerDocument || global.document; }
      if (!root || (used ? used.has(root) : reapers.has(root))) { return; }
      if (used) { used.add(root); }
      if (!reapers.has(root)) {
        var observer = new global.MutationObserver(checkRemovals);
        observer.observe(root, { childList: true, subtree: true, attributes: true,
          attributeFilter: ["data-kku-fx", "data-kku-phrases", "data-kku-caret", "data-kku-scatter", "data-kku-shuffle"] });
        reapers.set(root, observer);
      }
      node = root.nodeType === 11 ? root.host : null;
    }
  }

  function checkRemovals(records) {
    followAttributes(records);
    if (records.some(function (record) { return record.removedNodes.length; })) {
      /* 옮겨 붙인 요소는 연결을 유지하고 새 트리에서 지켜본다. */
      dropBindings(function (host) { return host.isConnected === false; }, park);
    }
    if (parked.size) { welcomeBack(); }
  }

  /* 떼어서 멈춘 요소. 탭이나 모달이 보관했다가 다시 붙이면 효과를 다시 단다. 버린 요소를 붙잡지 않게 약한 참조로 둔다. */
  var parked = new Set();

  function park(host) {
    /* 문장을 지정하지 않은 type은 치다 만 글이 원문이 되어 있어 되살리지 않는다. */
    if (typeof WeakRef !== "function" || (/(^|[\s,])type([\s,]|$)/i.test(host.getAttribute("data-kku-fx") || "") && !typePhrases(host).length)) {
      return;
    }
    parked.add(new WeakRef(host));
  }

  /* 사라졌거나 pick이 고른 요소를 보관 목록에서 뺀다. */
  function unpark(pick) {
    var picked = [];
    parked.forEach(function (ref) {
      var host = ref.deref();
      if (host && !pick(host)) { return; }
      parked.delete(ref);
      if (host) { picked.push(host); }
    });
    return picked;
  }

  function welcomeBack() {
    unpark(function (host) { return host.isConnected; }).forEach(function (host) {
      if (host.getAttribute("data-kku-fx") !== null) { bindHost(host); }
    });
    /* 기다릴 요소가 없으면 그 때문에 남긴 감시를 걷는다. */
    if (!parked.size) { dropBindings(function () { return false; }); }
  }

  function typePhrases(host) {
    return String(host.getAttribute("data-kku-phrases") || "").split("|").filter(function (phrase) {
      return phrase.trim() !== "";
    });
  }

  /* 붙인 뒤에 바뀐 속성을 따른다. 빠졌거나 제가 읽는 속성이 바뀐 효과만 떼고 없는 효과만 단다 — 자석을 더했다고 치던 글이 처음으로 돌아가지
   * 않는다. 같은 값을 다시 적은 것은 바뀐 것이 아니다. */
  function followAttributes(records) {
    var changed = new Set();
    records.forEach(function (record) {
      if (record.type === "attributes" && record.target.isConnected !== false) { changed.add(record.target); }
    });
    changed.forEach(function (host) {
      var entry = boundEntry(host);
      if (!entry) { return; }
      var names = effectNames(host);
      entry.controllers.slice().forEach(function (effect) {
        if (names.indexOf(effect.name) >= 0 && effect.inputs === effectInputs(host, effect.name)) { return; }
        entry.controllers.splice(entry.controllers.indexOf(effect), 1);
        effect.stop();
        if (effect.settle) { effect.settle(); }
      });
      attachEffects(host, entry.controllers);
    });
  }

  function effectNames(host) {
    return String(host.getAttribute("data-kku-fx") || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  }

  function effectInputs(host, name) {
    return FX_INPUTS[name].map(function (attribute) { return host.getAttribute(attribute) || ""; }).join("\n");
  }

  function attachEffects(host, controllers) {
    function attach(name, controller, settle) {
      controllers.push({ name: name, inputs: effectInputs(host, name), stop: controller.stop, settle: settle });
    }
    effectNames(host).forEach(function (name) {
      if (FX_NAMES.indexOf(name) === -1) {
        warn("font-kku-fx: unknown effect \"" + name + "\" (" + FX_NAMES.join(", ") + ")");
        return;
      }
      if (controllers.some(function (effect) { return effect.name === name; })) { return; }
      if (name === "type") {
        var phrases = typePhrases(host);
        phrases = phrases.length ? phrases : [readText(host)];
        var typing = type(host, phrases, {
          caret: host.getAttribute("data-kku-caret") || ""
        });
        /* 치는 도중에 속성이 바뀌어 멈추면 글이 반쯤 친 채 남지 않게 한다. 타자가 쓴 글이 아니면 페이지가 함께 넣은 새 글이라 그대로 둔다 */
        attach(name, typing, function () {
          var text = readText(host);
          if (text !== phrases[typing.index] && text.trim() === TYPED.get(host).trim()) {
            setText(host, phrases[typing.index], drawnOptions(host));
          }
        });
      } else if (name === "scatter") {
        attach(name, scatter(host, { on: host.getAttribute("data-kku-scatter") || "auto" }));
      } else if (name === "magnet") {
        attach(name, magnet(host));
      } else {
        attach(name, shuffle(host, shuffleOptions(host.getAttribute("data-kku-shuffle"))));
      }
    });
  }

  function bindHost(host) {
    /* type의 첫 글과 shuffle의 jamo-seeds가 동기 render 사건을 다시 일으킬 수 있다. */
    if (BINDING.has(host) || boundEntry(host)) {
      return;
    }
    var controllers = [];
    BINDING.add(host);
    try {
      attachEffects(host, controllers);
      watchRemovals(host);
      BOUND.push({ host: host, controllers: controllers });
    } catch (error) {
      controllers.forEach(function (controller) { controller.stop(); });
      throw error;
    } finally {
      BINDING.delete(host);
    }
  }

  function scopeHosts(root) {
    var scope = root || global.document;
    if (!scope) {
      return [];
    }
    var hosts = typeof scope.querySelectorAll === "function"
      ? Array.prototype.slice.call(scope.querySelectorAll("[data-kku-fx]"))
      : [];
    if (typeof scope.getAttribute === "function" && scope.getAttribute("data-kku-fx") !== null) {
      hosts.unshift(scope);
    }
    return hosts;
  }

  /* root(기본 document) 안의 data-kku-fx 바탕 요소에 효과를 단다. 이미 단 요소는 건너뛴다. */
  function bind(root) {
    var hosts = scopeHosts(root);
    hosts.forEach(bindHost);
    return hosts;
  }

  function contains(root, host) {
    return !root || root === host || (typeof root.contains === "function" && root.contains(host));
  }

  function dropBindings(drop, keep) {
    var removed = [];
    var used = new Set();
    BOUND = BOUND.filter(function (entry) {
      if (!drop(entry.host)) {
        watchRemovals(entry.host, used);
        return true;
      }
      entry.controllers.forEach(function (controller) {
        controller.stop();
      });
      removed.push(entry.host);
      if (keep) { keep(entry.host); }
      return false;
    });
    reapers.forEach(function (observer, root) {
      /* 보관한 요소가 돌아올 수 있는 동안에는 붙어 있는 트리를 계속 지켜본다. */
      if (!used.has(root) && !(parked.size && root.isConnected !== false)) {
        observer.disconnect();
        reapers.delete(root);
      }
    });
    return removed;
  }

  /* root(기본 전부) 안의 효과를 멈추고 뗀다. 다시 bind하면 새로 단다. */
  function unbind(root) {
    /* 떼어 둔 요소는 문서 안에 없지만, 문서의 효과를 모두 끄면 함께 끈다. */
    unpark(function (host) { return contains(root, host) || host.ownerDocument === root; });
    return dropBindings(function (host) { return contains(root, host); });
  }

  var FontKkuFx = {
    typingFrames: typingFrames,
    transitionFrames: transitionFrames,
    type: type,
    scatter: scatter,
    magnet: magnet,
    shuffle: shuffle,
    replay: replay,
    bind: bind,
    unbind: unbind
  };

  /* 같은 페이지에 두 번 실행돼도(한 줄 설치 + ESM import) 하나만 묶는다. */
  var earlier = pageGlobal("FontKkuFx");
  if (earlier && typeof earlier.bind === "function") {
    FontKkuFx = earlier;
  } else {
    global.FontKkuFx = FontKkuFx;
    var config = pageGlobal("FontKkuFxConfig") || {};
    var doc = global.document;
    if (config.autoBind !== false && doc && typeof doc.addEventListener === "function") {
      var start = function () {
        bind(doc);
      };
      if (doc.readyState === "loading") {
        doc.addEventListener("DOMContentLoaded", start);
      } else {
        start();
      }
      /* 나중에 그려진(또는 처음 그려진) 바탕 요소 — 런타임의 그리기 이벤트는 거품이 올라온다. */
      doc.addEventListener(RENDER_EVENT, function (event) {
        var host = event.target;
        if (host && typeof host.getAttribute === "function" && host.getAttribute("data-kku-fx") !== null &&
            doc.readyState !== "loading") {
          bindHost(host);
        }
      });
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontKkuFx;
  }
})(typeof window !== "undefined" ? window : globalThis);
