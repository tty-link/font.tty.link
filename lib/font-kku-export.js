/* font-kku-export — 폰꾸가 조립한 한글을 글꼴 파일(TTF·WOFF)로 내보낸다 (ADR-015).
 *
 * 그림 자소 글꼴(자소판 PNG·SVG)과 벡터 자소(jamo-set)는 자모 그림과 글꼴 CSS의 자리
 * 배치로 한글을 그린다. 이 모듈은 그 둘을 보통 글꼴 파일로 옮긴다 — 런타임 없이 워드·
 * 디자인 도구·다른 사이트에서 쓰는 "내 손글씨 글꼴"이 된다.
 *
 *   1. 자리 변환   숨긴 바탕 요소로 음절을 조립하고, 자모 노드마다 칸 모서리 표식 셋의
 *                  위치를 읽어 칸 → 글자 아핀 변환을 구한다(회전·기울기도 잡힌다).
 *   2. 칸 외곽선   칸 그림을 캔버스에 크게 그리고(자소판 칸, 벡터 칸 모두) 알파에서
 *                  외곽선을 딴다 — 보간 마칭 스퀘어, 닫힌 윤곽 연결, Ramer–Douglas–Peucker
 *                  단순화. 재료와 상관없이 같은 길이라 손글씨 PNG도 된다.
 *   3. 글꼴       칸은 단순 글리프, 음절은 "칸 부품 + 변환" 복합 글리프(TrueType). 문맥
 *                  잘림(clip-path inset)이 걸린 노드는 잘라 낸 외곽선으로 따로 글리프를 만든다.
 *
 * 순수 함수(traceAlpha·simplify·clipToRect·buildTrueType·toWoff)는 Node에서도 돈다.
 * exportFont()는 브라우저 전용이고 폰꾸 런타임(window.FontKku)과 글꼴 CSS가 그 문서에
 * 실려 있어야 한다. 자소판은 같은 출처에서 와야 캔버스 픽셀을 읽을 수 있다(file:// 불가). */
