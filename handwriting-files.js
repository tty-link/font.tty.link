/* 편집 파일, 설치용 글꼴, 한 탭에서의 전달, 결과 링크는 서로 다른 결과물이다. */
(function (G, P, Tools, Kit) {
  "use strict";
  const filename = pen => (pen.name.trim() || "나의 손글씨").replace(/[\\/:*?"<>|\x00-\x1f]/g, "-");
  const issue = error => error?.name === "QuotaExceededError" || error?.name === "SecurityError"
    ? "이 탭에서 임시로 보관할 공간이 없어요. 편집 파일로 저장해 주세요."
    : (error?.message || "요청을 마치지 못했어요.");

  window.HandwritingFiles = function ({ el, current, save, separate, confirm, warn }) {
    const files = el("files");
    const exportDialog = el("export");
    const share = el("share");
    const data = () => ({ pen: current().pen, text: current().pen.text });
    const projectName = input => {
      const name = input.value.trim() || "나의 손글씨";
      if (name === current().pen.name) return;
      current().update({ name });
      save();
    };
    for (const input of [el("name"), el("family")]) {
      input.addEventListener("change", () => projectName(input));
    }
    el("files-open").addEventListener("click", () => {
      el("name").value = current().pen.name;
      el("file-status").textContent = "";
      files.showModal();
    });
    el("save").addEventListener("click", () => {
      projectName(el("name"));
      const blob = new Blob([JSON.stringify(current().serialize())], { type: "application/json" });
      Tools.download(blob, filename(current().pen) + ".pen.json");
      el("file-status").textContent = "편집 파일에 문장과 원본을 함께 담았어요.";
    });
    el("load").addEventListener("click", () => el("file").click());
    el("file").addEventListener("change", async event => {
      const file = event.target.files[0];
      event.target.value = "";
      if (!file) return;
      try {
        if (file.size > 36 * 1024 * 1024) throw new Error("편집 파일은 36MB까지 열 수 있어요.");
        const json = JSON.parse(await file.text());
        const project = P.create(json?.pen || json, "file");
        if (!files.open) return;
        files.close();
        separate(project.serialize(), "file");
      } catch (error) {
        el("file-status").textContent = error instanceof SyntaxError ? "읽을 수 없는 파일이에요. 손글씨 편집 파일을 골라 주세요." : issue(error);
      }
    });

    for (const button of document.querySelectorAll("#handwriting [data-page]")) {
      button.addEventListener("click", () => {
        const page = button.dataset.page;
        const limit = Tools.textLimits[page];
        const original = current().pen.text.normalize("NFC");
        const text = page === "sign.html" ? original.replace(/[\r\n]+/g, " ") : original;
        if (limit && text.length > limit) {
          warn((page === "sign.html" ? "전광판" : "메모장") + "에는 한글 " + limit.toLocaleString("ko-KR")
            + "자까지 보낼 수 있어요. 원문을 보관한 뒤 문장을 줄여 주세요.");
          return;
        }
        const send = () => {
          try {
            if (exportDialog.open) projectName(el("family"));
            const payload = data();
            if (limit) {
              payload.text = text;
              payload.pen = { ...payload.pen, text };
            }
            Tools.send(page, payload);
          } catch (error) {
            if (exportDialog.open) el("export-status").textContent = issue(error);
            else warn(issue(error));
          }
        };
        if (text !== original) {
          confirm("한 줄로 보낼까요?", "전광판에서는 줄바꿈을 공백으로 표시해요. “" + text + "”", "한 줄로 보내기", send);
        } else send();
      });
    }
    function studio(pen) {
      try {
        Kit.studio(pen);
      } catch (error) {
        warn(issue(error));
      }
    }
    el("studio").addEventListener("click", () => {
      const { pen } = current();
      const letters = Object.keys(pen.cells).filter(G.isLetter);
      if (!letters.length) {
        studio(pen);
        return;
      }
      const cells = Object.fromEntries(Object.entries(pen.cells).filter(([key]) => !G.isLetter(key)));
      confirm("자모만 작업실로 보낼까요?",
        "작업실에서는 한 자씩 그린 " + letters.length + "자와 받침을 붙이는 설정을 열 수 없어요. 손글씨 편집 파일로는 모두 보관할 수 있어요.",
        "자모만 보내기", () => studio({ ...pen, cells, reuse: [] }));
    });

    let result;
    let builtFor;
    let busy = false;
    function resetExport() {
      if (busy) return;
      result = null;
      builtFor = null;
      el("downloads").hidden = true;
      el("export-status").textContent = "";
      el("progress").hidden = true;
    }
    el("coverage").addEventListener("change", resetExport);
    el("family").addEventListener("input", resetExport);
    el("export-open").addEventListener("click", () => {
      if (!busy && builtFor !== current().pen) resetExport();
      if (!busy) el("family").value = current().pen.name;
      exportDialog.showModal();
    });
    el("build").addEventListener("click", async () => {
      resetExport();
      projectName(el("family"));
      const { pen } = current();
      const status = el("export-status");
      const subset = el("coverage").value === "text";
      if (subset && !/[가-힣ㄱ-ㅣ]/.test(pen.text.normalize("NFC"))) {
        status.textContent = "미리 볼 문장에 한글을 먼저 입력해 주세요.";
        return;
      }
      busy = true;
      const controls = exportDialog.querySelectorAll("input, select, button:not([data-close])");
      controls.forEach(control => { control.disabled = true; });
      const progress = el("progress");
      progress.value = 0;
      progress.hidden = false;
      status.textContent = "글자 모양을 준비하고 있어요.";
      try {
        const file = await Kit.exportFont(pen, {
          text: subset ? pen.text : undefined,
          onProgress(value, step) {
            progress.value = value;
            status.textContent = (step === "layout" ? "글자를 배치하고 있어요. " : "윤곽선을 그리고 있어요. ") + Math.round(value * 100) + "%";
          },
        });
        const report = file.report;
        result = file;
        builtFor = pen;
        const notes = [(subset ? "내 문장의 한글 " : "전체 글꼴에서 ") + report.glyphs.toLocaleString("ko-KR") + "자를 담았어요."];
        if (current().pen !== pen) notes.push("만들기 시작한 때의 문장과 모양이에요.");
        if (report.partial.length || report.missing.length) {
          notes.push("일부 획이 빠진 글자 " + report.partial.length + "개, 누락된 글자 " + report.missing.length + "개가 있어요.");
        }
        const excess = report.verticalOverflow;
        if (excess) {
          notes.push("세로 범위를 넘는 글자 " + excess.count + "개 (" + excess.examples.join(" ") +
            "). 획이 잘리면 칸 안으로 옮겨 그리거나 문서에서 줄 간격을 늘려 주세요.");
        }
        if (!file.woff) notes.push("이 브라우저에서는 WOFF를 만들 수 없어요.");
        status.textContent = notes.join(" ");
        el("downloads").hidden = false;
        el("woff").hidden = !file.woff;
      } catch (error) {
        status.textContent = "글꼴을 만들지 못했어요. " + issue(error);
      } finally {
        busy = false;
        progress.hidden = true;
        controls.forEach(control => { control.disabled = false; });
      }
    });
    for (const kind of ["ttf", "woff"]) {
      el(kind).addEventListener("click", () => {
        if (result?.[kind]) Tools.download(new Blob([result[kind]], { type: "font/" + kind }), filename(builtFor) + "." + kind);
      });
    }

    const tool = share.querySelector('[value="tool"]');
    const include = share.querySelector('[value="result"]');
    const status = el("copy-status");
    const url = el("url");
    function showShare() {
      const { pen } = current();
      status.textContent = "";
      url.hidden = true;
      url.value = "";
      el("share-result").hidden = !include.checked;
      el("share-detail").textContent = include.checked
        ? "링크 자체에 아래 문장과 원본이 담겨요. 링크를 아는 누구나 읽고 복제할 수 있어요. 서버에는 저장하지 않아요."
        : "도구만 열려요. 내 문장과 모양은 보내지 않아요." + (include.disabled ? " 두 칸을 채우면 원본도 함께 보낼 수 있어요." : "");
      el("share-name").textContent = pen.name + " · 모양 " + Object.keys(pen.cells).length + "개";
      el("share-text").textContent = pen.text;
      el("copy").textContent = include.checked ? "원본을 포함한 링크 복사" : "도구 주소 복사";
    }
    el("share-open").addEventListener("click", () => {
      tool.checked = true;
      include.disabled = !P.ready(current().pen);
      showShare();
      share.showModal();
    });
    share.addEventListener("change", showShare);
    el("copy").addEventListener("click", async () => {
      const controls = [tool, include, el("copy")];
      const includeResult = include.checked;
      controls.forEach(control => { control.disabled = true; });
      try {
        const address = new URL("./handwriting.html", location.href);
        if (includeResult) address.hash = await Tools.pack("h1", data());
        if (!share.open) return;
        const copied = await Tools.copy(address.href);
        status.textContent = copied ? "복사했어요." : "아래 주소를 선택해 직접 복사하세요.";
        url.value = address.href;
        url.hidden = false;
        if (!copied) url.select();
      } catch (error) {
        status.textContent = issue(error);
      } finally {
        controls.forEach(control => { control.disabled = false; });
        include.disabled = !P.ready(current().pen);
      }
    });
  };
})(window.HandwritingGuide, window.HandwritingProject, window.KkuTools, window.PenKit);
