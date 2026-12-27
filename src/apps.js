(function () {
  "use strict";

  window.FontKkuDemo.renderNav("apps");
  window.FontKkuApps.applyNoFont();

  var keys = document.querySelector("[data-ime-keys]");
  var output = document.querySelector("[data-ime-out]");
  var sign = document.querySelector("[data-ime-sign]");
  var copy = document.querySelector("[data-ime-copy]");
  var status = document.querySelector("[data-ime-status]");
  var clear = document.querySelector("[data-ime-clear]");
  var english = document.documentElement.getAttribute("data-hangul-font") === "none";
  var text;
  var buttons = document.querySelectorAll("[data-ime-layout]");
  var layout = "dubeol";
  var edited = false;

  function draw() {
    text = window.FontKkuIme.convert(keys.value, layout);
    status.textContent = "";
    clear.disabled = !keys.value;
    copy.disabled = !text.trim();
    window.FontKku.refresh(output, { text: text || " " });
    sign.hidden = !text.trim();
    sign.href = english ? "./sign.html?hangul-font=none" : "./sign.html";
  }

  clear.addEventListener("click", function () {
    keys.value = "";
    edited = true;
    draw();
    keys.focus();
  });
  copy.addEventListener("click", async function () {
    var original = text;
    try {
      await navigator.clipboard.writeText(original);
      if (text === original) status.textContent = english ? "Copied" : "복사했어요.";
    } catch (error) {
      if (text === original) status.textContent = english ? "Select the Korean text and copy it." : "한글을 선택해 직접 복사해 주세요.";
    }
  });
  keys.addEventListener("input", function () {
    edited = true;
    draw();
  });
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      layout = button.dataset.imeLayout;
      // 예문은 어느 배열에서도 ‘안녕하세요’로 읽힌다. 직접 친 키는 바꾸지 않는다.
      if (!edited) keys.value = layout === "dubeol" ? keys.defaultValue : "jfsheamfncj4";
      buttons.forEach(function (other) {
        other.setAttribute("aria-pressed", String(other === button));
      });
      draw();
    });
  });
  draw();

  const groups = Array.from(document.querySelectorAll("[data-filter]"));
  const sections = document.querySelectorAll("[data-category]");
  const cards = document.querySelectorAll(".dir-item, .dir-shortcut");
  const keyboard = document.querySelector(".dir-keyboard");
  const note = document.querySelector("#dir-status");
  const full = document.querySelector("[data-ime-full]");
  let feedback;

  function filter() {
    const choice = location.hash.slice(1);
    const group = groups.some(item => item.dataset.filter === choice) ? choice : "all";
    for (const button of groups) button.setAttribute("aria-pressed", group === button.dataset.filter ? "true" : "false");
    for (const section of sections) {
      section.hidden = group !== "all" && !section.dataset.category.split(" ").includes(group);
    }
    if (choice === "ime-title") {
      keyboard.open = true;
      requestAnimationFrame(() => document.getElementById("ime-title").scrollIntoView({block:"start"}));
    }
  }
  // 같은 앵커에서 다시 눌러도 닫아 둔 맛보기가 열려야 한다.
  document.querySelector('a[href="#ime-title"]').addEventListener("click", event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) keyboard.open = true;
  });
  for (const button of groups) {
    button.onclick = () => {
      const next = button.dataset.filter;
      if (button.getAttribute("aria-pressed") === "true") return;
      history.pushState(null, "", location.pathname + location.search + (next === "all" ? "" : "#" + next));
      filter();
      const size = document.querySelectorAll(".dir-group:not([hidden]) .dir-item").length;
      note.textContent = english ? size + " tools" : size + "개 도구";
      note.classList.remove("dir-pop");
    };
  }
  function notify(message) {
    note.textContent = message;
    note.classList.add("dir-pop");
    clearTimeout(feedback);
    feedback = setTimeout(() => note.classList.remove("dir-pop"), 4400);
  }
  for (const card of cards) {
    const link = card.querySelector("[data-app]");
    const share = card.querySelector(".dir-share");
    if (english && ["type", "memo", "sign", "title"].includes(link.dataset.app)) link.search = "?hangul-font=none";
    share.title = share.getAttribute("aria-label");
    share.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 15l6-6M10 6l2-2a5.65 5.65 0 018 8l-2 2M14 18l-2 2a5.65 5.65 0 01-8-8l2-2"/></svg>';
    share.onclick = async () => {
      const local = location.protocol === "file:";
      const url = local ? link.getAttribute("href") : link.href;
      const ok = await KkuTools.copy(url);
      if (ok) notify(english ? "Tool link copied" : local ? "같은 폴더에서 여는 상대 주소를 복사했어요." : "도구 주소를 복사했어요.");
      else {
        notify(english ? "Copy the link below." : "아래 주소를 복사해 주세요.");
        const field = document.createElement("input");
        field.readOnly = true;
        field.value = url;
        field.setAttribute("aria-label", share.title);
        note.append(field);
        clearTimeout(feedback);
        field.focus();
        field.select();
        field.onblur = () => {
          note.classList.remove("dir-pop");
          field.remove();
        };
      }
    };
  }
  for (const [link, page] of [[full, "type.html"], [sign, "sign.html"]]) {
    link.addEventListener("click", event => {
      if (!text.trim() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const max = KkuTools.textLimits[page];
      if (text.length > max) {
        notify(english ? "Shorten your text to " + max + " Korean characters first." :
          "한글 " + max.toLocaleString("ko-KR") + "자까지 보낼 수 있어요. 문장을 줄여 주세요.");
        return;
      }
      try { KkuTools.send(page, {text, layout}); }
      catch (_) { notify(english ? "Copy the text first. Storage is unavailable." : "보관 공간이 없어요. 한글을 먼저 복사해 주세요."); }
    });
  }
  addEventListener("hashchange", filter);
  filter();
})();
