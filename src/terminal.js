(function () {
  "use strict";

  window.FontKkuDemo.renderNav("terminal");

  var input = document.querySelector("[data-banner-input]");
  var output = document.querySelector("[data-bot-preview]");
  var plain = document.querySelector('[data-copy="#banner-output"]');
  var fenced = document.querySelector("[data-banner-fenced]");

  function draw() {
    var value = input.value;
    var empty = !value.trim();
    output.textContent = empty ? "" : window.FontKku.renderText(value).join("\n");
    output.setAttribute("aria-label", empty ? "빈 배너" : value + " 두 줄 배너");
    plain.disabled = fenced.disabled = empty;
  }

  input.addEventListener("input", draw);
  document.querySelectorAll("[data-banner-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
      input.value = button.textContent;
      draw();
    });
  });
  fenced.addEventListener("click", function () {
    window.FontKkuSite.copyText("```\n" + output.textContent + "\n```", fenced);
  });
  draw();
})();
