/* PLAN-READ-001. 조정에 쓴 글과 읽을 글을 분리한다. 참여자 이름을 받지 않고
 * 현재 탭에서만 기록한다. 응답을 마친 뒤에만 조건과 정답을 보여 준다. */
(function () {
  "use strict";
  // 각 줄은 [혼동 짝, 안내문, 문단]. 첫 보기가 정답이며 제시 전에 위치를 바꾼다.
  const sets = {
    14: [
      [
        ["따타", "극국", "밟밥"],
        ["해변 시장은 오전 아홉 시에 엽니다. 과일 가게는 오후 네 시에 먼저 닫습니다.", "과일 가게는 오후 몇 시에 닫나요?", "네 시", "세 시", "다섯 시"],
        ["다람쥐를 찍으려고 숲길에 들어섰다. 흙 위를 가로지른 작은 발자국을 따라 걷다 보니 나무 의자가 나왔다. 잠시 앉아 가방을 열었다. 그제야 사진기를 식탁에 두고 온 생각이 났다.", "무엇을 집에 두고 왔나요?", "사진기", "물병", "지도"]
      ],
      [
        ["상쌍", "눈는", "밤맘"],
        ["공원에서 돗자리를 빌려 드립니다. 한 장당 천 원에 보증금은 삼천 원입니다.", "보증금은 얼마인가요?", "삼천 원", "천 원", "이천 원"],
        ["마을 회관에서 조그마한 그림전이 열렸다. 넓은 방에는 아이들이 그린 바다 그림이 가득했다. 나는 창가에 앉아 노란 배를 그린 동생을 기다렸다. 곧 동생이 연필을 들고 뛰어왔다.", "동생이 그린 것은 무엇인가요?", "노란 배", "하얀 새", "붉은 꽃"]
      ],
      [
        ["꼭곡", "굴글", "닭닥"],
        ["마을 산책은 정원 앞에서 시작합니다. 비가 오면 도서관 안에서 모여 주세요.", "비가 오는 날 어디에서 모이나요?", "도서관", "정원", "정류장"],
        ["책상 위에 작은 상자가 놓여 있었다. 뚜껑을 열자 얇은 종이에 싼 선물이 나왔다. 나는 바닥에 앉아 조심스레 종이를 풀었다. 그 안에는 지난달에 사라진 내 손목시계가 들어 있었다.", "상자에서 무엇이 나왔나요?", "손목시계", "열쇠", "목걸이"]
      ]
    ],
    16: [
      [
        ["타따", "국극", "말맘"],
        ["자전거는 운동장 옆에서 빌릴 수 있습니다. 반납은 남문 앞에서만 받습니다.", "자전거를 어디에 돌려주나요?", "남문 앞", "북문 앞", "운동장 옆"],
        ["동생은 아침부터 마당에 작은 화분을 늘어놓았다. 둘이서 흙을 담고 해바라기 씨를 심었다. 나는 계단에 앉아 나무 팻말을 만들었다. 동생은 물을 주고 화분을 담장 아래에 두었다.", "화분에 무엇을 심었나요?", "해바라기", "나팔꽃", "민들레"]
      ],
      [
        ["빠파", "는눈", "값갑"],
        ["찻잔 만들기 수업은 무료입니다. 재료비 이천 원은 수업 시작 전에 내 주세요.", "재료비는 얼마인가요?", "이천 원", "천 원", "사천 원"],
        ["토요일 아침 파란색 기차가 마을을 떠났다. 창가에 앉은 나는 넓은 들판을 바라보았다. 가방을 열어 할머니가 싸 주신 주먹밥을 꺼냈다. 기차가 강을 건널 때쯤 간식을 모두 먹었다.", "할머니가 챙겨 준 간식은 무엇인가요?", "주먹밥", "옥수수", "고구마"]
      ],
      [
        ["쌍상", "품픔", "밥밤"],
        ["산으로 가는 버스는 오전 아홉 시에 떠납니다. 표는 일곱 시부터 판매합니다.", "버스는 오전 몇 시에 떠나나요?", "아홉 시", "일곱 시", "여덟 시"],
        ["새로 문을 연 가게에서 작은 무대를 만들었다. 얇은 천을 창문에 걸고 긴 의자를 놓았다. 손님이 자리에 앉자 친구가 기타를 꺼냈다. 나는 그 옆에서 우리가 함께 만든 노래를 불렀다.", "친구가 꺼낸 악기는 무엇인가요?", "기타", "피리", "북"]
      ]
    ],
    20: [
      [
        ["땅탕", "꿈끔", "흙흑"],
        ["우산을 한 번 빌리는 데 천 원입니다. 하루가 지나면 삼천 원을 추가로 냅니다.", "우산을 처음 빌릴 때 얼마를 내나요?", "천 원", "이천 원", "삼천 원"],
        ["바람이 강한 날에는 동네 체육관에 간다. 넓은 마룻바닥에 앉아 운동화 끈을 다시 맸다. 친구가 커다란 공을 들고 내 쪽으로 걸어왔다. 우리는 먼저 창을 닫고 농구 연습을 시작했다.", "어떤 운동을 했나요?", "농구", "배구", "축구"]
      ],
      [
        ["파빠", "극국", "밖박"],
        ["공연은 저녁 일곱 시에 시작합니다. 입구는 딱 한 시간 전인 여섯 시에 엽니다.", "입구를 여는 시간은 언제인가요?", "여섯 시", "일곱 시", "여덟 시"],
        ["오늘은 학교에서 작은 장터를 열었다. 나는 흙이 묻은 장난감을 닦아 책상 위에 올려 두었다. 옆자리에 앉은 친구는 오래된 동화책을 가져왔다. 우리는 서로 가져온 물건을 바꿨다.", "친구가 가져온 물건은 무엇인가요?", "동화책", "운동화", "색연필"]
      ],
      [
        ["곡꼭", "눈는", "앉안"],
        ["전시 안내는 강당에서 합니다. 관람을 마치고 기념품은 로비에서 받으세요.", "기념품은 어디에서 받나요?", "로비", "강당", "식당"],
        ["주말에는 가족과 함께 강가로 나갔다. 그늘에 얇은 돗자리를 펴고 둥글게 모여 앉았다. 점심을 먹고 아버지는 낮잠을 주무셨다. 나는 동생과 함께 물가에서 하얀 조약돌을 모았다.", "물가에서 무엇을 모았나요?", "조약돌", "나뭇잎", "조개껍데기"]
      ]
    ]
  };

  function item(task, [text, question, expected, ...rest]) {
    return { task, text, question, expected, choices: [expected, ...rest] };
  }

  function tasks([pairs, notice, story]) {
    return [
      ...pairs.map(([ch, other]) => item("glyph", [ch, "어떤 글자를 보았나요?", ch, other])),
      item("notice", notice), item("passage", story)
    ];
  }

  const practice = [
    item("glyph", ["달", "어떤 글자를 보았나요?", "달", "탈"]),
    item("notice", ["탁구 수업은 목요일에 열립니다.", "탁구 수업은 무슨 요일인가요?", "목요일", "수요일", "금요일"])
  ];

  // 세 번마다 글꼴·순서·문단을 교차하고 이어지는 세 번은 역순을 쓴다.
  // 여섯 번이면 두 조건이 이웃하는 방향도 고르게 나온다.
  function assign(row) {
    const kinds = ["native", "current", "candidate"];
    return [0, 1, 2].map(i => ({
      condition: kinds[(row < 3 ? i + row : 9 - i - row) % 3],
      set: (i + 2 * row) % 3
    }));
  }

  function rotate(values, n) {
    const at = n % values.length;
    return [...values.slice(at), ...values.slice(0, at)];
  }

  const syllables = text => (text.match(/[가-힣]/g) || []).length;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const seconds = ms => (ms / 1000).toFixed(2) + "초";
  const labels = { glyph: "한 글자", notice: "안내문", passage: "문단" };
  const impressions = ["느껴져요", "잘 모르겠어요", "사라졌어요"];

  // 시험을 내는 쪽과 기록을 읽는 쪽이 같은 차례·제시문·정답을 쓴다.
  function matchSpec(row, index, preset) {
    const group = { fixed: "gothic", gothic: "fixed", whisper: "round", horizon: "shout" };
    return {
      condition: rotate(["current", "candidate"], row)[index],
      reference: group[preset] || "fixed",
      expected: (Math.floor((row - 1) / 2) + index) % 2
    };
  }

  function protocol(row, size, preset) {
    return {
      blocks: assign(row - 1).map(pair => ({
        ...pair, items: tasks(sets[size][pair.set]).map(task => ({
          task: task.task, expected: task.expected, choices: task.choices,
          syllables: syllables(task.text)
        }))
      })),
      matches: [0, 1].map(i => matchSpec(row, i, preset)),
      impressions: [...impressions]
    };
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { assign, sets, protocol };
    return;
  }

  window.FontKkuReadingTest = ({ conditions, faces, ready, draw, clear, node, restricted, close }) => {
    const $ = id => document.getElementById(id);
    const body = $("trial-body");
    const heading = $("trial-heading");
    const leave = $("leave-test");
    let cfg, report, block, sequence, current, timing, version = 0;
    let active = false;
    let round = 1;

    function button(id, text, handler, primary = false) {
      const el = node("button", text, primary ? "primary" : "");
      el.id = id;
      el.type = "button";
      el.addEventListener("click", handler);
      return el;
    }

    function stage(title, ...content) {
      version++;
      timing = null;
      for (const paper of body.querySelectorAll(".text")) { clear(paper); }
      heading.textContent = title;
      leave.textContent = active ? "시험 중단" : "비교로 돌아가기";
      body.replaceChildren(...content);
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }

    function forget() {
      report = block = sequence = timing = null;
      current = 0;
      body.replaceChildren();
    }

    const colors = matchMedia("(forced-colors: active)");
    function environment() {
      return {
        width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio,
        forcedColors: colors.matches, background: "white"
      };
    }

    // 쉬는 동안 화면이 바뀌면 resize가 측정 구간 밖에서 끝날 수 있다.
    function checkScreen() {
      if (!block || !timing) { return; }
      const first = report.environment;
      if (innerWidth !== first.width || innerHeight !== first.height || devicePixelRatio !== first.pixelRatio) {
        mark("resize");
      }
      if (colors.matches !== first.forcedColors) { mark("forced-colors"); }
    }

    function setup(input, requestedRound) {
      if (requestedRound != null) { round = Number(requestedRound); }
      cfg = input;
      $("trial").hidden = false;
      const sizes = node("select");
      sizes.id = "test-size";
      for (const key of Object.keys(sets)) { sizes.add(new Option(key + "px", key)); }
      sizes.value = sets[input.size] ? input.size : 16;
      const sizeLabel = node("label", "표시 크기");
      sizeLabel.append(sizes);
      const index = node("input");
      index.type = "number";
      index.min = 1;
      index.max = 9999;
      index.required = true;
      index.value = Number.isInteger(round) && round >= 1 && round <= 9999 ? round : 1;
      index.id = "round";
      const indexLabel = node("label", "진행 차례");
      indexLabel.append(index);
      const controls = node("div", "", "row");
      controls.append(sizeLabel, indexLabel);
      const begin = button("practice", "연습 시작", () => {
        if (!index.reportValidity()) { return; }
        round = index.valueAsNumber;
        cfg = { ...cfg, size: Number(sizes.value) };
        const row = (round - 1) % 6;
        // 조합실에서 받은 낱자 목록과 부분 뽑기 기록은 이 화면에서 그릴 때만 쓴다.
        const { locks, rolls, ...materials } = cfg.mix || {};
        const mix = cfg.mix ? { ...materials, lockCount: Object.keys(locks).length, rollCount: Object.keys(rolls).length } : null;
        report = {
          format: "font-kku-reading-trial", version: 1, row: row + 1,
          settings: { preset: cfg.face.id, size: cfg.size, leading: cfg.leading, reading: cfg.reading, mix },
          environment: environment(),
          blocks: [], matches: [], preference: null, completed: false
        };
        active = true;
        block = null;
        sequence = practice;
        current = 0;
        read();
      }, true);
      stage("읽기 시험",
        node("h3", "이름을 가리고 한 가지씩 읽습니다"),
        node("p", "연습 두 문제 뒤에 세 묶음이 이어집니다. 한 글자씩 고르고, 안내문과 짧은 이야기를 읽은 뒤 질문에 답해 주세요. 끝으로 큰 글씨와 작은 글씨의 짝을 찾습니다."),
        node("p", "읽는 시간과 답하는 시간을 따로 잽니다. 시간제한은 없습니다. 도중에 중단해도 마친 항목을 " + (restricted ? "복사할 수 있습니다." : "내려받을 수 있습니다.")),
        controls,
        node("p", "다음 사람이 읽을 때마다 차례를 하나 올리면 글꼴과 글의 순서가 바뀝니다. 크기마다 글이 다릅니다. 같은 크기로 다시 읽으면 글이 겹칩니다.", "note"),
        node("p", "본시험에서는 쉬는 동안에도 창 크기와 화면 배율을 유지해 주세요. 읽는 조건이 달라진 기록은 집계에서 빠집니다.", "note"),
        node("p", "이름과 연락처는 적지 마세요. 기록은 이 탭에서만 유지됩니다.", "note"),
        begin);
    }

    function beginBlock() {
      const index = report.blocks.length;
      const pair = assign(report.row - 1)[index];
      block = { ...pair, id: cfg.size + "-" + (pair.set + 1), items: [] };
      report.blocks.push(block);
      sequence = tasks(sets[cfg.size][pair.set]);
      current = 0;
      read();
    }

    function pause() {
      const next = report.blocks.length + 1;
      const done = next === 4;
      stage(done ? "글꼴의 인상" : "묶음 " + next + " / 3",
        node("h3", next === 1 ? "연습을 마쳤습니다" : "잠시 쉬어 가세요"),
        node("p", done ? "큰 제목과 작은 견본의 짝을 두 번 찾습니다. 읽기 기록과 따로 살펴봅니다." :
          "글자 세 개와 안내문, 문단을 차례대로 읽습니다. 다 읽었다고 누르면 글이 사라집니다. 문단에서 줄을 놓쳐 다시 찾은 횟수도 기억해 주세요."),
        button("continue", done ? "짝 찾기 시작" : "묶음 시작", done ? matchTitle : beginBlock, true));
    }

    function progress() {
      return (block ? "묶음 " + report.blocks.length + " / 3" : "연습") +
        "  ·  " + (current + 1) + " / " + sequence.length;
    }

    // 실제 자리를 확보하고 서체·배치가 준비될 때까지 견본을 가린다.
    // 도중에 화면을 닫았으면 예전 시계나 그림을 다시 열지 않는다.
    async function present(title, instruction, samples, onShow, retry = false) {
      const readout = node("div", "", "sample-group");
      readout.style.opacity = "0";
      readout.inert = true;
      const waiting = node("p", "글자를 준비하고 있습니다.", "note");
      waiting.setAttribute("role", "status");
      stage(title, node("h3", instruction), readout, waiting);
      const id = version;
      try {
        await Promise.all(samples.map(sample => ready(sample.config || cfg, retry)));
        if (id !== version) { return; }
        for (const sample of samples) {
          if (sample.label) { readout.append(node("span", sample.label, "caption")); }
          const paper = node("div", "", "text target" + (sample.glyph ? " glyph" : ""));
          readout.append(paper);
          const status = draw(paper, sample.text, sample.kind, sample.config || cfg);
          if (sample.kind === "candidate" && block && samples.length === 1) {
            block.active = status.active;
            block.reason = status.reason;
          }
        }
        await document.fonts.ready;
        await frame();
        if (id !== version) { return; }
        const paper = readout.querySelector(".target");
        const rect = paper.getBoundingClientRect();
        if (!rect.width || readout.querySelector("[data-fy-font-pending]")) {
          throw new Error("서체를 준비하지 못했습니다.");
        }
        await frame();
        if (id !== version) { return; }
        waiting.remove();
        readout.style.opacity = "";
        readout.inert = false;
        onShow(paper);
      } catch {
        if (id !== version) { return; }
        const warning = node("p", "글자를 준비할 수 없습니다. 기기와 내장 서체를 확인해 주세요.");
        warning.setAttribute("role", "alert");
        stage("읽기 시험", warning,
          button("retry", "다시 준비하기", () => present(title, instruction, samples, onShow, true)));
      }
    }

    function read() {
      const task = sequence[current];
      const prompt = task.task === "notice" ? task.question :
        task.task === "passage" ? "이야기를 읽고 내용을 기억해 주세요." : "한 글자를 보고 기억해 주세요.";
      present(progress(), prompt,
        [{ kind: block ? block.condition : "native", text: task.text, glyph: task.task === "glyph" }],
        paper => {
          const done = button("read-done", "다 읽었어요", () => respond(task), true);
          body.append(done);
          done.focus({ preventScroll: true });
          // 기다림 안내를 단추로 바꾼 뒤 실제 보이는 폭을 잰다. 연습 중단 기록은 연습 환경을 쓴다.
          const width = paper.getBoundingClientRect().width;
          if (block && report.blocks.length === 1 && current === 0) { report.environment = environment(); }
          timing = { start: performance.now(), width, interruptions: [] };
          checkScreen();
        });
    }

    function respond(task) {
      const { start, width, interruptions } = timing;
      const readMs = Math.round(performance.now() - start);
      const question = node("h3", task.question);
      const choices = node("div", "", "choices " + task.task);
      // 대조군과 특정 정답 위치가 항상 짝지어지지 않게 매번 독립적으로 섞는다.
      const options = [...task.choices];
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      for (const [index, option] of options.entries()) {
        choices.append(button("option-" + index, option, () => record(option)));
      }
      stage(progress(), question, choices, button("skip", "잘 모르겠어요", () => record(null)));
      timing = { start: performance.now(), interruptions };

      function record(answer) {
        const answerMs = Math.round(performance.now() - timing.start);
        const expected = task.expected;
        if (block) {
          checkScreen();
          const entry = {
            task: task.task, index: current + 1, expected, answer, correct: answer === expected,
            readMs, answerMs, width, interruptions, options
          };
          if (task.task === "passage") {
            entry.syllables = syllables(task.text);
            entry.per100Ms = Math.round(readMs * 100 / entry.syllables);
          }
          block.items.push(entry);
        }
        current++;
        const next = () => {
          if (current < sequence.length) { read(); }
          else if (block) { feedback(); }
          else { pause(); }
        };
        if (block) { next(); }
        else {
          stage("연습", node("h3", answer === expected ? "맞았습니다." : "정답은 ‘" + expected + "’입니다."),
            node("p", "연습 기록은 저장하지 않습니다.", "note"),
            button("practice-next", current === sequence.length ? "연습 마치기" : "다음 연습", next, true));
        }
      }
    }

    function feedback() {
      // 검수 사이트의 미리보기에서는 폼 전송이 차단된다. 별도 요청 없이
      // 유효한 입력만 현재 묶음에 적는다.
      const panel = node("div", "", "feedback");
      const scale = node("fieldset");
      const options = node("div", "", "row scale");
      for (let n = 1; n <= 5; n++) {
        const label = node("label");
        const radio = node("input");
        radio.type = "radio";
        radio.name = "fatigue";
        radio.value = n;
        radio.required = true;
        label.append(radio, String(n));
        options.append(label);
      }
      scale.append(node("legend", "눈의 부담은 어땠나요? 1은 편안함, 5는 매우 피곤함입니다."), options);
      const lost = node("input");
      lost.type = "number";
      lost.min = 0;
      lost.required = true;
      lost.id = "refinds";
      lost.inputMode = "numeric";
      const count = node("label", "문단에서 줄을 다시 찾은 횟수");
      count.append(lost);
      const row = node("div", "", "row");
      row.append(count);
      const comment = node("textarea");
      comment.id = "comment";
      comment.rows = 2;
      comment.maxLength = 160;
      comment.autocomplete = "off";
      comment.spellcheck = false;
      const note = node("label", "어느 부분에서 망설였나요? (선택)");
      note.append(comment);
      const submit = button("feedback-done", "묶음 마치기", () => {
        if (!options.querySelector("input").reportValidity() || !lost.reportValidity()) { return; }
        block.fatigue = Number(options.querySelector("input:checked").value);
        block.refinds = lost.valueAsNumber;
        block.comment = comment.value.trim();
        pause();
      }, true);
      lost.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.isComposing) { submit.click(); }
      });
      panel.append(scale, row, note, node("p", "이름이나 연락처는 적지 마세요. 선택한 의견만 기록을 내보낼 때 함께 담습니다.", "note"), submit);
      stage("묶음 " + report.blocks.length + " / 3 · 돌아보기", panel);
    }

    function matchTitle() {
      const index = report.matches.length;
      const { condition: kind, reference, expected } = matchSpec(report.row, index, cfg.face.id);
      const other = faces.get(reference);
      const title = { ...cfg, size: 48 };
      const alternate = { ...title, face: other, mix: other.group === "core" ? null :
        { edition: 2, preset: other.id, seed: 27, family: "base" } };
      const order = rotate([title, alternate], expected);
      const text = { 14: ["밤길", "마음"], 16: ["봄밤", "창문"], 20: ["한강", "고향"] }[cfg.size][index];
      const samples = order.map((config, i) => ({
        kind: "current", text, label: ["제목 가", "제목 나"][i], config
      }));
      samples.push({ kind, text, label: "작은 견본" });
      present("짝 찾기 " + (index + 1) + " / 2", "작은 견본과 같은 글꼴로 쓴 제목은 어느 쪽인가요?", samples, () => {
        const choices = node("div", "", "choices");
        const answers = ["제목 가", "제목 나", "잘 모르겠어요"];
        answers.forEach((label, i) => choices.append(button("title-" + i, label, () => {
          const match = { condition: kind, reference: other.id, expected, answer: i > 1 ? null : i, correct: i === expected };
          report.matches.push(match);
          const prompt = {
            horizon: "가로로 넓은 느낌이 작은 견본에도 남아 있나요?",
            whisper: "손으로 쓴 듯한 받침이 작은 견본에도 남아 있나요?"
          }[cfg.face.id] || "제목의 특징이 작은 견본에서도 느껴지나요?";
          const question = body.querySelector("h3");
          question.textContent = prompt;
          question.tabIndex = -1;
          question.focus();
          choices.replaceChildren();
          impressions.forEach((value, n) => {
            choices.append(button("impression-" + n, value, () => {
              match.impression = value;
              if (index === 0) { matchTitle(); }
              else { preference(); }
            }));
          });
        })));
        body.append(choices);
      });
    }

    function preference() {
      const order = rotate(["current", "candidate"], Math.floor(report.row / 2));
      const samples = order.map((kind, i) => ({ kind, text: "바다 건너 만난 봄밤", label: i === 0 ? "보기 가" : "보기 나" }));
      present("첫인상", "어느 쪽 모양이 더 마음에 드나요?", samples, () => {
        const choices = node("div", "", "choices");
        ["보기 가", "보기 나", "비슷해요"].forEach((value, i) => choices.append(button("prefer-" + i, value, () => {
          report.preference = order[i] || "equal";
          report.completed = true;
          results();
        })));
        body.append(choices);
      });
    }

    function describe(item) {
      const errors = item.items.filter(row => row.task === "glyph");
      const skipped = errors.filter(row => row.answer === null).length;
      const misread = errors.filter(row => row.answer !== null && !row.correct).length;
      const questions = item.items.filter(row => row.task !== "glyph");
      const paragraph = item.items.find(row => row.task === "passage");
      const summary = node("section", "", "result");
      summary.append(node("h3", conditions[item.condition] + " · 글 " + item.id),
        node("p", "한 글자 " + errors.length + "회 중 오독 " + misread + "회, 건너뜀 " + skipped +
          "회 · 내용 정답 " + questions.filter(row => row.correct).length + " / " + questions.length));
      if (paragraph) {
        summary.append(node("p", "문단 " + paragraph.syllables + "음절 " + seconds(paragraph.readMs) +
          " · 100음절당 " + seconds(paragraph.per100Ms)));
      }
      if (item.fatigue) {
        summary.append(node("p", "줄 다시 찾기 " + item.refinds + "회 · 눈의 부담 " + item.fatigue + " / 5"));
      }
      if (item.reason) { summary.append(node("p", item.reason, "note")); }
      if (item.items.some(row => row.interruptions.length)) {
        summary.append(node("p", "측정 중 화면을 벗어나거나 크기가 바뀐 항목이 있습니다.", "note"));
      }
      const details = node("details");
      details.append(node("summary", "문항별 시간과 응답"));
      for (const row of item.items) {
        details.append(node("p", labels[row.task] + " · " + (row.answer ?? "건너뜀") +
          " (정답 " + row.expected + ") · 읽기 " + seconds(row.readMs) + " · 응답 " + seconds(row.answerMs) +
          (row.interruptions.length ? " · 중간에 화면 바뀜" : "")));
      }
      if (item.comment) { details.append(node("p", item.comment)); }
      summary.append(details);
      return summary;
    }

    function serialize(includeComments) {
      return JSON.stringify(report, (key, value) => key === "comment" && !includeComments ? undefined : value, 2);
    }

    function download(includeComments) {
      const data = serialize(includeComments);
      const link = node("a");
      link.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
      link.download = "font-kku-reading-" + report.settings.size + "px-" + report.row + ".json";
      body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }

    function results() {
      active = false;
      const done = report.completed;
      const face = faces.get(report.settings.preset);
      const consent = node("label", "의견도 파일에 담기");
      const check = node("input");
      check.type = "checkbox";
      check.id = "include-comment";
      consent.prepend(check);
      consent.hidden = !report.blocks.some(item => item.comment);
      const actions = node("div", "", "row");
      if (restricted) {
        const data = node("textarea");
        data.id = "record-json";
        data.readOnly = true;
        data.spellcheck = false;
        data.rows = 6;
        data.setAttribute("aria-label", "복사할 읽기 기록 (JSON)");
        data.value = serialize(false);
        check.addEventListener("change", () => { data.value = serialize(check.checked); });
        actions.append(button("select-record", "기록 전체 선택 (JSON)", () => {
          data.focus();
          data.select();
          data.setSelectionRange(0, data.value.length);
        }, true), consent, data, node("p", "전체를 선택한 뒤 기기의 복사 기능으로 기록을 옮기세요.", "note"));
      } else {
        actions.append(button("download", "기록 내려받기 (JSON)", () => download(check.checked), true), consent);
      }
      stage(done ? "읽기 기록" : "중단한 기록",
        node("h3", face.name + " · " + report.settings.size + "px"),
        node("p", "한 번의 시험 기록입니다. 속도, 오독, 내용 이해와 피로도를 따로 살펴보세요. 연습과 직접 입력한 원문은 기록에 담지 않습니다.", "note"),
        node("p", "다음 시험이나 비교로 넘어가면 이 기록을 지웁니다. 필요한 기록은 먼저 " + (restricted ? "복사하세요." : "내려받으세요.")),
        actions,
        ...report.blocks.map(describe));
      if (!report.blocks.length) { body.append(node("p", "본시험을 시작하기 전에 중단했습니다.")); }
      for (const match of report.matches) {
        body.append(node("p", conditions[match.condition] + " · 제목 짝 " +
          (match.correct ? "일치" : match.answer === null ? "건너뜀" : "불일치") +
          (match.impression ? " · 특징이 남았는지 묻는 말에 ‘" + match.impression + "’" : "")));
      }
      if (done) { body.append(node("p", "첫인상 선호 · " + (conditions[report.preference] || "비슷함"))); }
      body.append(button("again", "다음 시험 준비", () => {
        forget();
        round = round % 9999 + 1;
        setup(cfg);
      }));
    }

    function mark(type) {
      if (timing && !timing.interruptions.includes(type)) { timing.interruptions.push(type); }
    }
    function interrupt(event) { mark(event.type); }
    colors.addEventListener("change", checkScreen);
    document.addEventListener("visibilitychange", interrupt);
    window.addEventListener("resize", interrupt);
    window.addEventListener("blur", interrupt);
    leave.addEventListener("click", () => {
      if (active) {
        report.stoppedAt = heading.textContent;
        if (timing) {
          report.unfinished = {
            phase: $("read-done") ? "read" : "answer",
            elapsedMs: Math.round(performance.now() - timing.start),
            interruptions: timing.interruptions
          };
        }
        results();
      } else {
        $("trial").hidden = true;
        forget();
        close();
      }
    });
    return { open: setup };
  };
  window.FontKkuReadingTest.protocol = protocol;
})();
