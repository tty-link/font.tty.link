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
    sign.href = "./sign.html#" + new URLSearchParams({ t: text, k: layout });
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
})();
