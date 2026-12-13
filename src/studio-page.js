(function () {
  "use strict";
  window.FontKkuDemo.renderNav("font-studio");
  var params = new URLSearchParams(location.search);
  var url = new URL("./lib/studio/index.html", location.href);
  url.hash = location.hash;
  var options = { studioUrl: url.href };
  // 문장은 주소에 남기지 않고 그린 칸과 함께 한 번만 건넨다. 주소로 지정한 문장이 우선이다.
  if (location.hash === "#draw" && !params.has("text")) {
    try {
      var draft = JSON.parse(localStorage.getItem("font-kku:studio-handoff"));
      if (draft && draft.v === 1 && (draft.from === "landing" || draft.from === "handwriting") &&
          typeof draft.text === "string" &&
          Date.now() - draft.at < 600000) options.text = draft.text;
    } catch (error) { /* 저장소를 쓸 수 없어도 직접 그리기는 열린다. */ }
  }
  ["font", "src", "text"].forEach(function (key) {
    if (params.has(key)) options[key] = params.get(key);
  });
  // 0.1.5 작업실은 font가 없는 문서에 기본 세벌식 디자인을 건다. sebul과 옛 별칭은 명시한 글꼴이다.
  if (options.font?.trim().toLowerCase() === "auto") delete options.font;
  // 글꼴 견본의 기본 예문은 해당 링크로 막 진입한 한 번에만 사용한다.
  var sample;
  try {
    var sampleKey = "font-kku:pick-sample";
    var raw = sessionStorage.getItem(sampleKey);
    sessionStorage.removeItem(sampleKey);
    var picked = raw && JSON.parse(raw);
    if (picked && picked.search === location.search && typeof picked.text === "string" &&
        Date.now() >= picked.at && Date.now() - picked.at < 30000) sample = picked.text;
  } catch (_) { /* 예문 없이 작업실을 연다. */ }
  // 입력한 문장은 새 미리보기에만 사용한다. 직접 지정한 값과 저장·복구할 작업을 우선한다.
  if (options.text === undefined && !options.src && location.hash !== "#device") {
    var phrase = window.FontKkuDemo.readPhrase();
    if (!phrase || !phrase.trim()) phrase = sample;
    try {
      if (phrase && !localStorage.getItem("font-kku-font-studio-v2") &&
          !localStorage.getItem("font-kku-font-studio-v2:pending")) {
        options.text = window.FontKkuDemo.previewText(phrase);
      }
    } catch (_) { /* 저장 상태를 확인할 수 없으면 작업실의 기본 동작을 유지한다. */ }
  }
  // ?page= and ?mode= open a studio page and view; mount() rejects unknown values, so pass only the ones it takes.
  if (["design", "edit", "sheet", "review"].indexOf(params.get("page")) >= 0) options.page = params.get("page");
  if (["easy", "precise"].indexOf(params.get("mode")) >= 0) options.mode = params.get("mode");
  var status = document.querySelector("[data-studio-load-status]");
  var studio = window.FontKkuStudio.mount(document.querySelector("[data-studio-host]"), options);
  // The site owns navigation; editing, project storage and export belong to the packaged UI.
  window.fontKkuStudio = studio;
  studio.ready.then(function () {
    status.hidden = true;
    return studio.setBoundaries(document.documentElement.dataset.demoBoundaries === "on");
  }).catch(function () {
    status.textContent = "글꼴 작업실을 열지 못했습니다. 페이지를 새로 고쳐 주세요.";
    status.hidden = false;
  });
  document.addEventListener("change", function (event) {
    if (event.target.matches("[data-demo-boundary-toggle]")) {
      studio.setBoundaries(event.target.checked).catch(function () {
        status.textContent = "경계 표시를 바꾸지 못했습니다. 페이지를 새로 고쳐 주세요.";
        status.hidden = false;
      });
    }
  });
})();