(function (global) {
  "use strict";

  var UPM = 1000;
  /* 칸(0–100)의 위 = y 880, 아래 = y −120 — CJK 글꼴의 표준 em 상자. */
  var CELL_TOP = 880;
  var ASCENT = 1000;
  var DESCENT = 280;
  var SYLLABLE_FIRST = 0xac00;
  var SYLLABLE_LAST = 0xd7a3;
  var COMPAT_JAMO = "ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";

  // ── 외곽선 따기 ────────────────────────────────────────────

  /* 보간 마칭 스퀘어. alpha는 width×height 바이트(0–255, 행 우선). 픽셀 좌표(y 아래)의
   * 닫힌 윤곽 목록을 돌려준다. 안쪽이 진행 방향의 왼쪽(화면 좌표)이라 바깥 윤곽과 구멍의
   * 방향이 서로 반대다. threshold는 0–1(기본 0.5). */
  var SEGMENTS = [
    [], [["B", "L"]], [["R", "B"]], [["R", "L"]], [["T", "R"]], null, [["T", "B"]], [["T", "L"]],
    [["L", "T"]], [["B", "T"]], null, [["R", "T"]], [["L", "R"]], [["B", "R"]], [["L", "B"]], []
  ];

  function traceAlpha(alpha, width, height, options) {
    var opts = options || {};
    var threshold = opts.threshold === undefined ? 0.5 : opts.threshold;
    var gw = width + 2;
    var gh = height + 2;
    var grid = new Float32Array(gw * gh);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        grid[(y + 1) * gw + x + 1] = alpha[y * width + x] / 255;
      }
    }
    var cw = gw - 1;
    var hCount = gh * cw;
    var segments = new Map();
    function frac(a, b) {
      var d = b - a;
      if (Math.abs(d) < 1e-6) {
        return 0.5;
      }
      return Math.max(0, Math.min(1, (threshold - a) / d));
    }
    for (var i = 0; i < gh - 1; i += 1) {
      for (var j = 0; j < gw - 1; j += 1) {
        var tl = grid[i * gw + j];
        var tr = grid[i * gw + j + 1];
        var br = grid[(i + 1) * gw + j + 1];
        var bl = grid[(i + 1) * gw + j];
        var index = (tl >= threshold ? 8 : 0) | (tr >= threshold ? 4 : 0) | (br >= threshold ? 2 : 0) | (bl >= threshold ? 1 : 0);
        var list = SEGMENTS[index];
        if (list === null) {
          var center = (tl + tr + br + bl) / 4 >= threshold;
          list = index === 5
            ? (center ? [["T", "L"], ["B", "R"]] : [["T", "R"], ["B", "L"]])
            : (center ? [["R", "T"], ["L", "B"]] : [["L", "T"], ["R", "B"]]);
        }
        for (var s = 0; s < list.length; s += 1) {
          var from = edge(list[s][0]);
          var to = edge(list[s][1]);
          segments.set(from.key, { to: to.key, x: from.x, y: from.y });
        }
      }
    }
    function edge(name) {
      /* 가장자리 키: 가로 변은 0..hCount, 세로 변은 hCount부터. 점은 픽셀 중심 기준(−0.5). */
      if (name === "T") {
        return { key: i * cw + j, x: j + frac(tl, tr) - 0.5, y: i - 0.5 };
      }
      if (name === "B") {
        return { key: (i + 1) * cw + j, x: j + frac(bl, br) - 0.5, y: i + 0.5 };
      }
      if (name === "L") {
        return { key: hCount + i * gw + j, x: j - 0.5, y: i + frac(tl, bl) - 0.5 };
      }
      return { key: hCount + i * gw + j + 1, x: j + 0.5, y: i + frac(tr, br) - 0.5 };
    }
    var contours = [];
    segments.forEach(function (segment, start) {
      if (segment.used) {
        return;
      }
      var points = [];
      var key = start;
      var guard = 0;
      while (guard < 1e7) {
        var current = segments.get(key);
        if (!current || current.used) {
          break;
        }
        current.used = true;
        points.push([current.x, current.y]);
        key = current.to;
        guard += 1;
      }
      if (points.length >= 3) {
        contours.push(points);
      }
    });
    return contours;
  }

  function polygonArea(points) {
    var sum = 0;
    for (var i = 0; i < points.length; i += 1) {
      var a = points[i];
      var b = points[(i + 1) % points.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return sum / 2;
  }

  function rdp(points, epsilon) {
    if (points.length < 3) {
      return points.slice();
    }
    var first = points[0];
    var last = points[points.length - 1];
    var dx = last[0] - first[0];
    var dy = last[1] - first[1];
    var length = Math.hypot(dx, dy);
    var index = -1;
    var max = 0;
    for (var i = 1; i < points.length - 1; i += 1) {
      var p = points[i];
      var distance = length > 1e-9
        ? Math.abs(dy * p[0] - dx * p[1] + last[0] * first[1] - last[1] * first[0]) / length
        : Math.hypot(p[0] - first[0], p[1] - first[1]);
      if (distance > max) {
        max = distance;
        index = i;
      }
    }
    if (max <= epsilon) {
      return [first, last];
    }
    var left = rdp(points.slice(0, index + 1), epsilon);
    var right = rdp(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }

  /* 닫힌 윤곽 단순화: 가장 먼 두 점에서 나눠 양쪽을 RDP로. */
  function simplify(points, epsilon) {
    if (points.length <= 4) {
      return points.slice();
    }
    var far = 0;
    var best = -1;
    for (var i = 1; i < points.length; i += 1) {
      var d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1]);
      if (d > best) {
        best = d;
        far = i;
      }
    }
    var a = rdp(points.slice(0, far + 1), epsilon);
    var b = rdp(points.slice(far).concat([points[0]]), epsilon);
    var out = a.slice(0, -1).concat(b.slice(0, -1));
    return out.length >= 3 ? out : points.slice();
  }

  /* 볼록 다각형(점 차례 아무 쪽)으로 다각형 자르기(Sutherland–Hodgman) — 획 묶음의 문맥 잘림 상자가 돌아간 마디의 칸 좌표에서는
   * 직사각형이 아닌 볼록 사각형이라 쓴다(2026-11-07). quad = [[x, y], …]. */
  function clipToConvex(points, quad) {
    var area = polygonArea(quad);
    var poly = area < 0 ? quad.slice().reverse() : quad.slice();
    var output = points;
    for (var e = 0; e < poly.length && output.length; e += 1) {
      var a = poly[e];
      var b = poly[(e + 1) % poly.length];
      var inside = function (p) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0; };
      var cross = function (p, q) {
        var d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        var d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
        var t = d1 / (d1 - d2);
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      };
      var input = output;
      output = [];
      for (var i = 0; i < input.length; i += 1) {
        var current = input[i];
        var previous = input[(i + input.length - 1) % input.length];
        var inCurrent = inside(current);
        var inPrevious = inside(previous);
        if (inCurrent) {
          if (!inPrevious) {
            output.push(cross(previous, current));
          }
          output.push(current);
        } else if (inPrevious) {
          output.push(cross(previous, current));
        }
      }
    }
    return output;
  }

  /* 볼록한 사각형으로 다각형 자르기(Sutherland–Hodgman). rect = [x0, y0, x1, y1]. */
  function clipToRect(points, rect) {
    var edges = [
      function (p) { return p[0] >= rect[0]; },
      function (p) { return p[1] >= rect[1]; },
      function (p) { return p[0] <= rect[2]; },
      function (p) { return p[1] <= rect[3]; }
    ];
    var cut = [
      function (a, b) { return lerpAt(a, b, 0, rect[0]); },
      function (a, b) { return lerpAt(a, b, 1, rect[1]); },
      function (a, b) { return lerpAt(a, b, 0, rect[2]); },
      function (a, b) { return lerpAt(a, b, 1, rect[3]); }
    ];
    var output = points;
    for (var e = 0; e < 4 && output.length; e += 1) {
      var input = output;
      output = [];
      for (var i = 0; i < input.length; i += 1) {
        var current = input[i];
        var previous = input[(i + input.length - 1) % input.length];
        var inCurrent = edges[e](current);
        var inPrevious = edges[e](previous);
        if (inCurrent) {
          if (!inPrevious) {
            output.push(cut[e](previous, current));
          }
          output.push(current);
        } else if (inPrevious) {
          output.push(cut[e](previous, current));
        }
      }
    }
    return output;
  }

  function lerpAt(a, b, axis, value) {
    var t = (value - a[axis]) / (b[axis] - a[axis]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  /* 알파 → 칸 단위(0–100) 외곽선. 작은 조각(minArea, 칸 단위²)은 버리고, tolerance(글자
   * 단위 — 1/1000 em, 기본 4)만큼 단순화한다. */
  function outlineFromAlpha(alpha, size, options) {
    var opts = options || {};
    var scale = 100 / size;
    var minArea = opts.minArea === undefined ? 0.6 : opts.minArea;
    var epsilon = (opts.tolerance === undefined ? 4 : opts.tolerance) / 10 / scale;
    return traceAlpha(alpha, size, size, opts).map(function (contour) {
      return simplify(contour, Math.max(0.25, epsilon)).map(function (p) {
        return [p[0] * scale, p[1] * scale];
      });
    }).filter(function (contour) {
      return contour.length >= 3 && Math.abs(polygonArea(contour)) >= minArea;
    });
  }

  // ── TrueType ───────────────────────────────────────────────

  function ByteWriter() {
    this.bytes = [];
  }
  ByteWriter.prototype.u8 = function (v) { this.bytes.push(v & 0xff); return this; };
  ByteWriter.prototype.u16 = function (v) { this.bytes.push((v >>> 8) & 0xff, v & 0xff); return this; };
  ByteWriter.prototype.i16 = function (v) { return this.u16(v < 0 ? v + 0x10000 : v); };
  ByteWriter.prototype.u32 = function (v) {
    this.bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
    return this;
  };
  ByteWriter.prototype.f2dot14 = function (v) {
    return this.i16(Math.max(-32768, Math.min(32767, Math.round(v * 16384))));
  };
  ByteWriter.prototype.tag = function (text) {
    for (var i = 0; i < 4; i += 1) {
      this.u8(text.charCodeAt(i) || 32);
    }
    return this;
  };
  ByteWriter.prototype.pad = function (to) {
    while (this.bytes.length % to) {
      this.bytes.push(0);
    }
    return this;
  };
  ByteWriter.prototype.append = function (array) {
    for (var i = 0; i < array.length; i += 1) {
      this.bytes.push(array[i]);
    }
    return this;
  };
  ByteWriter.prototype.toUint8 = function () {
    return Uint8Array.from(this.bytes);
  };

  function checksum(bytes) {
    var sum = 0;
    for (var i = 0; i < bytes.length; i += 4) {
      var word = ((bytes[i] || 0) << 24) | ((bytes[i + 1] || 0) << 16) | ((bytes[i + 2] || 0) << 8) | (bytes[i + 3] || 0);
      sum = (sum + (word >>> 0)) >>> 0;
    }
    return sum >>> 0;
  }

  function utf16be(text) {
    var w = new ByteWriter();
    for (var i = 0; i < text.length; i += 1) {
      w.u16(text.charCodeAt(i));
    }
    return w.bytes;
  }

  function bbox(points) {
    var box = [Infinity, Infinity, -Infinity, -Infinity];
    points.forEach(function (p) {
      box[0] = Math.min(box[0], p[0]);
      box[1] = Math.min(box[1], p[1]);
      box[2] = Math.max(box[2], p[0]);
      box[3] = Math.max(box[3], p[1]);
    });
    return box;
  }

  /* 칸 외곽선(칸 단위, y 아래) → 글자 단위 정수 윤곽(y 위). 바깥은 시계 방향. */
  function cellToFontContours(contours) {
    var converted = contours.map(function (contour) {
      return contour.map(function (p) {
        return [Math.round(p[0] * 10), Math.round(CELL_TOP - p[1] * 10)];
      }).filter(function (p, index, all) {
        var previous = all[(index + all.length - 1) % all.length];
        return index === 0 || p[0] !== previous[0] || p[1] !== previous[1];
      });
    }).filter(function (contour) {
      return contour.length >= 3;
    });
    if (!converted.length) {
      return converted;
    }
    /* 가장 큰 윤곽(바깥)이 시계 방향(면적 음수)이 되도록 — 구멍은 따라서 반시계가 된다. */
    var largest = converted.reduce(function (best, contour) {
      return Math.abs(polygonArea(contour)) > Math.abs(polygonArea(best)) ? contour : best;
    });
    if (polygonArea(largest) > 0) {
      converted = converted.map(function (contour) {
        return contour.slice().reverse();
      });
    }
    return converted;
  }

  function encodeSimpleGlyph(contours) {
    var w = new ByteWriter();
    var points = [];
    contours.forEach(function (contour) {
      points = points.concat(contour);
    });
    if (!points.length) {
      return { bytes: [], box: [0, 0, 0, 0], points: 0, contours: 0 };
    }
    var box = bbox(points);
    w.i16(contours.length).i16(box[0]).i16(box[1]).i16(box[2]).i16(box[3]);
    var end = -1;
    contours.forEach(function (contour) {
      end += contour.length;
      w.u16(end);
    });
    w.u16(0); // instructionLength
    var flags = [];
    var xs = new ByteWriter();
    var ys = new ByteWriter();
    var px = 0;
    var py = 0;
    points.forEach(function (p) {
      var dx = p[0] - px;
      var dy = p[1] - py;
      var flag = 0x01; // on-curve
      if (dx === 0) {
        flag |= 0x10;
      } else if (Math.abs(dx) < 256) {
        flag |= 0x02 | (dx > 0 ? 0x10 : 0);
        xs.u8(Math.abs(dx));
      } else {
        xs.i16(dx);
      }
      if (dy === 0) {
        flag |= 0x20;
      } else if (Math.abs(dy) < 256) {
        flag |= 0x04 | (dy > 0 ? 0x20 : 0);
        ys.u8(Math.abs(dy));
      } else {
        ys.i16(dy);
      }
      flags.push(flag);
      px = p[0];
      py = p[1];
    });
    w.append(flags).append(xs.bytes).append(ys.bytes);
    return { bytes: w.bytes, box: box, points: points.length, contours: contours.length };
  }

  function transformBox(box, t) {
    var corners = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map(function (p) {
      return [t.a * p[0] + t.c * p[1] + t.e, t.b * p[0] + t.d * p[1] + t.f];
    });
    return bbox(corners);
  }

  function encodeCompositeGlyph(components, glyphs) {
    var w = new ByteWriter();
    var boxes = components.map(function (component) {
      return transformBox(glyphs[component.glyph].box, component);
    });
    var box = boxes.length ? bbox([].concat.apply([], boxes.map(function (b) { return [[b[0], b[1]], [b[2], b[3]]]; })))
      : [0, 0, 0, 0];
    box = box.map(Math.round);
    w.i16(-1).i16(box[0]).i16(box[1]).i16(box[2]).i16(box[3]);
    components.forEach(function (component, index) {
      var a = component.a;
      var b = Math.abs(component.b) < 1e-4 ? 0 : component.b;
      var c = Math.abs(component.c) < 1e-4 ? 0 : component.c;
      var d = component.d;
      /* ARG_1_AND_2_ARE_WORDS | ARGS_ARE_XY_VALUES | ROUND_XY_TO_GRID | UNSCALED_COMPONENT_OFFSET */
      var flags = 0x0001 | 0x0002 | 0x0004 | 0x1000;
      if (index < components.length - 1) {
        flags |= 0x0020;
      }
      var mode = b || c ? 3 : (Math.abs(a - d) > 1e-6 ? 2 : (Math.abs(a - 1) > 1e-6 ? 1 : 0));
      flags |= [0, 0x0008, 0x0040, 0x0080][mode];
      w.u16(flags).u16(component.glyph).i16(Math.round(component.e)).i16(Math.round(component.f));
      if (mode === 1) {
        w.f2dot14(a);
      } else if (mode === 2) {
        w.f2dot14(a).f2dot14(d);
      } else if (mode === 3) {
        w.f2dot14(a).f2dot14(b).f2dot14(c).f2dot14(d);
      }
    });
    return { bytes: w.bytes, box: box };
  }

  function cmapTable(mapping) {
    var codes = Object.keys(mapping).map(Number).filter(function (code) { return code <= 0xffff; }).sort(function (a, b) { return a - b; });
    var segments = [];
    codes.forEach(function (code) {
      var glyph = mapping[code];
      var last = segments[segments.length - 1];
      if (last && code === last.end + 1 && glyph === last.glyph + (code - last.start)) {
        last.end = code;
      } else {
        segments.push({ start: code, end: code, glyph: glyph });
      }
    });
    segments.push({ start: 0xffff, end: 0xffff, glyph: 0, terminal: true });
    var segCount = segments.length;
    var entrySelector = Math.floor(Math.log2(segCount));
    var searchRange = 2 * Math.pow(2, entrySelector);
    var sub = new ByteWriter();
    sub.u16(4).u16(16 + segCount * 8).u16(0).u16(segCount * 2).u16(searchRange).u16(entrySelector).u16(segCount * 2 - searchRange);
    segments.forEach(function (s) { sub.u16(s.end); });
    sub.u16(0);
    segments.forEach(function (s) { sub.u16(s.start); });
    segments.forEach(function (s) { sub.u16(s.terminal ? 1 : (s.glyph - s.start + 0x10000) & 0xffff); });
    segments.forEach(function () { sub.u16(0); });
    var w = new ByteWriter();
    w.u16(0).u16(1).u16(3).u16(1).u32(12).append(sub.bytes);
    return w.bytes;
  }

  function nameTable(names) {
    var records = Object.keys(names).map(Number).sort(function (a, b) { return a - b; }).map(function (id) {
      return { id: id, bytes: utf16be(String(names[id])) };
    });
    var w = new ByteWriter();
    var storage = [];
    w.u16(0).u16(records.length).u16(6 + records.length * 12);
    records.forEach(function (record) {
      w.u16(3).u16(1).u16(0x0409).u16(record.id).u16(record.bytes.length).u16(storage.length);
      storage = storage.concat(record.bytes);
    });
    w.append(storage);
    return w.bytes;
  }

  function longDateTime(w, date) {
    var seconds = Math.floor(date.getTime() / 1000) + 2082844800; // 1904-01-01 기준
    w.u32(Math.floor(seconds / 0x100000000)).u32(seconds >>> 0);
  }

  function asciiName(text) {
    return String(text).replace(/[^A-Za-z0-9-]/g, "").slice(0, 63) || "FontKku";
  }

  /* spec: { familyName, styleName, version, copyright, weightClass, date,
   *   cells: [{ name, contours }]  — 칸 단위(0–100, y 아래) 외곽선
   *   glyphs: [{ codepoint, components: [{ cell, a, b, c, d, e, f }] }] — 글자 단위 변환
   * } → TTF 바이트(Uint8Array). */
  function buildTrueType(spec) {
    return writeTrueType(spec);
  }

  /* 정수 좌표로 옮긴 뒤 남은 부품을 한 번만 고른다. 보고서도 실제 cmap·glyf에 들어가는 결과를 쓴다. */
  function writeTrueType(spec, onGlyph) {
    var glyphs = [];
    var notdef = encodeSimpleGlyph([
      [[100, -120], [100, 880], [600, 880], [600, -120]],
      [[160, -60], [540, -60], [540, 820], [160, 820]]
    ]);
    glyphs.push(Object.assign({ advance: 600 }, notdef));
    var cellIndex = Object.create(null);
    spec.cells.forEach(function (cell) {
      cellIndex[cell.name] = glyphs.length;
      glyphs.push(Object.assign({ advance: UPM }, encodeSimpleGlyph(cellToFontContours(cell.contours))));
    });
    var mapping = Object.create(null);
    /* 공백: 런타임의 [part="space"]와 같은 0.5em, 전각 공백은 1em. */
    var spaces = spec.spaces || { 32: 500, 160: 500, 12288: UPM };
    Object.keys(spaces).forEach(function (code) {
      mapping[code] = glyphs.length;
      glyphs.push({ advance: spaces[code], bytes: [], box: [0, 0, 0, 0], points: 0, contours: 0 });
    });
    var maxComponents = 0;
    var maxCompositePoints = 0;
    var maxCompositeContours = 0;
    spec.glyphs.forEach(function (glyph) {
      var components = glyph.components.filter(function (component) {
        return cellIndex[component.cell] !== undefined && glyphs[cellIndex[component.cell]].contours > 0;
      }).map(function (component) {
        return Object.assign({}, component, { glyph: cellIndex[component.cell] });
      });
      if (onGlyph) { onGlyph(glyph, components); }
      /* 그릴 칸이 하나도 없는 글자는 매핑하지 않는다 — 다른 글꼴로 대체되게. */
      if (!components.length) {
        return;
      }
      mapping[glyph.codepoint] = glyphs.length;
      var encoded = encodeCompositeGlyph(components, glyphs);
      maxComponents = Math.max(maxComponents, components.length);
      maxCompositePoints = Math.max(maxCompositePoints, components.reduce(function (sum, c) { return sum + glyphs[c.glyph].points; }, 0));
      maxCompositeContours = Math.max(maxCompositeContours, components.reduce(function (sum, c) { return sum + glyphs[c.glyph].contours; }, 0));
      glyphs.push({ advance: UPM, bytes: encoded.bytes, box: encoded.box, composite: true });
    });

    var glyf = new ByteWriter();
    var loca = new ByteWriter();
    glyphs.forEach(function (glyph) {
      loca.u32(glyf.bytes.length);
      glyf.append(glyph.bytes).pad(4);
    });
    loca.u32(glyf.bytes.length);

    var drawn = glyphs.filter(function (glyph) { return glyph.bytes.length; });
    var fontBox = drawn.length ? bbox([].concat.apply([], drawn.map(function (g) { return [[g.box[0], g.box[1]], [g.box[2], g.box[3]]]; })))
      : [0, 0, 0, 0];
    var date = spec.date || new Date(0);
    var family = spec.familyName || "FontKku";
    var style = spec.styleName || "Regular";
    var chosenName = spec.postscriptName;
    var postscript = chosenName ? asciiName(chosenName) : asciiName(family) + "-" + asciiName(style);

    var head = new ByteWriter();
    head.u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x0009).u16(UPM);
    longDateTime(head, date);
    longDateTime(head, date);
    head.i16(fontBox[0]).i16(fontBox[1]).i16(fontBox[2]).i16(fontBox[3]).u16(0).u16(8).i16(2).i16(1).i16(0);

    var hhea = new ByteWriter();
    var minLsb = Math.min.apply(null, glyphs.map(function (g) { return g.bytes.length ? g.box[0] : 0; }));
    var minRsb = Math.min.apply(null, glyphs.map(function (g) { return g.bytes.length ? g.advance - g.box[2] : 0; }));
    var maxExtent = Math.max.apply(null, glyphs.map(function (g) { return g.bytes.length ? g.box[2] : 0; }));
    hhea.u32(0x00010000).i16(ASCENT).i16(-DESCENT).i16(0).u16(UPM).i16(minLsb).i16(minRsb).i16(maxExtent)
      .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(glyphs.length);

    var maxp = new ByteWriter();
    var simple = glyphs.filter(function (g) { return !g.composite; });
    maxp.u32(0x00010000).u16(glyphs.length)
      .u16(Math.max.apply(null, simple.map(function (g) { return g.points || 0; })))
      .u16(Math.max.apply(null, simple.map(function (g) { return g.contours || 0; })))
      .u16(maxCompositePoints).u16(maxCompositeContours)
      .u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(maxComponents).u16(maxComponents ? 1 : 0);

    var codes = Object.keys(mapping).map(Number).sort(function (a, b) { return a - b; });
    var os2 = new ByteWriter();
    os2.u16(4).i16(UPM).u16(spec.weightClass || 400).u16(5).u16(0)
      .i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(50).i16(300).i16(0)
      .append([2, 0, 5, 0, 0, 0, 0, 0, 0, 0])
      .u32(0).u32(1 << 24).u32(0).u32(0) // ulUnicodeRange2 bit 56: Hangul Syllables
      .tag("FKKU").u16(0x00c0)
      .u16(codes.length ? Math.min(codes[0], 0xffff) : 0).u16(codes.length ? Math.min(codes[codes.length - 1], 0xffff) : 0)
      .i16(CELL_TOP).i16(CELL_TOP - UPM).i16(ASCENT + DESCENT - UPM).u16(ASCENT).u16(DESCENT)
      .u32(1 << 19).u32(0) // 코드 페이지: 한국어(완성형)
      .i16(0).i16(0).u16(0).u16(32).u16(0);

    var hmtx = new ByteWriter();
    glyphs.forEach(function (glyph) {
      hmtx.u16(glyph.advance).i16(glyph.bytes.length ? glyph.box[0] : 0);
    });

    var post = new ByteWriter();
    post.u32(0x00030000).u32(0).i16(-100).i16(50).u32(0).u32(0).u32(0).u32(0).u32(0);

    var names = {
      1: family,
      2: style,
      3: (spec.version || "1.000") + ";" + postscript,
      4: family + (style === "Regular" ? "" : " " + style),
      5: "Version " + (spec.version || "1.000") + "; font-kku export",
      6: postscript
    };
    if (spec.copyright) {
      names[0] = spec.copyright;
    }

    var tables = {
      "OS/2": os2.bytes,
      cmap: cmapTable(mapping),
      glyf: glyf.bytes,
      head: head.bytes,
      hhea: hhea.bytes,
      hmtx: hmtx.bytes,
      loca: loca.bytes,
      maxp: maxp.bytes,
      name: nameTable(names),
      post: post.bytes
    };
    var tags = Object.keys(tables).sort();
    var numTables = tags.length;
    var entrySelector = Math.floor(Math.log2(numTables));
    var searchRange = Math.pow(2, entrySelector) * 16;
    var out = new ByteWriter();
    out.u32(0x00010000).u16(numTables).u16(searchRange).u16(entrySelector).u16(numTables * 16 - searchRange);
    var offset = 12 + numTables * 16;
    var records = tags.map(function (tag) {
      var bytes = tables[tag];
      var record = { tag: tag, bytes: bytes, offset: offset, length: bytes.length, sum: checksum(bytes) };
      offset += Math.ceil(bytes.length / 4) * 4;
      return record;
    });
    records.forEach(function (record) {
      out.tag(record.tag).u32(record.sum).u32(record.offset).u32(record.length);
    });
    records.forEach(function (record) {
      out.append(record.bytes).pad(4);
    });
    var bytes = out.toUint8();
    var headOffset = records.filter(function (r) { return r.tag === "head"; })[0].offset;
    var adjustment = (0xb1b0afba - checksum(bytes)) >>> 0;
    bytes[headOffset + 8] = adjustment >>> 24;
    bytes[headOffset + 9] = (adjustment >>> 16) & 0xff;
    bytes[headOffset + 10] = (adjustment >>> 8) & 0xff;
    bytes[headOffset + 11] = adjustment & 0xff;
    return bytes;
  }

  // ── WOFF ───────────────────────────────────────────────────

  function readU32(bytes, at) {
    return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  }

  function readU16(bytes, at) {
    return (bytes[at] << 8) | bytes[at + 1];
  }

  async function deflate(bytes) {
    if (typeof CompressionStream !== "function") {
      return null;
    }
    var stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* TTF → WOFF 1.0(테이블마다 zlib). CompressionStream이 없으면 null. */
  async function toWoff(ttf) {
    if (typeof CompressionStream !== "function") {
      return null;
    }
    var numTables = readU16(ttf, 4);
    var entries = [];
    for (var i = 0; i < numTables; i += 1) {
      var at = 12 + i * 16;
      var tag = String.fromCharCode(ttf[at], ttf[at + 1], ttf[at + 2], ttf[at + 3]);
      var offset = readU32(ttf, at + 8);
      var length = readU32(ttf, at + 12);
      var data = ttf.slice(offset, offset + length);
      var compressed = await deflate(data);
      entries.push({
        tag: tag,
        checksum: readU32(ttf, at + 4),
        origLength: length,
        data: compressed && compressed.length < length ? compressed : data
      });
    }
    var header = 44 + numTables * 20;
    var offset2 = header;
    entries.forEach(function (entry) {
      entry.offset = offset2;
      offset2 += Math.ceil(entry.data.length / 4) * 4;
    });
    var w = new ByteWriter();
    w.tag("wOFF").u32(0x00010000).u32(offset2).u16(numTables).u16(0).u32(ttf.length).u16(1).u16(0)
      .u32(0).u32(0).u32(0).u32(0).u32(0);
    entries.forEach(function (entry) {
      w.tag(entry.tag).u32(entry.offset).u32(entry.data.length).u32(entry.origLength).u32(entry.checksum);
    });
    entries.forEach(function (entry) {
      w.append(entry.data).pad(4);
    });
    return w.toUint8();
  }

  // ── 브라우저: 자리 변환과 칸 그림 ──────────────────────────────

  var SIZE = 200; // 측정용 글자 크기(px) — 글자 단위 = px × 1000 / SIZE

  function parseInset(value, cellPx) {
    /* clip-path: inset(top right bottom left) — 칸 단위(0–100) 사각형. 다른 모양은 무시. */
    var match = /^inset\(([^)]*)\)$/.exec(String(value || "").trim());
    if (!match) {
      return null;
    }
    var parts = match[1].trim().split(/\s+/).map(function (token) {
      if (/%$/.test(token)) {
        return parseFloat(token);
      }
      return parseFloat(token) / cellPx * 100;
    });
    while (parts.length < 4) {
      parts.push(parts.length === 3 ? parts[1] : parts.length === 2 ? parts[0] : parts[0]);
    }
    if (parts.some(function (v) { return !isFinite(v); })) {
      return null;
    }
    return [parts[3], parts[0], 100 - parts[1], 100 - parts[2]];
  }

  var MARKER_STYLE = "position:absolute;width:0;height:0;margin:0;padding:0;border:0;";
  var CROP_X = "var(--fy-optical-sprite-crop-x, var(--fy-sprite-crop-x, 0em))";
  var CROP_Y = "var(--fy-optical-sprite-crop-y, var(--fy-sprite-crop-y, 0em))";
  var CELL_SPAN = "var(--fy-sprite-cell, 1em) * var(--fy-optical-sprite-zoom, var(--fy-sprite-zoom, 1))";

  function marker(doc, left, top) {
    var node = doc.createElement("i");
    node.setAttribute("data-fy-export-marker", "");
    node.style.cssText = MARKER_STYLE + "left:" + left + ";top:" + top + ";";
    return node;
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      (global.requestAnimationFrame || setTimeout)(function () { resolve(); }, 0);
    });
  }

  // ── 원소 획·칸 계약 그림 세트 재료(ADR-024)의 획 상자 ─────────────
  /* 원소(element)·그림 세트(svg) 재료는 자모 노드 안에 획마다 [part="hoek"], 마디마다 [part="element"]를 둔다 — CSS 선(data-element=line,
   * 둥근 끝은 border-radius), CSS 고리(ring, 테두리가 굵기), 그림 상자(box, 안에 <svg part="vector">), 그림이 든 선·고리(data-element-drawing).
   * 자소판 칸처럼 마디마다 표식 셋을 넣어 글자 안 아핀을 읽고, 마디 모양은 캔버스에 그려 같은 외곽선 추적을 탄다. 같은 비례의 마디는
   * 칸 하나를 나눠 쓴다(복합 글리프 부품) — 비례를 0.5% 단위로 묶는다(ADR-015 §3의 1/250em 오차 안). */
  var DRAWN_FACES = { element: true, svg: true };

  function drawnFace(host) {
    var face = host.dataset.fyFace;
    return (host.dataset.fyMaterial || "system") === "system" && DRAWN_FACES[face] ? face : null;
  }

  /* 계산된 transform(matrix(a, b, c, d, e, f))의 두 축 배율 — 런타임이 그림 <svg>에 거는 역배율(scale(kd, k))만 온다 */
  function matrixScale(transform) {
    var match = /matrix\(([^)]+)\)/.exec(String(transform || ""));
    if (!match) {
      return [1, 1];
    }
    var v = match[1].split(",").map(parseFloat);
    return [Math.hypot(v[0], v[1]) || 1, Math.hypot(v[2], v[3]) || 1];
  }

  /* 마디 하나(span)가 그리는 범위 — span의 padding box 좌표(px)로 [왼, 위, 오른, 아래]. CSS 선·고리는 border box(고리는 테두리까지 잉크),
   * 그림은 그 <svg>의 자리·크기에 CSS 역배율을 곱한 상자(런타임은 상자를 키우고 svg를 되돌려 화면 범위를 지킨다 — font-kku.css). */
  function drawnBox(span, style, view) {
    var svg = span.querySelector(':scope > [part="vector"]');
    if (svg) {
      var s = view.getComputedStyle(svg);
      var scale = matrixScale(s.transform);
      var left = parseFloat(s.left) || 0;
      var top = parseFloat(s.top) || 0;
      var w = (parseFloat(s.width) || 0) * scale[0];
      var h = (parseFloat(s.height) || 0) * scale[1];
      var strokePx = parseFloat(s.strokeWidth) || 0;
      /* 그림은 overflow: visible이라 획의 반 굵기와 viewBox(세트가 밝힌 그림 범위) 밖으로 나간 경로가 화면에 그대로 보인다 — 칸 래스터가
       * 자르지 않게 viewBox를 내용 상자(getBBox)와 획 굵기만큼 넓히고, 상자도 같은 비로 넓힌다(아핀이 되돌린다) */
      var vb = String(svg.getAttribute("viewBox") || "0 0 100 100").trim().split(/[\s,]+/).map(parseFloat);
      var bbox = null;
      try { bbox = svg.getBBox(); } catch (error) { bbox = null; }
      var ux = w > 0 ? vb[2] / w : 1;
      var uy = h > 0 ? vb[3] / h : 1;
      var pad = strokePx * 1.25;
      var x0 = Math.min(vb[0], bbox ? bbox.x : vb[0]) - pad * ux;
      var y0 = Math.min(vb[1], bbox ? bbox.y : vb[1]) - pad * uy;
      var x1 = Math.max(vb[0] + vb[2], bbox ? bbox.x + bbox.width : vb[0] + vb[2]) + pad * ux;
      var y1 = Math.max(vb[1] + vb[3], bbox ? bbox.y + bbox.height : vb[1] + vb[3]) + pad * uy;
      return { kind: "drawing", svg: svg, strokePx: strokePx, viewBox: [x0, y0, x1 - x0, y1 - y0],
        box: [left + (x0 - vb[0]) / ux, top + (y0 - vb[1]) / uy, left + (x1 - vb[0]) / ux, top + (y1 - vb[1]) / uy] };
    }
    var borders = [style.borderLeftWidth, style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth].map(function (v) {
      return parseFloat(v) || 0;
    });
    var w = span.offsetWidth;
    var h = span.offsetHeight;
    if (span.dataset.element === "ring") {
      return { kind: "ring", box: [-borders[0], -borders[1], w - borders[0], h - borders[1]], w: w, h: h, borders: borders };
    }
    return { kind: "line", box: [0, 0, w, h], w: w, h: h, radius: parseFloat(style.borderTopLeftRadius) || 0 };
  }

  /* SVG는 그림과 아핀에 쓸 실제 픽셀 크기로 묶는다. 비율만 묶으면 앞서 나온 다른 글자의
   * 화면 비례나 여백을 빌려 문장판과 전체판에서 같은 획의 윤곽이 달라진다. */
  function drawingRaster(shape, screenW, screenH, size) {
    var aspect = screenW / screenH;
    var w = aspect >= 1 ? size : Math.max(1, Math.round(size * aspect));
    var h = aspect >= 1 ? Math.max(1, Math.round(size / aspect)) : size;
    // 표식 좌표의 미세한 차이로 같은 부품이 늘지 않게 키와 실제 획에 같은 1/64 px 값을 쓴다.
    var stroke = Math.round(shape.strokePx * w / screenW * 64) / 64;
    return { w: w, h: h, stroke: stroke };
  }

  /* CSS 선과 고리는 기존의 0.5% 단위로 묶는다. */
  function drawnKey(shape, raster) {
    var q = function (v) { return Math.round(v * 200); };
    if (shape.kind === "line") {
      return "el-line:" + q(shape.h / shape.w) + ":" + q(Math.min(shape.radius, shape.h / 2) / (shape.h || 1));
    }
    if (shape.kind === "ring") {
      return "el-ring:" + q(shape.w / shape.h) + ":" + shape.borders.map(function (b, i) { return q(b / (i % 2 ? shape.h : shape.w)); }).join(":");
    }
    /* 칸 이름에 @를 쓰지 않는다(report.clipped가 @로 문맥 잘림 칸을 센다). 같은 칸의 낱자 반쪽(ㄲ의 첫·둘째 ㄱ)은 도형이 달라 내용 지문으로 가른다 */
    var cell = String(shape.svg.getAttribute("data-cell") || "").replace(/@/g, "~");
    var hash = 0x811c9dc5;
    var markup = shape.svg.innerHTML || "";
    for (var i = 0; i < markup.length; i += 1) {
      hash = Math.imul(hash ^ markup.charCodeAt(i), 0x01000193) >>> 0;
    }
    return "el-draw:" + cell + ":" + hash.toString(16) + ":" + shape.viewBox.join(",") +
      ":" + raster.w + "x" + raster.h + ":" + raster.stroke;
  }

  /* CSS 선(둥근 끝은 끝 반원)·고리(바깥 타원에서 테두리 안쪽 타원을 뺀 것)를 칸 전체(size²)에 늘여 그린다 — 아핀이 비례를 되돌린다 */
  function drawCssShape(context, size, shape) {
    context.save();
    context.scale(size / shape.w, size / shape.h);
    context.fillStyle = "#000";
    context.beginPath();
    if (shape.kind === "ring") {
      var b = shape.borders;
      var iw = shape.w - b[0] - b[2];
      var ih = shape.h - b[1] - b[3];
      context.ellipse(shape.w / 2, shape.h / 2, shape.w / 2, shape.h / 2, 0, 0, Math.PI * 2);
      if (iw > 0 && ih > 0) {
        context.moveTo(b[0] + iw, b[1] + ih / 2);
        context.ellipse(b[0] + iw / 2, b[1] + ih / 2, iw / 2, ih / 2, 0, 0, Math.PI * 2, true);
      }
      context.fill("evenodd");
    } else {
      var r = Math.max(0, Math.min(shape.radius, shape.h / 2, shape.w / 2));
      var w = shape.w;
      var h = shape.h;
      context.moveTo(r, 0);
      context.lineTo(w - r, 0);
      context.arcTo(w, 0, w, r, r);
      context.lineTo(w, h - r);
      context.arcTo(w, h, w - r, h, r);
      context.lineTo(r, h);
      context.arcTo(0, h, 0, h - r, r);
      context.lineTo(0, r);
      context.arcTo(0, 0, r, 0, r);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  /* 그림(<svg part="vector">) 하나를 화면 비례의 그림(cw × ch px)으로 — 획은 non-scaling-stroke라 그림 px 단위로 준다(화면 굵기 × 배율) */
  function drawingUrl(shape, cw, ch, strokeCanvas) {
    var svg = shape.svg.cloneNode(true);
    svg.setAttribute("xmlns", SVG_NS);
    svg.setAttribute("width", String(cw));
    svg.setAttribute("height", String(ch));
    svg.setAttribute("viewBox", shape.viewBox.join(" "));
    svg.setAttribute("preserveAspectRatio", "none");
    svg.removeAttribute("style");
    svg.removeAttribute("part");
    Array.prototype.forEach.call(svg.children, function (child) {
      child.removeAttribute("style");
      child.setAttribute("vector-effect", "non-scaling-stroke");
      if (child.hasAttribute("data-fill")) {
        child.setAttribute("fill", "#000");
        child.setAttribute("stroke", "none");
      } else {
        child.setAttribute("fill", "none");
        child.setAttribute("stroke", "#000");
        child.setAttribute("stroke-width", String(strokeCanvas));
      }
    });
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  }

  /* 글자 하나하나를 숨긴 바탕 요소로 조립하고 자모 노드별 칸과 변환을 읽는다. */
  /* clip-path: inset(top right bottom left [round …]) — 상자(w × h px) 안 px 네 값. 다른 모양은 null */
  function parseInsetPx(value, w, h) {
    var match = /^inset\(([^)]*)\)$/.exec(String(value || "").trim());
    if (!match) {
      return null;
    }
    var tokens = match[1].trim().split(/\s+round\s+/)[0].split(/\s+/);
    var parts = tokens.map(function (token, index) {
      var axis = index === 0 || index === 2 ? h : w;
      return /%$/.test(token) ? parseFloat(token) / 100 * axis : parseFloat(token);
    });
    while (parts.length < 4) {
      parts.push(parts.length === 3 ? parts[1] : parts[0]);
    }
    return parts.some(function (v) { return !isFinite(v); }) ? null : parts;
  }

  /* 화면 px 직사각형을 칸 좌표(0–100, 원점 p0·가로 끝 p1·세로 끝 p2)로 — 칸 전체를 품으면 null(자를 것이 없다) */
  function clipQuad(rect, p0, p1, p2) {
    var ax = p1[0] - p0[0], ay = p1[1] - p0[1], bx = p2[0] - p0[0], by = p2[1] - p0[1];
    var det = ax * by - ay * bx;
    if (!(Math.abs(det) > 1e-9)) {
      return null;
    }
    var corners = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]];
    var quad = corners.map(function (c) {
      var dx = c[0] - p0[0], dy = c[1] - p0[1];
      return [100 * (dx * by - dy * bx) / det, 100 * (ax * dy - ay * dx) / det];
    });
    /* 칸 네 귀가 모두 잘림 상자 안(0.5px 여유)이면 자르지 않는다 */
    var cell = [[0, 0], [100, 0], [100, 100], [0, 100]];
    var covered = cell.every(function (u) {
      var sx = p0[0] + ax * u[0] / 100 + bx * u[1] / 100;
      var sy = p0[1] + ay * u[0] / 100 + by * u[1] / 100;
      return sx >= rect[0] - 0.5 && sx <= rect[2] + 0.5 && sy >= rect[1] - 0.5 && sy <= rect[3] + 0.5;
    });
    return covered ? null : quad;
  }

  async function captureLayout(options, checkSource, selection) {
    var FontKku = global.FontKku;
    if (!FontKku || typeof FontKku.upgradeAll !== "function") {
      throw new Error("font-kku-export: load font-kku.js (window.FontKku) first");
    }
    var doc = options.document || global.document;
    var parent = options.root || doc.body;
    var box = doc.createElement("div");
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:absolute;left:-200000px;top:0;width:4000px;visibility:hidden;pointer-events:none;";
    parent.appendChild(box);
    var result = [];
    var sources = Object.create(null);
    // 디자인과 세트를 둘 다 지정했을 때만 이미 그린 획의 출처를 읽는다.
    var usage = selection && selection.design && typeof Symbol === "function" && Symbol.for &&
      FontKku[Symbol.for("font-kku.usage.v1")];
    var missing = [];
    var unclipped = 0;
    var batch = options.batch;
    try {
      for (var start = 0; start < options.chars.length; start += batch) {
        if (start && checkSource) { checkSource(); }
        var chars = options.chars.slice(start, start + batch);
        var hosts = chars.map(function (ch) {
          var host = hostFor(doc, options, ch);
          if (usage) { usage.observe(host, true); }
          return host;
        });
        box.replaceChildren.apply(box, hosts);
        FontKku.upgradeAll(box);
        // Firefox는 멀리 떨어진 표식 좌표를 읽을 때 앞글자 수나 줄바꿈에 따라 끝자리가 바뀐다.
        // 원소와 SVG는 기존 측정 위치를 쓴다. 자소판·벡터는 각 글자를 단독 출력 때의 첫 칸에 놓는다.
        hosts.forEach(function (host) {
          if (drawnFace(host)) {
            host.style.position = "fixed";
            host.style.left = "-4096px";
            host.style.top = "0";
          } else {
            host.style.position = "absolute";
            host.style.left = "0";
            host.style.top = "0";
          }
        });
        var view = doc.defaultView || global;
        /* 1) 마디 상자 읽기 — 자소판·벡터 칸은 자모 노드에, 원소·그림 세트 재료는 마디([part="element"])마다. 표식 넣기(쓰기)는 묶음의
         * 읽기가 다 끝난 뒤 한 번에(아래) — 마디마다 읽고 쓰기를 번갈면 마디마다 강제 레이아웃이 일어나 원소 재료 배치의 7할이 drawnBox였다
         * (2026-11-08 Chromium 프로파일, 세벌식 2,000자 7.2초) */
        var work = hosts.map(function (host, index) {
          checkGlyphMapping(FontKku, host, options);
          var kinds = String(host.dataset.fySpriteKinds || "").split(/\s+/);
          var glyph = host.querySelector('[part="glyph"]');
          var face = drawnFace(host);
          var nodes;
          if (face) {
            nodes = Array.prototype.map.call(host.querySelectorAll('[part="element"]'), function (span) {
              return { node: span, markers: null, shape: drawnBox(span, view.getComputedStyle(span), view) };
            });
          } else {
            nodes = Array.prototype.filter.call(host.querySelectorAll("[data-sprite-jamo-kind]"), function (node) {
              return kinds.indexOf(node.dataset.spriteJamoKind) >= 0;
            }).map(function (node) {
              return { node: node, markers: null };
            });
          }
          return {
            ch: chars[index],
            host: host,
            glyph: glyph,
            face: face,
            material: host.dataset.fyMaterial || "system",
            nodes: nodes
          };
        });
        /* 2) 표식 넣기 — 한 번에 쓰기 */
        work.forEach(function (item) {
          item.nodes.forEach(function (entry) {
            if (entry.shape) {
              var b = entry.shape.box;
              entry.markers = [marker(doc, b[0] + "px", b[1] + "px"), marker(doc, b[2] + "px", b[1] + "px"), marker(doc, b[0] + "px", b[3] + "px")];
            } else {
              entry.markers = [
                marker(doc, CROP_X, CROP_Y),
                marker(doc, "calc(" + CROP_X + " + " + CELL_SPAN + ")", CROP_Y),
                marker(doc, CROP_X, "calc(" + CROP_Y + " + " + CELL_SPAN + ")")
              ];
            }
            entry.markers.forEach(function (m) { entry.node.appendChild(m); });
          });
        });
        /* 3) 한 번에 읽기 */
        work.forEach(function (item) {
          if (!item.face && item.material !== "sprite" && item.material !== "vector") {
            missing.push(item.ch);
            return;
          }
          /* 자소판·벡터 칸은 글자 칸([part="glyph"]) 원점이다(글자 칸 위 = 바탕 요소 위). 원소·그림 세트 재료의 글자 칸은 바탕 요소 안에서
           * 아래로 내려앉아(위에 0.15em 여유) 같은 원점이면 글꼴 파일이 런타임보다 그만큼 위에 그려진다 — 바탕 요소 상자를 원점으로 삼아
           * 같은 크기의 글줄에서 런타임과 같은 자리에 놓이게 한다 */
          var glyphRect = (item.face ? item.host : item.glyph).getBoundingClientRect();
          var fontSize = parseFloat(view.getComputedStyle(item.glyph).fontSize) || SIZE;
          var k = UPM / fontSize;
          var hostStyle = view.getComputedStyle(item.host);
          var components = [];
          /* 획 묶음([part="hoek"])의 문맥 잘림(clip-path: inset) — 묶음 상자 안의 직사각형(화면 px, 글자 원점 기준). 마디마다 칸 좌표로
           * 옮기면 볼록 사각형이라 clipToConvex로 자른다(2026-11-07 — 전에는 개수만 셌다). inset이 아닌 모양은 못 읽어 unclipped로 센다 */
          var hoekClips = new Map();
          if (item.face) {
            Array.prototype.forEach.call(item.host.querySelectorAll('[part="hoek"]'), function (hoek) {
              var clip = view.getComputedStyle(hoek).clipPath;
              if (!clip || clip === "none") {
                return;
              }
              var r = hoek.getBoundingClientRect();
              var inset = parseInsetPx(clip, r.width, r.height);
              if (!inset) {
                unclipped += 1;
                return;
              }
              hoekClips.set(hoek, [r.left - glyphRect.left + inset[3], r.top - glyphRect.top + inset[0],
                r.right - glyphRect.left - inset[1], r.bottom - glyphRect.top - inset[2]]);
            });
          }
          item.nodes.forEach(function (entry) {
            var pts = entry.markers.map(function (m) {
              var r = m.getBoundingClientRect();
              return [r.left - glyphRect.left, r.top - glyphRect.top];
            });
            var x0 = pts[0][0], y0 = pts[0][1], x1 = pts[1][0], y1 = pts[1][1], x2 = pts[2][0], y2 = pts[2][1];
            var cellName;
            var hoek;
            if (entry.shape) {
              var screenW = Math.hypot(x1 - x0, y1 - y0);
              var screenH = Math.hypot(x2 - x0, y2 - y0);
              if (!(screenW > 0) || !(screenH > 0)) {
                return;
              }
              var size = options.cellSize || 256;
              var raster = entry.shape.kind === "drawing" ? drawingRaster(entry.shape, screenW, screenH, size) : null;
              cellName = drawnKey(entry.shape, raster);
              var base = sources[cellName] || Object.assign({ raster: raster }, entry.shape);
              if (!sources[cellName]) {
                if (base.svg) { base.svg = base.svg.cloneNode(true); }
                sources[cellName] = base;
              }
              /* 그림 칸은 화면 비례로 그려(cw × ch) 칸 상자 한쪽이 비니, 그만큼 늘인 상자가 칸 전체에 대응한다(cellOutlines와 같은 셈) */
              if (raster) {
                var fx = size / raster.w;
                var fy = size / raster.h;
                x1 = x0 + (x1 - x0) * fx; y1 = y0 + (y1 - y0) * fx;
                x2 = x0 + (x2 - x0) * fy; y2 = y0 + (y2 - y0) * fy;
              }
              hoek = entry.node.closest && entry.node.closest('[part="hoek"]');
              var clipRect = hoek && hoekClips.get(hoek);
              if (clipRect) {
                var quad = clipQuad(clipRect, [x0, y0], [x1, y1], [x2, y2]);
                if (quad) {
                  cellName += "@" + quad.map(function (pt) { return pt[0].toFixed(1) + "," + pt[1].toFixed(1); }).join(";");
                  if (!sources[cellName]) {
                    sources[cellName] = Object.assign({}, base, { clipQuad: quad });
                  }
                }
              }
            } else {
              var style = view.getComputedStyle(entry.node);
              var row = parseInt(style.getPropertyValue("--fy-sprite-row"), 10) || 0;
              var key = "r" + row + "-" + entry.node.dataset.spriteJamo;
              var cellPx = Math.hypot(x1 - x0, y1 - y0);
              var clip = parseInset(style.clipPath, cellPx);
              cellName = clip ? key + "@" + clip.map(function (v) { return v.toFixed(1); }).join(",") : key;
              if (!sources[cellName]) {
                sources[cellName] = sourceOf(entry.node, item, hostStyle, style, key, clip);
              }
            }
            var component = {
              cell: cellName,
              a: k * (x1 - x0) / UPM,
              b: -k * (y1 - y0) / UPM,
              c: -k * (x2 - x0) / UPM,
              d: k * (y2 - y0) / UPM,
              e: k * x0 + CELL_TOP * k * (x2 - x0) / UPM,
              f: CELL_TOP - k * y0 - CELL_TOP * k * (y2 - y0) / UPM
            };
            if (entry.shape && entry.shape.svg && entry.node.dataset.element === "box") {
              component.boxKey = entry.shape.svg.getAttribute("data-cell");
            }
            if (usage && hoek && entry.shape.svg) {
              var part = usage.part(item.host, hoek);
              if (part && part.set === selection.name) {
                selection.matched = true;
                component.requestedSet = true;
              }
            }
            components.push(component);
          });
          if (usage) { usage.observe(item.host, false); }
          if (!components.length) {
            missing.push(item.ch);
          }
          result.push({ codepoint: item.ch.codePointAt(0), components: components });
        });
        if (options.onProgress) {
          options.onProgress(Math.min(1, (start + chars.length) / options.chars.length) * 0.6, "layout");
        }
        await nextFrame();
      }
    } finally {
      box.remove();
    }
    return { glyphs: result, sources: sources, missing: missing, unclipped: unclipped };
  }

  function cssUrl(value) {
    var match = /url\(\s*(["']?)([^"')]+)\1\s*\)/.exec(String(value || ""));
    return match ? match[2] : null;
  }

  function sourceOf(node, item, hostStyle, style, key, clip) {
    var svg = node.querySelector(':scope > [part="vector"]');
    if (item.material === "vector" && svg) {
      return { kind: "vector", svg: svg.cloneNode(true), key: key, clip: clip,
        stroke: parseFloat(svg.style.getPropertyValue("--fy-vector-stroke-cells")) };
    }
    var url = cssUrl(style.maskImage || style.webkitMaskImage) || cssUrl(style.backgroundImage);
    /* Firefox·Chromium: 런타임이 칸 문서(data-fy-sprite-cell, font-kku.js paintSpriteCells)로 칠한 노드도 내보내기는 자소판(바탕 요소의
     * --fy-sprite-url)에서 칸을 자른다 — 다른 엔진과 같은 길이라 글꼴 파일이 같고, options.sheet(작업실이 고친 자소판)도 같은 칸 좌표로 읽는다 */
    if (node.hasAttribute("data-fy-sprite-cell")) {
      url = cssUrl(hostStyle.getPropertyValue("--fy-sprite-url")) || url;
    }
    return {
      kind: "sheet",
      url: url,
      key: key,
      clip: clip,
      col: parseInt(node.dataset.spriteJamoIndex, 10) || 0,
      row: parseInt(style.getPropertyValue("--fy-sprite-row"), 10) || 0,
      cols: parseInt(hostStyle.getPropertyValue("--fy-sprite-cols"), 10) || 21,
      rows: parseInt(hostStyle.getPropertyValue("--fy-sprite-rows"), 10) || 2
    };
  }

  function loadImage(doc, url) {
    return new Promise(function (resolve, reject) {
      var image = new (doc.defaultView || global).Image();
      image.onload = function () { resolve(image); };
      image.onerror = function () { reject(new Error("font-kku-export: could not load " + url)); };
      image.src = url;
    });
  }

  var SVG_NS = "http://www.w3.org/2000/svg";

  function vectorCellUrl(source, strokeOverride) {
    var svg = source.svg;
    svg.setAttribute("xmlns", SVG_NS);
    svg.setAttribute("width", "100");
    svg.setAttribute("height", "100");
    svg.removeAttribute("style");
    var stroke = strokeOverride || source.stroke || 7.2;
    Array.prototype.forEach.call(svg.children, function (child) {
      if (child.hasAttribute("data-fill")) {
        child.setAttribute("fill", "#000");
        child.setAttribute("stroke", "none");
      } else {
        child.setAttribute("fill", "none");
        child.setAttribute("stroke", "#000");
        child.setAttribute("stroke-width", String(stroke));
      }
    });
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  }

  async function cellOutlines(sources, options) {
    var doc = options.document || global.document;
    var size = options.cellSize || 256;
    var canvas = doc.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var sheets = Object.create(null);
    var names = Object.keys(sources);
    var cells = [];
    var yielded = Date.now();
    for (var n = 0; n < names.length; n += 1) {
      // 원소·자소판은 이미지 대기 없이 수백 칸을 연달아 그릴 수 있다.
      // 진행 표시를 쓰는 작업에서만 입력을 처리할 기회를 준다. 한 칸의 윤곽은 한 번에 완성한다.
      if (options.onProgress && n && Date.now() - yielded >= 40) {
        await delay(0);
        yielded = Date.now();
      }
      var source = sources[names[n]];
      context.clearRect(0, 0, size, size);
      if (source.kind === "vector") {
        var vectorImage = await loadImage(doc, vectorCellUrl(source, options.stroke));
        context.drawImage(vectorImage, 0, 0, size, size);
      } else if (source.kind === "line" || source.kind === "ring") {
        drawCssShape(context, size, source);
      } else if (source.kind === "drawing") {
        /* 화면 비례 그대로(긴 쪽이 size) — 획이 non-scaling-stroke라 비례를 늘이면 굵기가 한쪽으로 늘어난다. 빈 쪽은 아핀(fx·fy)이 맡는다 */
        var cw = source.raster.w;
        var ch = source.raster.h;
        var drawingImage = await loadImage(doc, drawingUrl(source, cw, ch, source.raster.stroke));
        context.drawImage(drawingImage, 0, 0, cw, ch);
      } else {
        var url = options.sheet || source.url;
        if (!url) {
          source.emptyReason = "unavailable";
          continue;
        }
        /* 시트 전체를 칸 size px로 한 번 그려 둔다 — SVG는 그 해상도로 다시 그려져 선명하다. */
        var sheetKey = url + "|" + source.cols + "x" + source.rows;
        if (!sheets[sheetKey]) {
          var image = await loadImage(doc, url);
          var big = doc.createElement("canvas");
          big.width = source.cols * size;
          big.height = source.rows * size;
          var bigContext = big.getContext("2d", { willReadFrequently: true });
          bigContext.drawImage(image, 0, 0, big.width, big.height);
          sheets[sheetKey] = bigContext;
        }
        context.drawImage(sheets[sheetKey].canvas, source.col * size, source.row * size, size, size, 0, 0, size, size);
      }
      var data;
      try {
        data = context.getImageData(0, 0, size, size).data;
      } catch (error) {
        throw new Error("font-kku-export: the jamo sheet must come from the page's origin (open the page over http, not file://)");
      }
      var alpha = new Uint8Array(size * size);
      for (var i = 0; i < alpha.length; i += 1) {
        alpha[i] = data[i * 4 + 3];
      }
      var contours = outlineFromAlpha(alpha, size, options);
      /* 문맥에 맞게 자른 결과 칸이 사라져도 그 원본은 빈 칸이 아니다. */
      if (!contours.length) { source.emptyReason = "empty"; }
      if (source.clip || source.clipQuad) {
        contours = contours.map(function (contour) {
          return source.clipQuad ? clipToConvex(contour, source.clipQuad) : clipToRect(contour, source.clip);
        }).filter(function (contour) {
          return contour.length >= 3 && Math.abs(polygonArea(contour)) >= 0.1;
        });
      }
      cells.push({ name: names[n], contours: contours });
      if (options.onProgress) {
        options.onProgress(0.6 + 0.35 * (n + 1) / names.length, "outline");
      }
    }
    return cells;
  }

  function defaultChars() {
    var chars = COMPAT_JAMO.split("");
    for (var code = SYLLABLE_FIRST; code <= SYLLABLE_LAST; code += 1) {
      chars.push(String.fromCharCode(code));
    }
    return chars;
  }

  /* 자모 칸만 알린다. 원소의 선·고리와 그림 세트의 @line 등은 한 자모 안의 개별 마디다. */
  function emptyJamoCells(glyph, sources) {
    var seen = new Set();
    var cells = [];
    glyph.components.forEach(function (component) {
      var source = sources[component.cell];
      if (!source.emptyReason) { return; }
      var key = source.key || component.boxKey;
      if (key && key[0] !== "@" && !seen.has(key)) {
        seen.add(key);
        cells.push({ key: key, reason: source.emptyReason });
      }
    });
    return cells;
  }

  function exportable(ch) {
    var code = ch.codePointAt(0);
    return (code >= SYLLABLE_FIRST && code <= SYLLABLE_LAST) || COMPAT_JAMO.indexOf(ch) >= 0;
  }

  // ── 내보낼 것이 없으면 거절한다 ───────────────────────────────

  /* 빈 글꼴(.notdef와 공백뿐)을 성공으로 돌려주지 않는다. 오류는 Error에 code를 단다:
   *   EXPORT_NO_HANGUL            text에 한글 음절(U+AC00–D7A3)·호환 자모가 없다(빈 문자열 포함, NFC로 맞춘 뒤)
   *   EXPORT_FONT_NOT_LOADED      그 글꼴 CSS가 문서(root)에 없다 — 필요할 때 받기가 실패했거나 꺼졌거나 오타
   *   EXPORT_SOURCE_CHANGED       배치를 읽는 동안 시트·디자인·그림 세트가 바뀌어 파일을 만들지 않았다
   *   EXPORT_JAMO_SET_NOT_LOADED  jamoSet이 등록되지 않았다
   *   EXPORT_UNSUPPORTED_FACE     재료가 그림 자소·벡터 자소가 아니다(원소 획 element, 8칸 그림 세트 svg,
   *                               기기 글꼴 device·system) — error.face
   *   EXPORT_NO_GLYPHS            칸 그림에 잉크가 없다(빈 자소판, 읽지 못한 자소판)
   *   EXPORT_DESIGN_UNSUPPORTED   design에 디자인 JSON(객체)을 받았다(등록하지 않은 디자인은 그리지 못한다), 또는 design 이름을 줬는데
   *                               표본 바탕 요소에 그 디자인이 걸리지 않았다(등록되지 않음·이름 문법·그림 자소 재료·페이지가 덮음 —
   *                               error.design, error.designStatus). 디자인으로 그린 원소·그림 세트 바탕 요소는 2026-11-08부터 내보낸다 —
   *                               원소(primitive)·그림 세트(svg) 디자인은 글꼴 소스를 섣지 못하고(런타임 DESIGN_SOURCE_KIND) 글꼴 디자인은
   *                               기기 글꼴 재료라 EXPORT_UNSUPPORTED_FACE다. 규칙·조립식은 조립된 DOM을 읽으니 그대로 담긴다
   *   EXPORT_GLYPH_MAPPING_UNSUPPORTED  문자 매핑(구조화 후보·잠금)이 든 디자인, 또는 그린 바탕 요소의 문자 매핑
   * 모두 error.name "FontKkuExportError", error.font, error.jamoSet을 가진다. */
  function exportError(code, message, details) {
    var error = new Error("font-kku-export: " + message);
    error.name = "FontKkuExportError";
    error.code = code;
    Object.keys(details || {}).forEach(function (key) {
      error[key] = details[key];
    });
    return error;
  }

  /* font를 비우면(주지 않음·null·빈 문자열) 그 문서에서 글꼴을 밝히지 않은 <font-kku>가 그리는 글꼴 — 기본 세벌식이고
   * 페이지 --fy-layout을 따른다(결정 D29 ①, 2026-11-07). font: "sebul"은 글꼴을 밝힌 sebul(네모꼴) 그대로다. */
  function fontLabel(options) {
    return (options.font ? "font \"" + options.font + "\"" : "the default font") +
      (options.jamoSet ? " with jamo set \"" + options.jamoSet + "\"" : "") +
      (options.design ? " with design \"" + options.design + "\"" : "");
  }

  /* design: 등록된 디자인 이름(문자열) — 측정 바탕 요소마다 페이지 수준 `--fy-design`으로 건다(ADR-025 — 글꼴·jamo-set보다 위).
   * 작업실 미리보기처럼 디자인으로 그린 글꼴을 그대로 내보낸다(2026-11-08). 비우면(주지 않음·null·빈 문자열) 글꼴 CSS·root가 정하는 대로다 */
  function designName(options) {
    return typeof options.design === "string" && options.design.trim() ? options.design.trim() : null;
  }

  function hostFor(doc, options, ch) {
    var host = doc.createElement("span");
    host.className = "font-kku";
    if (options.font) {
      host.setAttribute("data-font", options.font);
    }
    host.setAttribute("data-size", SIZE + "px");
    if (options.jamoSet) {
      host.setAttribute("data-jamo-set", options.jamoSet);
    }
    host.style.display = "inline-block";
    var design = designName(options);
    if (design && typeof host.style.setProperty === "function") {
      host.style.setProperty("--fy-design", design);
    }
    host.textContent = ch;
    return host;
  }

  /* 필요할 때 받기(ADR-019)가 글꼴 CSS·자소 세트를 받는 동안 기다리는 최대 시간 */
  var LOAD_WAIT_MS = 10000;

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /* 실제로 읽은 CSS/디자인의 문자 매핑도 버리지 않는다. 표본뿐 아니라 각 내보낼 글자에서 확인한다. */
  function checkGlyphMapping(runtime, host, options) {
    var info = typeof runtime.fontInfo === "function" ? runtime.fontInfo(host) : null;
    var mapping = info && info.glyphMapping;
    if (mapping && (mapping.mapped > 0 || (mapping.diagnostics || []).length)) {
      throw exportError("EXPORT_GLYPH_MAPPING_UNSUPPORTED", "glyph mapping observed on the rendered host cannot be exported to a font file",
        { font: options.font || null, jamoSet: options.jamoSet || null });
    }
  }

  /* 직접 API는 호출자가 준 root에서 페이지 CSS의 상속과 문맥을 그대로 읽는다. replaceSync·insertRule은 DOM 감시로
   * 잡히지 않는다. 제어권을 돌려준 뒤 다음 묶음으로 넘어갈 때 시트와 표본이 물려받은 글꼴 변수를 대조한다.
   * 다른 출처의 시트는 규칙을 읽을 수 없어 주소와 적용 조건만 본다. */
  function layoutStyles(host) {
    var root = host.getRootNode();
    var sheets = Array.from(root.styleSheets || []).concat(Array.from(root.adoptedStyleSheets || []));
    var rules = sheets.map(function (sheet) {
      if (sheet.disabled) { return ""; }
      var text = (sheet.href || "") + "|" + sheet.media.mediaText;
      try {
        return text + "|" + Array.prototype.map.call(sheet.cssRules, function (rule) { return rule.cssText; }).join("\n");
      } catch (error) {
        if (error.name !== "SecurityError") { throw error; }
        return text;
      }
    });
    var style = host.ownerDocument.defaultView.getComputedStyle(host);
    var names = Array.from(style).filter(function (name) { return name.indexOf("--fy-") === 0; }).sort();
    return rules.join("\n") + "\n" + names.map(function (name) { return name + ":" + style.getPropertyValue(name); }).join("\n");
  }

  /* 글자 하나로 먼저 본다 — 11,223자를 다 조립한 뒤에야 빈 글꼴임을 알지 않게. 글꼴 CSS·벡터 자소
   * 세트가 아직 없고 런타임이 받는 중(data-fy-font-pending)이면 도착·실패(font-kku:loaderror)까지
   * 기다린다. 표본 바탕 요소는 position:fixed라 화면을 어디까지 내렸든 런타임이 바로 받는다. */
  async function checkedLayout(options) {
    var FontKku = global.FontKku;
    if (typeof FontKku.fontInfo !== "function") {
      return captureLayout(options);
    }
    var doc = options.document || global.document;
    var box = doc.createElement("div");
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;left:-200000px;top:0;width:4000px;visibility:hidden;pointer-events:none;";
    var host = hostFor(doc, options, "가");
    box.appendChild(host);
    (options.root || doc.body).appendChild(box);
    var failed = null;
    function onLoadError(event) {
      failed = (event && event.detail) || {};
    }
    host.addEventListener("font-kku:loaderror", onLoadError);
    /* 런타임은 세트 이름을 다듬고 소문자로 접는다(normalizeJamoSetName) — 같은 규칙으로 찾는다 */
    var setName = options.jamoSet ? String(options.jamoSet).trim().toLowerCase() : "";
    function setReady() {
      return !setName || typeof FontKku.jamoSets !== "function" || FontKku.jamoSets().indexOf(setName) >= 0;
    }
    function ready() {
      var info = FontKku.fontInfo(host);
      return Boolean(info && info.loaded) && setReady();
    }
    try {
      FontKku.upgradeAll(box);
      if (host.hasAttribute("data-fy-font-pending")) {
        var deadline = Date.now() + LOAD_WAIT_MS;
        while (!ready() && !failed && Date.now() < deadline) {
          await delay(50);
        }
      }
      var info = FontKku.fontInfo(host) || {};
      var details = { font: options.font || null, jamoSet: options.jamoSet || null };
      var why = failed && failed.url ? " (" + failed.url + " failed to load)" : "";
      if (!info.loaded) {
        throw exportError("EXPORT_FONT_NOT_LOADED", (options.font ? "font \"" + options.font + "\"" : "the default font") +
          " is not loaded in this document" + why +
          " — load its CSS (data-fonts, FontKku.loadFont) before exporting", details);
      }
      if (!setReady()) {
        throw exportError("EXPORT_JAMO_SET_NOT_LOADED", "jamo set \"" + options.jamoSet + "\" is not registered" + why +
          " — load profiles/" + options.jamoSet + ".jamo.js or call FontKku.registerJamo() before exporting", details);
      }
      var inspect = typeof Symbol === "function" && Symbol.for ? FontKku[Symbol.for("font-kku.design-inspect.v1")] : null;
      var inspected = typeof inspect === "function" ? inspect(host) : null;
      var mixed = (inspected && inspected.isMixed) || host.dataset.fyFace === "mixed" || info.face === "mixed";
      /* 혼합 디자인은 작업실·JSON과 같은 기준으로 거절한다. 표본 '가'에 걸린 문자 매핑이
       * 숨은 생성기나 혼합 모드를 가려서는 안 된다. 단일 재료는 기존의 매핑 검사를 따른다. */
      if (!mixed) { checkGlyphMapping(FontKku, host, options); }
      /* design 이름을 줬으면 표본에 그 디자인이 걸려 있어야 한다 — 등록되지 않았거나(DESIGN_NOT_REGISTERED) 이름 문법이 틀리거나 그림 자소
       * 재료(DESIGN_UNSUPPORTED_FONT)·페이지가 덮었으면(DESIGN_OVERRIDDEN_BY_PAGE) 런타임은 디자인 없이 그린다 — 그 결과를 디자인
       * 글꼴로 내보내지 않는다. 걸린 디자인(fontInfo().design)은 그 자체로 거절 사유가 아니다(2026-11-08): 원소·그림 세트 디자인은
       * 글꼴 소스를 섣지 못하고(런타임 DESIGN_SOURCE_KIND), 글꼴 디자인은 기기 글꼴 재료라 아래 face 검사가 거절한다 */
      var design = designName(options);
      if (design) {
        var applied = info.design ? String(info.design).trim().toLowerCase() : "";
        if (info.designStatus || applied !== design.toLowerCase()) {
          throw exportError("EXPORT_DESIGN_UNSUPPORTED", "design \"" + design + "\" is not applied to " + fontLabel(Object.assign({}, options, { design: null })) +
            (info.designStatus ? " (" + info.designStatus + ")" : "") + " — register it with FontKku.registerDesign() before exporting",
            Object.assign({ design: design, designStatus: info.designStatus || null }, details));
        }
      }
      if (inspected && inspected.hasGenerator) {
        throw exportError("EXPORT_DYNAMIC_UNSUPPORTED", fontLabel(options) +
          " uses a dynamic generator source and cannot become a static font file; replace dynamic sources with static SVG or primitive strokes before exporting",
          Object.assign({ design: inspected.name, face: info.face || null }, details));
      }
      if (mixed) {
        throw exportError("EXPORT_MIXED_UNSUPPORTED", fontLabel(options) +
          " uses a mixed-source design and cannot become a single static font file; preserve the design for browser rendering or export a supported single-source design",
          Object.assign({ design: (inspected && inspected.name) || info.design || null, face: "mixed" }, details));
      }
      var material = host.dataset.fyMaterial;
      if (material !== "sprite" && material !== "vector") {
        details.face = info.face || info.material || null;
        if (!drawnFace(host)) {
          throw exportError("EXPORT_UNSUPPORTED_FACE", fontLabel(options) + " draws with the \"" + details.face +
            "\" face; only sprite sheets, vector jamo sets, element strokes and box jamo sets can become a font file", details);
        }
      }
      /* 이름이 같은 디자인·그림 세트의 교체도 런타임이 이 이름을 쓰는 모든 바탕 요소를 다시 조립한다.
       * 표본은 배치를 다 읽을 때까지 둔다. CSS가 그대로여도 가리키던 글자가 교체되면 같은 판으로 볼 수 없다. */
      var checkSource;
      if (options.chars.length > options.batch) {
        var sample = host.querySelector('[part="glyph"]');
        var styles = layoutStyles(host);
        checkSource = function () {
          if (!host.isConnected || !host.contains(sample) || layoutStyles(host) !== styles) {
            throw exportError("EXPORT_SOURCE_CHANGED", "the font changed during layout — export again", details);
          }
        };
      }
      var selection = setName && {
        name: setName, status: info.jamoSetStatus || null, design: Boolean(info.design), matched: false
      };
      var layout = await captureLayout(options, checkSource, info.face === "svg" ? selection : null);
      layout.selection = selection;
      return layout;
    } finally {
      host.removeEventListener("font-kku:loaderror", onLoadError);
      box.remove();
    }
  }

  /* BEGIN GENERATED: scripts/build_rule_resolution.js — source-references */
  /* 목록에만 둔 원천은 제외하고 문장 밖의 받침과 조각의 대체 경로까지 찾는다.
   * 작업실·코어는 정규화한 규칙을, 등록 전 JSON을 거절하는 내보내기는 원문을 읽는다. */
  function visitSourceReferences(design, record, raw) {
    var seen = raw ? new Set() : null;
    function fallbacks(list, path, role) {
      if (!Array.isArray(list)) { return; }
      list.forEach(function (id, i) { record(id, path + "[" + i + "]", role, true); });
    }
    function visitApply(apply, path, role) {
      if (!apply || typeof apply !== "object") { return; }
      if (seen) {
        if (seen.has(apply)) { return; }
        seen.add(apply);
      }
      if (apply.source) { record(apply.source, path + ".source", role, false); }
      fallbacks(apply.fallbackSources, path + ".fallbackSources", role);
      var bindings = raw ? apply.bindings : apply.bundle && apply.bundle.bindings;
      if (!bindings || typeof bindings !== "object") { return; }
      Object.keys(bindings).forEach(function (part) {
        visitApply(bindings[part], path + ".bindings." + part, role);
      });
    }
    if (design.defaults) { record(design.defaults.source, "defaults.source", null, false); }
    Object.keys(design.roleSources || {}).forEach(function (role) {
      record(design.roleSources[role], "roleSources." + role, role, false);
    });
    if (Array.isArray(design.rules)) {
      design.rules.forEach(function (rule, i) {
        if (!rule) { return; }
        visitApply(raw ? rule.apply : rule, "rules[" + i + "](" + rule.id + ").apply",
          raw ? rule.match && rule.match.role : rule.role);
      });
    }
    fallbacks(design.fallback && design.fallback.sourceIds, "fallback.sourceIds", null);
  }
  /* END GENERATED: scripts/build_rule_resolution.js — source-references */

  /* exportFont({ font?, jamoSet?, design?, text?, familyName?, postscriptName?, styleName?, version?, copyright?,
   *   weightClass?, cellSize?, stroke?, sheet?, minArea?, tolerance?, root?, document?, onProgress? })
   * → { ttf, woff, report } (Uint8Array, Uint8Array|null). text가 없으면(undefined·null) 한글 음절
   * 11,172자와 호환 자모 51자. text는 NFC로 맞춘 뒤 한글 음절·호환 자모만 쓴다. 그릴 글자가 하나도
   * 없으면 code가 달린 오류로 거절한다(위 exportError). design은 등록된 디자인 이름(문자열)이다 — 디자인 JSON(객체)은 거절한다. */
  async function exportFont(options) {
    var opts = Object.assign({}, options);
    if (opts.date) { opts.date = new Date(opts.date.getTime()); }
    if (!Number.isInteger(opts.batch) || opts.batch <= 0) { opts.batch = 240; }
    if (opts.design !== undefined && opts.design !== null && typeof opts.design !== "string") {
      var designObj = opts.design && typeof opts.design === "object" && !Array.isArray(opts.design) ? opts.design : null;
      var sources = designObj && designObj.sources && typeof designObj.sources === "object" ? designObj.sources : {};
      var hasGenerator = false;
      if (designObj) {
        visitSourceReferences(designObj, function (id) {
          if (typeof id === "string" && Object.prototype.hasOwnProperty.call(sources, id) &&
              sources[id] && sources[id].kind === "generator") { hasGenerator = true; }
        }, true);
      }
      var isMixed = Boolean(designObj && (designObj.mode === "mixed" || designObj.version === "draft-mixed"));
      var mapped = Object.keys(sources).some(function (id) {
        return Object.prototype.hasOwnProperty.call(sources[id] || {}, "glyphs");
      });
      if (hasGenerator) {
        throw exportError("EXPORT_DYNAMIC_UNSUPPORTED",
          "dynamic generator sources cannot be exported to a static font file; replace dynamic sources with static SVG or primitive strokes before exporting",
          { font: opts.font || null, jamoSet: opts.jamoSet || null });
      }
      if (isMixed) {
        throw exportError("EXPORT_MIXED_UNSUPPORTED",
          "mixed-source designs cannot be exported to a single static font file; preserve the design for browser rendering or export a supported single-source design",
          { font: opts.font || null, jamoSet: opts.jamoSet || null });
      }
      throw exportError(mapped ? "EXPORT_GLYPH_MAPPING_UNSUPPORTED" : "EXPORT_DESIGN_UNSUPPORTED",
        mapped ? "structured glyph candidates and locks cannot be exported to a font file; preserve the design or bundle for browser rendering" :
          "font-file export does not accept a design; export would lose its rules and sources",
        { font: opts.font || null, jamoSet: opts.jamoSet || null });
    }
    if (opts.font !== undefined && opts.font !== null && typeof opts.font !== "string") {
      throw new TypeError("font-kku-export: exportFont { font } must be a font id string (leave it out for the default font)");
    }
    /* font: "auto"는 '고르지 않음'의 이름이다(런타임 UNCHOSEN_FONT) — font를 비운 것과 같게 기본 세벌식으로 만들고 글꼴 이름도 같다 */
    if (typeof opts.font === "string" && opts.font.trim().toLowerCase() === "auto") {
      opts = Object.assign({}, opts, { font: "" });
    }
    if (!global.FontKku || typeof global.FontKku.upgradeAll !== "function") {
      throw new Error("font-kku-export: load font-kku.js (window.FontKku) first");
    }
    var hasText = opts.text !== undefined && opts.text !== null;
    var given = hasText ? Array.from(new Set(Array.from(String(opts.text).normalize("NFC")))) : null;
    var chars = hasText ? given.filter(exportable) : defaultChars();
    var skipped = hasText ? given.filter(function (ch) { return !exportable(ch) && !/^\s$/.test(ch); }) : [];
    if (!chars.length) {
      throw exportError("EXPORT_NO_HANGUL", "text has no Hangul to export (syllables U+AC00–U+D7A3 or compatibility jamo, after NFC)",
        { font: opts.font || null, jamoSet: opts.jamoSet || null, skipped: skipped });
    }
    var layout = await checkedLayout(Object.assign({}, opts, { chars: chars }));
    var cells = await cellOutlines(layout.sources, opts);
    var missing = layout.missing.slice();
    var partial = [];
    var drawn = 0;
    var selection = layout.selection;
    var appliedSet = null;
    function fromRequestedSet(component) {
      if (selection.design) { return component.requestedSet; }
      // 직접 요청에서는 호환되는 한 세트만 그림을 공급한다. 기본 획이나 자소판으로 대체한 칸은 뺀다.
      var kind = layout.sources[component.cell].kind;
      return kind === "drawing" || kind === "vector";
    }
    var ttf = writeTrueType({
      familyName: opts.familyName || opts.font || "font-kku",
      // 글자에 실제로 연결된 부품을 모두 확인한 뒤 이름을 읽는다.
      get postscriptName() {
        return opts.postscriptName || ("FontKku-" + (opts.font ? asciiName(opts.font) : "Default") +
          (appliedSet ? "-" + asciiName(appliedSet) : "") + (designName(opts) ? "-" + asciiName(designName(opts)) : ""));
      },
      styleName: opts.styleName,
      version: opts.version,
      copyright: opts.copyright,
      weightClass: opts.weightClass,
      date: opts.date,
      cells: cells,
      glyphs: layout.glyphs
    }, function (glyph, components) {
      if (!components.length) {
        /* 처음부터 부품이 없는 글자는 layout.missing에 있다. */
        if (glyph.components.length) { missing.push(String.fromCodePoint(glyph.codepoint)); }
        return;
      }
      drawn += 1;
      // 문맥에 맞게 잘라 낸 칸은 원본 윤곽도 함께 보관한다. 글자에 남은 쪽만 센다.
      if (selection && !selection.status && !appliedSet && components.some(fromRequestedSet)) {
        appliedSet = selection.name;
      }
      if (components.length < glyph.components.length) {
        var empty = emptyJamoCells(glyph, layout.sources);
        if (empty.length) { partial.push({ char: String.fromCodePoint(glyph.codepoint), cells: empty }); }
      }
    });
    if (!drawn) {
      throw exportError("EXPORT_NO_GLYPHS", fontLabel(opts) + " has no ink in the jamo cells it uses (empty or unreadable sheet)",
        { font: opts.font || null, jamoSet: opts.jamoSet || null, missing: missing });
    }
    var woff = await toWoff(ttf);
    if (opts.onProgress) {
      opts.onProgress(1, "done");
    }
    var report = {
      glyphs: drawn,
      cells: cells.length,
      clipped: cells.filter(function (cell) { return cell.name.indexOf("@") >= 0; }).length,
      unclipped: layout.unclipped,
      missing: missing,
      partial: partial,
      skipped: skipped
    };
    if (selection) {
      var status = selection.status;
      if (!status && !appliedSet) {
        status = selection.design && !selection.matched ? "JAMO_SET_OVERRIDDEN_BY_DESIGN" : "JAMO_SET_UNUSED";
      }
      report.jamoSet = { requested: opts.jamoSet, applied: appliedSet, status: status };
    }
    return { ttf: ttf, woff: woff, report: report };
  }

  /* 내보낸 바이트를 파일로 내려받게 한다. */
  function download(bytes, filename, doc) {
    var d = doc || global.document;
    var type = /\.woff$/i.test(filename) ? "font/woff" : "font/ttf";
    var url = URL.createObjectURL(new Blob([bytes], { type: type }));
    var link = d.createElement("a");
    link.href = url;
    link.download = filename;
    (d.body || d.documentElement).appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 0);
  }

  var FontKkuExport = {
    exportFont: exportFont,
    download: download,
    traceAlpha: traceAlpha,
    simplify: simplify,
    clipToRect: clipToRect,
    clipToConvex: clipToConvex,
    outlineFromAlpha: outlineFromAlpha,
    buildTrueType: buildTrueType,
    toWoff: toWoff,
    CELL_TOP: CELL_TOP
  };

  global.FontKkuExport = FontKkuExport;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontKkuExport;
  }
})(typeof window !== "undefined" ? window : globalThis);
