(function () {
  "use strict";

  /* 공개 메뉴는 한 곳에서 관리한다. 글꼴이 없는 기기에서도 같은 링크를 쓸 수 있도록
   * app-kit이 읽는 영어 이름과 한 줄 설명을 함께 둔다. */
  var AI_GUIDE_HREF = "lib/skill/SKILL.md";
  var navigation = [
    { id: "intro", title: "폰꾸 소개", en: "Discover", items: [
      { slug: "about", title: "폰꾸란?", en: "About", desc: "여덟 칸으로 한글을 만드는 원리", hint: "How eight drawings form Hangul" },
      { slug: "worlds", title: "모든 세계", en: "All themes", desc: "첫 화면을 둘러보고 시작 화면 고르기", hint: "Browse all home themes" }
    ] },
    { slug: "showcase", title: "갤러리", en: "Gallery" },
    { id: "style", title: "글꼴과 효과", en: "Style", items: [
      { slug: "fonts", title: "글꼴", en: "Fonts", desc: "내 문장으로 글꼴을 비교하고 조합하기", hint: "Compare and combine fonts" },
      { slug: "effects", title: "움직임", en: "Motion", desc: "자음과 모음에 움직임 더하기", hint: "Animate parts of a letter" }
    ] },
    { id: "make", title: "만들기", en: "Create", items: [
      { slug: "draw", href: "./font-studio.html#draw", title: "내 글꼴 만들기", en: "Create a font", desc: "자모를 그리고 웹과 글꼴 파일로 쓰기", hint: "Draw letters for the web and download a font" },
      { slug: "remix", title: "작품 고쳐 쓰기", en: "Remix", desc: "작품의 글꼴을 바꾸고 HTML 받기", hint: "Change fonts and download HTML" },
      { slug: "create", title: "새 페이지 만들기", en: "New page", desc: "AI에 요청하거나 직접 코드 쓰기", hint: "Start with AI or write your own code" },
      { slug: "apps", title: "한글 도구", en: "Hangul tools", desc: "영문 자판으로 한글 입력하기", hint: "Type Korean with Latin keys" },
      { slug: "sign", title: "전광판", en: "LED sign", shortcut: true },
      { slug: "memo", title: "메모장", en: "Notepad", shortcut: true }
    ] },
    { id: "read", title: "문서", en: "Docs", items: [
      { slug: "docs", title: "사용 설명서", en: "Guide", desc: "설치부터 꾸미기와 API까지", hint: "Installation, styling and API" },
      { slug: "terminal", title: "터미널과 봇", en: "Terminal & bots", desc: "텍스트 배너와 봇 예제", hint: "Text banners and bot examples" },
      { slug: "skill", title: "AI 설명서", en: "AI guide", desc: "AI에게 건네는 사용법 · SKILL.md", hint: "Instructions for agents · SKILL.md" }
    ] }
  ];
  var studioPage = { slug: "font-studio", title: "글꼴 작업실", en: "Studio" };
  var pages = [];
  navigation.concat(studioPage).forEach(function (entry) {
    (entry.items || [entry]).forEach(function (page) {
      // 다른 페이지 안의 작업으로 바로 가는 링크는 독립 페이지 목록에 넣지 않는다.
      if (page.slug === "skill" || page.slug === "draw") return;
      page.href = "./" + page.slug + ".html";
      pages.push(page);
    });
  });

  /* 메뉴에 없는 이름이 어느 메뉴를 밝히는지 — 자소판 그리기는 작업실의 자소판 페이지다. */
  var aliases = { "sprite-draw": "font-studio" };

  /* 개발 도구 — 짜임·그리기 검증과 실험 페이지. 공개 메뉴에서 빼고 문서 끝과 서로의
   * 머리말(이전·다음)에서만 잇는다. 브라우저 회귀 테스트가 이 페이지들을 쓴다. */
  var devPages = [
    { slug: "basic-text", href: "./basic-text.html", title: "기본 글", desc: "기본 세벌식과 sebul(둥근 탈네모꼴)·gothic(네모꼴)을 같은 문장·혼합 콘텐츠·구조 스트레스 문장으로 비교" },
    { slug: "layout-modes", href: "./layout-modes.html", title: "줄바꿈", desc: "글자·낱말·줄 단위 줄바꿈과 포스터형 대형 배치" },
    { slug: "shape-comparison", href: "./shape-comparison.html", title: "짜임 비교", desc: "글꼴을 밝힌 sebul·gothic(글꼴 모양 네모꼴)의 짜임별 자리를 기기 글꼴 기준과 견주고 문제 글자를 점검" },
    { slug: "api-studio", href: "./api-studio.html", title: "놀이터", desc: "render·renderText·createTextModel을 조작하며 DOM·평문·구조 모델을 나란히 확인" },
    { slug: "sprite-demo", href: "./sprite-demo.html", title: "그림 자소 보기", desc: "자소판에서 자소를 잘라 조합하는 계약과 작은 크기 비교" },
    { slug: "animation-catalog", href: "./animation-catalog.html", title: "움직임 훅", desc: "글자 단위 내장 훅·자모 움직임 확장·직접 만드는 자소 훅과 씨앗값 변주" },
    { slug: "faces", href: "./faces.html", title: "재료와 그릴 범위", desc: "글꼴 모양(세벌식·직결식·네모꼴), 재료(원소 획·기기 글꼴·그림 세트), 그릴 범위(원소 그림 3·원형 8·기본 24·확장 40), 자모마다 고른 그림" }
  ];

  var DEBUG_BOUNDARY_KEY = "font-kku-demo-show-boundaries";

  function readBoundaryState() {
    try {
      return window.localStorage.getItem(DEBUG_BOUNDARY_KEY) === "true";
    } catch (error) {
      return false;
    }
  }

  function writeBoundaryState(enabled) {
    try {
      window.localStorage.setItem(DEBUG_BOUNDARY_KEY, enabled ? "true" : "false");
    } catch (error) {
      return;
    }
  }

  function applyBoundaryState(enabled) {
    document.documentElement.dataset.demoBoundaries = enabled ? "on" : "off";
    if (document.body) {
      document.body.dataset.demoBoundaries = enabled ? "on" : "off";
    }
  }

  var paths = {
    about: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    worlds: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18Z",
    fonts: "M3 5h10c0 6-3 11-10 14M18 3v18m0-10h4",
    effects: "M2 12q5-13 10 0t10 0M3 19h4M17 5h4",
    draw: "M3 21l3-8L17 2l5 5-11 11-8 3zm3-8 5 5m3-13 5 5M14 21h7",
    remix: "M4 8a9 9 0 0 1 16 0l1 2m0-6v6h-6M3 14l1 2a9 9 0 0 0 16 0M3 20v-6h6",
    create: "M5 2.5h9L19 8v13.5H5zM14 3v5h5m-7 3v7m-3.5-3.5h7",
    apps: "M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15.5h8",
    docs: "M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
    terminal: "M2 4h20v16H2zM6 9l3 3-3 3m6 0h5",
    skill: "M11 4q0 8 8 8-8 0-8 9 0-9-9-9 9 0 9-8M19 2v6m-3-3h6",
    "font-studio": "M4 20l1-5L17 3l4 4L9 19zM14 6l4 4M5 15l4 4m4 1h8",
    down: "M5 9l7 7 7-7",
    menu: "M3 5h18M3 12h18M3 19h18",
    close: "M5 5l14 14M19 5 5 19"
  };

  function icon(name) {
    return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="nav-icon nav-' + name +
      '"><path d="' + paths[name] + '"/></svg>';
  }

  function navMarkup(activeSlug, debug) {
    var current = aliases[activeSlug] || activeSlug;
    function link(page) {
      // AI 설명서는 HTML 페이지가 아니다. JS 없이 읽는 도구를 위해 각 페이지 원본에도 링크를 둔다.
      var attrs;
      if (page.slug === "skill") {
        attrs = 'href="' + AI_GUIDE_HREF + '" data-demo-nav-ai';
      } else if (page.slug === "draw") {
        attrs = 'href="' + page.href + '" data-demo-nav-draw';
        // 같은 주소의 해시만 바꾸면 이미 열린 작업실 프레임에는 전달되지 않는다.
        if (current === "font-studio") attrs += ' target="_blank" rel="noopener" aria-label="내 글꼴 만들기 (새 탭)"';
      } else {
        attrs = 'href="' + page.href + '" data-demo-nav-link="' + page.slug + '"';
      }
      if (page.slug === current) attrs += ' aria-current="page"';
      var label = '<span class="demo-nav-label" data-en="' + page.en + '">' + page.title + '</span>';
      if (page.desc) {
        label = '<span>' + label + '<span class="nav-hint" data-en="' + page.hint + '">' + page.desc + '</span></span>';
        label = '<span class="nav-swatch">' + icon(page.slug) + '</span>' + label;
      }
      if (page.slug === "font-studio") label = icon(page.slug) + label;
      return '<a ' + attrs + '>' + label + '</a>';
    }
    function group(entry) {
      if (!entry.items) return link(entry);
      var id = "nav-" + entry.id;
      var title = '<span data-en="' + entry.en + '">' + entry.title + '</span>';
      var selected = entry.items.some(function (item) { return item.slug === current; });
      var shortcuts = entry.items.filter(function (item) { return item.shortcut; });
      return '<div class="nav-group" data-nav-group="' + entry.id + '"' + (selected ? " data-current" : "") + '>' +
        '<button type="button" aria-expanded="false" aria-controls="' + id + '">' + title + icon("down") + '</button>' +
        '<div class="nav-panel" id="' + id + '"><strong class="nav-heading">' + title + '</strong>' +
        entry.items.filter(function (item) { return !item.shortcut; }).map(link).join("") +
        (shortcuts.length ? '<div class="nav-shortcuts">' + shortcuts.map(link).join("") + '</div>' : '') +
        (entry.id === "read" ? debug : "") + '</div></div>';
    }
    return '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-sections">' +
      icon("menu") + icon("close") + '<span data-en="Menu">메뉴</span></button>' +
      '<div class="nav-sections" id="nav-sections">' + navigation.map(group).join("") + '</div>' +
      link(studioPage);
  }

  function setupNavigation(nav) {
    var toggle = nav.querySelector(".nav-toggle");
    var sections = nav.querySelector(".nav-sections");
    var gallery = nav.querySelector('[data-demo-nav-link="showcase"]');
    var beforeGallery = gallery.previousElementSibling;
    var studio = nav.querySelector('[data-demo-nav-link="font-studio"]');
    var compact = window.matchMedia("(max-width: 55em)");
    var open = null;

    function setOpen(button) {
      if (open) open.setAttribute("aria-expanded", "false");
      open = button;
      if (open) open.setAttribute("aria-expanded", "true");
      nav.toggleAttribute("data-open", Boolean(open));
    }

    function layout() {
      // 작은 화면에서도 갤러리와 작업실은 바로 연다. 보이는 순서와 탭 순서를 일치시킨다.
      var focus = document.activeElement;
      var inside = sections.contains(focus) || focus === toggle;
      setOpen(null);
      nav.toggleAttribute("data-compact", compact.matches);
      if (compact.matches) {
        nav.prepend(gallery, studio);
      } else {
        beforeGallery.after(gallery);
        nav.append(studio);
      }
      if (inside && focus !== gallery) (compact.matches ? toggle : sections.querySelector("button")).focus();
      if (focus === gallery || focus === studio) focus.focus();
    }

    layout();
    compact.addEventListener("change", layout);
    nav.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (button) setOpen(button === open ? null : button);
      else if (event.target.closest("a")) setOpen(null);
    });
    function closeOutside(event) {
      if (!open) return;
      if (open === toggle && (toggle.contains(event.target) || sections.contains(event.target))) return;
      if (open !== toggle && open.parentElement.contains(event.target)) return;
      setOpen(null);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    // 작업실과 작품 미리보기의 iframe 안에서 누른 포인터 이벤트는 부모에 전해지지 않는다.
    window.addEventListener("blur", function () { setOpen(null); });
    document.addEventListener("keydown", function (event) {
      if (open && event.key === "Escape") {
        event.preventDefault();
        open.focus();
        setOpen(null);
      }
    });
    window.addEventListener("pagehide", function () { setOpen(null); });
  }

  function debugToggleMarkup(enabled) {
    return (
      '<label class="demo-debug-toggle" title="글자·글자 몸통·낱말·공백(glyph, glyph-body, word, space) 경계를 표시합니다.">' +
      '<input type="checkbox" data-demo-boundary-toggle' + (enabled ? " checked" : "") + " />" +
      "<span>경계 보기</span>" +
      "</label>"
    );
  }

  function findDevPage(slug) {
    for (var index = 0; index < devPages.length; index += 1) {
      if (devPages[index].slug === slug) {
        return { index: index, page: devPages[index] };
      }
    }
    return null;
  }

  function contextLinkMarkup(kind, page) {
    return (
      '<a class="demo-context-link" href="' + page.href + '" data-demo-context-' + kind + '="' + page.slug + '">' +
      '<span>' + (kind === "prev" ? "이전" : "다음") + "</span>" +
      "<strong>" + page.title + "</strong>" +
      "</a>"
    );
  }

  /* 개발 도구 페이지에만 머리말을 단다 — 공개 페이지는 메뉴 하나로 충분하다. */
  function renderPageContext(activeSlug) {
    var match = findDevPage(activeSlug);
    var topbar = document.querySelector(".demo-topbar");
    var existing = document.querySelector("[data-demo-context]");
    if (existing) {
      existing.remove();
    }
    if (!match || !topbar) {
      return;
    }

    var previous = devPages[(match.index + devPages.length - 1) % devPages.length];
    var next = devPages[(match.index + 1) % devPages.length];
    topbar.insertAdjacentHTML(
      "afterend",
      '<aside class="demo-context" data-demo-context data-demo-context-page="' + match.page.slug + '">' +
      '<div class="demo-context-current">' +
      '<span class="demo-context-kicker">개발 도구 · <a href="./docs.html#dev-tools">문서로</a></span>' +
      "<strong>" + match.page.title + "</strong>" +
      "<p>" + match.page.desc + "</p>" +
      "</div>" +
      '<div class="demo-context-links">' +
      contextLinkMarkup("prev", previous) +
      contextLinkMarkup("next", next) +
      "</div>" +
      "</aside>"
    );
  }

  function setupTopbarScrollState() {
    var topbar = document.querySelector(".demo-topbar");
    if (!topbar) {
      return;
    }
    var scrolled = false;
    function onScroll() {
      var next = window.scrollY > 12;
      if (next !== scrolled) {
        scrolled = next;
        topbar.dataset.scrolled = next ? "true" : "false";
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function setupScrollReveal() {
    var prefersReduced = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var selectors = [
      ".demo-hero",
      ".demo-context",
      ".demo-panel",
      ".demo-frame",
      ".demo-metric-card"
    ];

    var targets = document.querySelectorAll(selectors.join(","));
    if (!targets.length) {
      return;
    }

    var delayMap = {};
    Array.prototype.forEach.call(targets, function (el) {
      if (el.classList.contains("demo-reveal")) {
        return;
      }
      el.classList.add("demo-reveal");

      var parent = el.parentElement;
      if (parent) {
        var key = parent.getAttribute("data-reveal-group-id");
        if (!key) {
          key = Math.random().toString(36).slice(2);
          parent.setAttribute("data-reveal-group-id", key);
        }
        delayMap[key] = (delayMap[key] || 0) + 1;
        var n = Math.min(delayMap[key], 4);
        if (n > 1) {
          el.setAttribute("data-reveal-delay", String(n - 1));
        }
      }
    });

    if (prefersReduced || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(targets, function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );

    Array.prototype.forEach.call(targets, function (el) {
      observer.observe(el);
    });

    window.setTimeout(function () {
      Array.prototype.forEach.call(targets, function (el) {
        el.classList.add("is-visible");
      });
    }, 1600);
  }

  function renderNav(activeSlug) {
    var mount = document.querySelector("[data-demo-nav]");
    if (!mount) {
      return;
    }
    var enabled = readBoundaryState();
    applyBoundaryState(enabled);
    /* 경계 보기는 검증용 — 개발 도구와 작업실에서만 보인다. */
    var tooling = Boolean(findDevPage(activeSlug)) || (aliases[activeSlug] || activeSlug) === "font-studio";
    mount.innerHTML = navMarkup(activeSlug, tooling ? debugToggleMarkup(enabled) : "");
    setupNavigation(mount);
    var home = document.querySelector(".k-brand, .demo-brand");
    if (home) {
      home.setAttribute("aria-label", "폰꾸 홈");
      if (activeSlug === "index") home.setAttribute("aria-current", "page");
    }
    renderPageContext(activeSlug);
    setupTopbarScrollState();
    setupScrollReveal();

    var toggle = mount.querySelector("[data-demo-boundary-toggle]");
    if (!toggle) {
      return;
    }
    toggle.addEventListener("change", function (event) {
      var nextEnabled = Boolean(event.target && event.target.checked);
      applyBoundaryState(nextEnabled);
      writeBoundaryState(nextEnabled);
    });
  }

  function collectModelStats(model) {
    var stats = {
      lines: model && model.lines ? model.lines.length : 0,
      words: 0,
      spaces: 0,
      glyphs: 0,
      hangul: 0,
      plain: 0,
      topologies: {}
    };

    if (!model || !model.lines) {
      return stats;
    }

    model.lines.forEach(function (line) {
      (line.children || []).forEach(function (child) {
        if (child.type === "word") {
          stats.words += 1;
          (child.children || []).forEach(function (glyph) {
            stats.glyphs += 1;
            if (glyph.kind === "hangul") {
              stats.hangul += 1;
              var key = glyph.topology && glyph.topology.placementKey
                ? glyph.topology.placementKey
                : "unknown";
              stats.topologies[key] = (stats.topologies[key] || 0) + 1;
            } else {
              stats.plain += 1;
            }
          });
          return;
        }

        if (child.type === "space") {
          stats.spaces += child.count || 0;
        }
      });
    });

    return stats;
  }

  function metricMarkup(label, value, hint) {
    return (
      '<article class="demo-metric-card">' +
      "<strong>" + value + "</strong>" +
      "<span>" + label + "</span>" +
      "<small>" + hint + "</small>" +
      "</article>"
    );
  }

  function renderMetrics(mount, stats) {
    if (!mount) {
      return;
    }

    mount.innerHTML = [
      metricMarkup("줄", stats.lines, "입력 줄 수"),
      metricMarkup("낱말", stats.words, "공백으로 나눈 낱말"),
      metricMarkup("글자", stats.glyphs, "전체 글자"),
      metricMarkup("한글", stats.hangul, "한글 음절"),
      metricMarkup("비한글", stats.plain, "비한글 글자"),
      metricMarkup("공백", stats.spaces, "줄 안 공백 수")
    ].join("");
  }

  function renderTopologies(mount, stats) {
    if (!mount) {
      return;
    }

    var entries = Object.keys(stats.topologies).sort(function (left, right) {
      return stats.topologies[right] - stats.topologies[left] || left.localeCompare(right);
    });

    if (!entries.length) {
      mount.innerHTML = '<span class="demo-topology-chip"><strong>비한글만</strong><span>0</span></span>';
      return;
    }

    mount.innerHTML = entries
      .map(function (key) {
        return (
          '<span class="demo-topology-chip">' +
          "<strong>" + key + "</strong>" +
          "<span>" + stats.topologies[key] + "</span>" +
          "</span>"
        );
      })
      .join("");
  }

  function renderTextOutput(mount, lines) {
    if (!mount) {
      return;
    }
    mount.textContent = lines.join("\n");
  }

  function renderModelJson(mount, model) {
    if (!mount) {
      return;
    }
    mount.textContent = JSON.stringify(model, null, 2);
  }

  function setupApiStudio() {
    var form = document.querySelector("[data-api-form]");
    if (!form || !window.FontKku) {
      return null;
    }

    var target = document.querySelector("[data-api-output]");
    var textOutput = document.querySelector("[data-api-text-output]");
    var metrics = document.querySelector("[data-api-metrics]");
    var topologies = document.querySelector("[data-api-topologies]");
    var modelOutput = document.querySelector("[data-api-model]");
    var text = form.querySelector("[name='text']");
    var font = form.querySelector("[name='font']");
    var size = form.querySelector("[name='size']");
    var wrapUnit = form.querySelector("[name='wrapUnit']");
    var animate = form.querySelector("[name='animate']");

    function draw() {
      var source = text.value;
      var model = window.FontKku.createTextModel(source);
      var stats = collectModelStats(model);

      if (target) {
        window.FontKku.render(target, {
          text: source,
          font: font.value,
          size: Math.min(80, Math.max(16, Number(size.value) || 34)),
          wrapUnit: wrapUnit.value,
          animate: animate.value || undefined
        });
      }

      renderTextOutput(textOutput, window.FontKku.renderText(source));
      renderMetrics(metrics, stats);
      renderTopologies(topologies, stats);
      renderModelJson(modelOutput, model);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      draw();
    });
    form.addEventListener("input", draw);
    form.addEventListener("change", draw);

    draw();

    return {
      draw: draw,
      form: form
    };
  }

  function setupTextModeStudio() {
    var studio = setupApiStudio();
    if (!studio) {
      return null;
    }

    var text = studio.form.querySelector("[name='text']");
    var font = studio.form.querySelector("[name='font']");
    var size = studio.form.querySelector("[name='size']");
    var wrapUnit = studio.form.querySelector("[name='wrapUnit']");

    Array.prototype.forEach.call(
      document.querySelectorAll("[data-text-preset]"),
      function (button) {
        button.addEventListener("click", function () {
          text.value = button.getAttribute("data-text-preset") || "";
          if (font && button.dataset.font) {
            font.value = button.dataset.font;
          }
          if (size && button.dataset.size) {
            size.value = button.dataset.size;
          }
          if (wrapUnit && button.dataset.wrapUnit) {
            wrapUnit.value = button.dataset.wrapUnit;
          }
          studio.draw();
        });
      }
    );

    return studio;
  }

  // 글꼴과 움직임의 입력은 홈·소개와 같은 탭에서만 이어 쓴다. 기본 예문은 저장하지 않는다.
  var phraseKey = "font-kku:world-text";
  function readPhrase() {
    try { return sessionStorage.getItem(phraseKey); } catch (_) { return null; }
  }

  function savePhrase(value) {
    try { sessionStorage.setItem(phraseKey, value); return true; } catch (_) { return false; }
  }

  // 분해형 한글과 가족 이모지도 한 글자로 본다. 긴 원문을 배열로 만들지 않는다.
  var segmenter = typeof Intl !== "undefined" && Intl.Segmenter && new Intl.Segmenter("ko", { granularity: "grapheme" });
  function previewText(value, limit) {
    if (limit === undefined) limit = 40;
    if (value.length <= limit) return value;
    var end = 0;
    for (var item of segmenter ? segmenter.segment(value) : value) {
      if (limit-- <= 0) break;
      end += segmenter ? item.segment.length : item.length;
    }
    return value.slice(0, end);
  }

  function bindPhrase(input, redraw) {
    var hint = document.querySelector("[data-phrase-limit]");
    var warning;
    var composing = false;
    function showLimit() {
      if (hint) hint.hidden = previewText(input.value) === input.value;
    }
    function save(event) {
      if (event.isComposing || composing) return;
      var saved = savePhrase(input.value);
      if (!saved && !warning) {
        warning = document.createElement("small");
        warning.setAttribute("role", "status");
        warning.dataset.phraseUnavailable = "";
        warning.textContent = "이 탭에 문장을 저장하지 못했어요. 다른 화면으로 이동하기 전에 문장을 복사해 주세요.";
        (hint || input).after(warning);
      }
      if (warning) warning.hidden = saved;
      showLimit();
      redraw();
    }
    var initial = readPhrase();
    if (initial !== null && input.value === input.defaultValue) input.value = initial;
    showLimit();
    input.addEventListener("compositionstart", function () { composing = true; });
    input.addEventListener("input", save);
    input.addEventListener("compositionend", function (event) { composing = false; save(event); });
    window.addEventListener("pageshow", function (event) {
      if (!event.persisted) return;
      var value = readPhrase();
      if (value === null || value === input.value) return;
      input.value = value;
      showLimit();
      redraw();
    });
  }

  window.FontKkuDemo = {
    readPhrase: readPhrase,
    savePhrase: savePhrase,
    previewText: previewText,
    bindPhrase: bindPhrase,
    renderNav: renderNav,
    setupApiStudio: setupApiStudio,
    setupTextModeStudio: setupTextModeStudio,
    pages: pages.slice(),
    devPages: devPages.slice()
  };
})();
