(function () {
  "use strict";

  window.FontKkuDemo.renderNav("apps");
  window.FontKkuApps.applyNoFont();

  var keys = document.querySelector("[data-ime-keys]");
  var output = document.querySelector("[data-ime-out]");
  var sign = document.querySelector("[data-ime-sign]");
  var buttons = document.querySelectorAll("[data-ime-layout]");
  var layout = "dubeol";
  var edited = false;

  function draw() {
    var text = window.FontKkuIme.convert(keys.value, layout);
    window.FontKku.refresh(output, { text: text || " " });
    sign.hidden = !text.trim();
    sign.href = "./sign.html#" + new URLSearchParams({ t: text, k: layout });
  }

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
