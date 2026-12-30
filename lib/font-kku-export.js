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
 * 실려 있어야 한다. 자소판은 같은 출처나 읽기를 허용하는(CORS) 서버에서 와야 캔버스 픽셀을 읽는다(file://은 Firefox만). */
(function (global) {
  "use strict";

  var UPM = 1000;
  /* 칸(0–100)의 위 = y 880, 아래 = y −120 — CJK 글꼴의 표준 em 상자. */
  var CELL_TOP = 880;
  var ASCENT = 1000;
  var DEFAULT_DESCENT = 280;
  /* 기본 세벌식과 직결식은 받침을 글자 상자 아래로 내려 놓는다. 글자 몇 개만 담아도 온 글꼴과 줄 간격이 같도록
   * 배치마다 한계를 고정한다. 직접 그린 획 등이 이 범위를 넘으면 보고서로 알린다. */
  var DEEP_LAYOUTS = { "sebul-cases-v1": 430, "sebul-fixed-v1": 430 };
  var SYLLABLE_FIRST = 0xac00;
  var SYLLABLE_LAST = 0xd7a3;
  var COMPAT_JAMO = "ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";

  /* 페이지 스크립트가 둔 전역만 읽는다. 같은 이름의 id·프레임도 window에서 읽히지만 제 속성은 아니고, 다른 출처의 프레임은 읽기만 해도
   * 던진다(font-kku.js pageGlobal) */
  function pageGlobal(name) {
    return Object.prototype.hasOwnProperty.call(global, name) ? global[name] : undefined;
  }

  // ── 외곽선 따기 ────────────────────────────────────────────

  /* 보간 마칭 스퀘어. alpha는 width×height 바이트(0–255, 행 우선). 픽셀 좌표(y 아래)의
   * 닫힌 윤곽 목록을 돌려준다. 안쪽이 진행 방향의 왼쪽(화면 좌표)이라 바깥 윤곽과 구멍의
   * 방향이 서로 반대다. threshold는 0–1(기본 0.5). */
  var SEGMENTS = [
    [], [["B", "L"]], [["R", "B"]], [["R", "L"]], [["T", "R"]], null, [["T", "B"]], [["T", "L"]],
    [["L", "T"]], [["B", "T"]], null, [["R", "T"]], [["L", "R"]], [["B", "R"]], [["L", "B"]], []
  ];

  function traceAlpha(alpha, width, height, options) {
    return tracePixels(alpha, width, height, options, 1);
  }

  /* 대각선 양끝만 찬 칸은 중심이 비었는지 찼는지에 따라 두 선분을 잇는다. */
  var DIAGONALS = {
    5: [[["T", "R"], ["B", "L"]], [["T", "L"], ["B", "R"]]],
    10: [[["L", "T"], ["R", "B"]], [["R", "T"], ["L", "B"]]]
  };

  /* 기본 문턱값 0.5에서는 128 이상인 바이트만 안쪽이다. 왼쪽 화소부터 낮은 비트에 놓는다. */
  function fourAlphaBits(pixels, at, stride) {
    return (pixels[at] >>> 7) | ((pixels[at + stride] >>> 7) << 1) |
      ((pixels[at + 2 * stride] >>> 7) << 2) | ((pixels[at + 3 * stride] >>> 7) << 3);
  }

  /* 이웃한 두 줄만 본다. 바깥 한 칸은 투명하게 두고, 마지막 줄 아래에서도 닫힌 윤곽을 만든다.
   * 알파 배열은 한 칸씩, 캔버스의 RGBA는 네 칸마다 마지막 값만 읽는다. */
  function tracePixels(pixels, width, height, options, stride) {
    var opts = options || {};
    var threshold = opts.threshold === undefined ? 0.5 : opts.threshold;
    var gw = width + 2;
    var gh = height + 2;
    /* 바깥의 투명한 화소와 문턱값 판정이 다른 화소를 한 비트씩 표시한다.
     * 너비가 32의 배수여도 오른쪽 테두리 한 칸까지 검사한다. */
    var words = new Uint32Array(Math.ceil((gw - 1) / 32));
    var zeroInside = 0 >= threshold;
    /* 교점에서만 원본을 다시 읽는다. 공유 버퍼나 임의의 배열은 각 값을 한 번씩만 읽어 둔다. */
    var byteAlpha = threshold === 0.5 && (stride === 4 ? pixels.BYTES_PER_ELEMENT === 1 :
      Number.isInteger(width) && Number.isInteger(height) && ArrayBuffer.isView(pixels) &&
      (pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) &&
      pixels.length === width * height && pixels.buffer instanceof ArrayBuffer);
    var starts = [];
    var upper = byteAlpha ? null : new Float32Array(gw);
    var lower = byteAlpha ? null : new Float32Array(gw);
    var above = [];
    var right, topEdge, leftEdge;
    function frac(a, b) {
      var d = b - a;
      if (Math.abs(d) < 1e-6) {
        return 0.5;
      }
      return Math.max(0, Math.min(1, (threshold - a) / d));
    }
    for (var i = 0; i < gh - 1; i += 1) {
      var at = i * width * stride + stride - 1;
      var topCarry = 0, bottomCarry = 0;
      if (!byteAlpha && i >= height) { lower.fill(0); }
      for (var word = 0; word < words.length; word += 1) {
        var col = word * 32;
        var topBits = words[word], bottomBits = 0;
        var end = Math.min(col + 32, width);
        if (i < height && byteAlpha) {
          for (var x = col; x + 8 <= end; x += 8) {
            var bits = fourAlphaBits(pixels, at, stride) | (fourAlphaBits(pixels, at + 4 * stride, stride) << 4);
            bottomBits |= bits << (x - col);
            at += 8 * stride;
          }
          for (; x < end; x += 1) {
            bottomBits |= (pixels[at] >>> 7) << (x - col);
            at += stride;
          }
        } else if (i < height) {
          for (x = col; x + 1 <= end; x += 1) {
            var value = Math.fround(pixels[at] / 255);
            at += stride;
            lower[x + 1] = value;
            bottomBits |= ((value >= threshold) !== zeroInside) << (x - col);
          }
        }
        words[word] = bottomBits;
        /* 위아래나 좌우에서 안팎이 바뀌는 칸만 윤곽선이 지난다.
         * 바로 왼쪽 묶음의 마지막 비트를 받아 첫 칸을 잇는다. */
        var upperLeft = (topBits << 1) | topCarry;
        var lowerLeft = (bottomBits << 1) | bottomCarry;
        var active = (topBits ^ bottomBits) | (topBits ^ upperLeft) | (bottomBits ^ lowerLeft);
        topCarry = topBits >>> 31;
        bottomCarry = bottomBits >>> 31;
        while (active) {
          // 낮은 비트부터 꺼내야 왼쪽에서 오른쪽으로 읽던 윤곽과 점의 차례가 같다.
          var bit = active & -active;
          var j = col + 31 - Math.clz32(bit);
          active ^= bit;
          var tl, tr, bl, br;
          if (byteAlpha) {
            var current = (i * width + j) * stride + (stride - 1);
            var prior = current - width * stride;
            tl = i > 0 && j > 0 ? Math.fround(pixels[prior - stride] / 255) : 0;
            tr = i > 0 && j < width ? Math.fround(pixels[prior] / 255) : 0;
            bl = i < height && j > 0 ? Math.fround(pixels[current - stride] / 255) : 0;
            br = i < height && j < width ? Math.fround(pixels[current] / 255) : 0;
          } else {
            tl = upper[j]; tr = upper[j + 1];
            bl = lower[j]; br = lower[j + 1];
          }
          var index = (tl >= threshold ? 8 : 0) | (tr >= threshold ? 4 : 0) | (br >= threshold ? 2 : 0) | (bl >= threshold ? 1 : 0);
          var list = SEGMENTS[index];
          if (list === null) {
            var center = (tl + tr + br + bl) / 4 >= threshold;
            list = DIAGONALS[index][center ? 1 : 0];
          }
          // 대각선은 선분 둘을 그린다. 아래와 오른쪽 변을 쓰기 전에 두 이웃을 모두 기억한다.
          topEdge = above[j];
          leftEdge = right;
          for (var s = 0; s < list.length; s += 1) {
            connect(list[s][0], list[s][1], i, j, tl, tr, br, bl);
          }
        }
      }
      var previous = upper;
      upper = lower;
      lower = previous;
    }
    /* 윤곽이 두 칸 사이의 변을 지나는 점은 하나다. 위·왼쪽은 이웃이 만든 점을 읽고
     * 아래·오른쪽은 다음 칸에 넘긴다. 연결에 필요한 참조는 한 줄만 남긴다. */
    function vertex(name, j) {
      if (name === "T") { return topEdge; }
      if (name === "L") { return leftEdge; }
      var node = { point: null, next: null };
      if (name === "B") { above[j] = node; }
      else { right = node; }
      return node;
    }
    function connect(from, to, i, j, tl, tr, br, bl) {
      // 시작점에서만 보간한다. 점의 좌표는 픽셀 중심 기준(−0.5)이다.
      var x = j - 0.5, y = i - 0.5;
      if (from === "T") { x = j + frac(tl, tr) - 0.5; }
      else if (from === "B") { x = j + frac(bl, br) - 0.5; y = i + 0.5; }
      else if (from === "L") { y = i + frac(tl, bl) - 0.5; }
      else { x = j + 0.5; y = i + frac(tr, br) - 0.5; }
      var start = vertex(from, j);
      start.point = [x, y];
      start.next = vertex(to, j);
      starts.push(start);
    }
    var contours = [];
    starts.forEach(function (segment) {
      if (!segment.point) { return; }
      var points = [];
      while (segment && segment.point && points.length < 1e7) {
        points.push(segment.point);
        segment.point = null; // 이미 윤곽으로 옮긴 점이다.
        segment = segment.next;
      }
      if (points.length >= 3) { contours.push(points); }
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

  /* 윤곽을 나눌 때는 원본의 범위만 넘긴다. 두 구간이 공유하는
   * 끝점은 다음 구간에서 쓴다. 닫힌 윤곽의 마지막 끝점은 첫 점이다. */
  function rdp(points, start, end, epsilon, out) {
    if (start >= end) { return; }
    var first = points[start];
    if (end - start === 1) {
      out.push(first);
      return;
    }
    var last = end === points.length ? points[0] : points[end];
    var dx = last[0] - first[0];
    var dy = last[1] - first[1];
    var length = Math.hypot(dx, dy);
    var index = -1;
    var max = 0;
    for (var i = start + 1; i < end; i += 1) {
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
      out.push(first);
      return;
    }
    if (index < 0) { return; }
    rdp(points, start, index, epsilon, out);
    rdp(points, index, end, epsilon, out);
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
    var out = [];
    rdp(points, 0, far, epsilon, out);
    rdp(points, far, points.length, epsilon, out);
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
    return outlineFromPixels(alpha, size, options, 1);
  }

  function outlineFromPixels(pixels, size, options, stride) {
    var opts = options || {};
    var scale = 100 / size;
    var minArea = opts.minArea === undefined ? 0.6 : opts.minArea;
    var epsilon = (opts.tolerance === undefined ? 4 : opts.tolerance) / 10 / scale;
    return tracePixels(pixels, size, size, opts, stride).map(function (contour) {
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
  ByteWriter.prototype.tag = function (text) {
    for (var i = 0; i < 4; i += 1) {
      this.u8(text.charCodeAt(i) || 32);
    }
    return this;
  };
  ByteWriter.prototype.append = function (array) {
    for (var i = 0; i < array.length; i += 1) {
      this.bytes.push(array[i]);
    }
    return this;
  };

  function paddedLength(length) {
    return Math.ceil(length / 4) * 4;
  }

  /* 표의 길이와 시작 위치를 알면 파일 크기만큼 잡고 표 단위로 복사한다.
   * 4바이트 정렬을 위한 채움 바이트는 0이다. */
  function packedBytes(header, length, records) {
    var bytes = new Uint8Array(length);
    bytes.set(header.bytes);
    records.forEach(function (record) {
      bytes.set(record.bytes, record.offset);
    });
    return bytes;
  }

  function checksum(bytes) {
    var sum = 0;
    /* glyf·hmtx·loca는 4바이트 단위로 끝난다. 나머지 표는 끝의 빈 바이트를 0으로 센다. */
    if (bytes instanceof Uint8Array && bytes.length % 4 === 0) {
      var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (var offset = 0; offset < bytes.length; offset += 4) {
        sum = (sum + view.getUint32(offset)) >>> 0;
      }
      return sum;
    }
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
    var largestArea = polygonArea(converted[0]);
    for (var i = 1; i < converted.length; i += 1) {
      var area = polygonArea(converted[i]);
      if (Math.abs(area) > Math.abs(largestArea)) { largestArea = area; }
    }
    if (largestArea > 0) {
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
      contour.forEach(function (point) { points.push(point); });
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

  /* 부품의 x·y 범위를 바로 합친다. 아핀 변환에서는 각 축에 기여하는 두 항의
   * 최솟값을 더한 것이 네 귀 중 최솟값이고 최댓값도 같다. */
  function includeComponent(box, cell, t) {
    var ax0 = t.a * cell[0], ax1 = t.a * cell[2];
    var cy0 = t.c * cell[1], cy1 = t.c * cell[3];
    var bx0 = t.b * cell[0], bx1 = t.b * cell[2];
    var dy0 = t.d * cell[1], dy1 = t.d * cell[3];
    box[0] = Math.min(box[0], Math.min(ax0, ax1) + Math.min(cy0, cy1) + t.e);
    box[1] = Math.min(box[1], Math.min(bx0, bx1) + Math.min(dy0, dy1) + t.f);
    box[2] = Math.max(box[2], Math.max(ax0, ax1) + Math.max(cy0, cy1) + t.e);
    box[3] = Math.max(box[3], Math.max(bx0, bx1) + Math.max(dy0, dy1) + t.f);
  }

  /* 부품마다 앞의 네 값은 위치가 정해져 있다. 변환에 따라 뒤에 붙는 값의 수만 달라진다. */
  function writeComponent(view, at, component, cellIndex, more) {
    function f2dot14(v) {
      return Math.max(-32768, Math.min(32767, Math.round(v * 16384)));
    }
    var a = component.a;
    var b = Math.abs(component.b) < 1e-4 ? 0 : component.b;
    var c = Math.abs(component.c) < 1e-4 ? 0 : component.c;
    var d = component.d;
    /* ARG_1_AND_2_ARE_WORDS | ARGS_ARE_XY_VALUES | ROUND_XY_TO_GRID | UNSCALED_COMPONENT_OFFSET */
    var flags = 0x0001 | 0x0002 | 0x0004 | 0x1000;
    if (more) { flags |= 0x0020; }
    var mode = b || c ? 3 : (Math.abs(a - d) > 1e-6 ? 2 : (Math.abs(a - 1) > 1e-6 ? 1 : 0));
    view.setInt16(at, flags | [0, 0x0008, 0x0040, 0x0080][mode]);
    view.setInt16(at + 2, cellIndex[component.cell]);
    view.setInt16(at + 4, Math.round(component.e));
    view.setInt16(at + 6, Math.round(component.f));
    at += 8;
    if (mode) { view.setInt16(at, f2dot14(a)); at += 2; }
    if (mode === 3) {
      view.setInt16(at, f2dot14(b));
      view.setInt16(at + 2, f2dot14(c));
      at += 4;
    }
    if (mode >= 2) { view.setInt16(at, f2dot14(d)); at += 2; }
    return at;
  }

  /* 복합 글리프는 같은 glyf 버퍼에 차례대로 쓴다. TrueType의 16비트 값은 상위 바이트가 먼저다. */
  function writeCompositeGlyph(view, at, glyph, cellIndex) {
    view.setInt16(at, -1);
    at += 2;
    for (var k = 0; k < 4; k += 1) {
      view.setInt16(at, glyph.box[k]);
      at += 2;
    }
    for (var index = 0; index < glyph.components.length; index += 1) {
      at = writeComponent(view, at, glyph.components[index], cellIndex, index < glyph.components.length - 1);
    }
    return paddedLength(at);
  }

  function cmapTable(mapping, codes) {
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
    var w = new ByteWriter();
    w.u16(0).u16(1).u16(3).u16(1).u32(12);
    w.u16(4).u16(16 + segCount * 8).u16(0).u16(segCount * 2).u16(searchRange).u16(entrySelector).u16(segCount * 2 - searchRange);
    segments.forEach(function (s) { w.u16(s.end); });
    w.u16(0);
    segments.forEach(function (s) { w.u16(s.start); });
    segments.forEach(function (s) { w.u16(s.terminal ? 1 : (s.glyph - s.start + 0x10000) & 0xffff); });
    segments.forEach(function () { w.u16(0); });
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

  /* 빈 값은 지정하지 않은 것으로 본다. */
  function checkDate(date) {
    if (date && typeof date.getTime !== "function") {
      throw new TypeError("font-kku-export: date must be a Date object");
    }
  }

  function asciiName(text) {
    return String(text).replace(/[^A-Za-z0-9-]/g, "").slice(0, 63) || "FontKku";
  }

  /* spec: { familyName, styleName, version, copyright, weightClass, date, descent?,
   *   cells: [{ name, contours }]  — 칸 단위(0–100, y 아래) 외곽선
   *   glyphs: [{ codepoint, advance?, components: [{ cell, a, b, c, d, e, f }] }] — 글자 단위 변환
   * } → TTF 바이트(Uint8Array). */
  function buildTrueType(spec) {
    return writeTrueType(spec);
  }

  /* 글자 폭으로 쓸 수 있는 정수(hmtx는 부호 없는 16비트). 쓸 수 없는 값은 온폭으로 둔다. */
  function advanceOf(value, fallback) {
    var advance = Math.round(value);
    return advance >= 0 && advance <= 0xffff ? advance : fallback;
  }

  /* 정수 좌표로 옮긴 뒤 남은 부품을 한 번만 고른다. 보고서도 실제 cmap·glyf에 들어가는 결과를 쓴다. */
  function writeTrueType(spec, onGlyph) {
    checkDate(spec.date);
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
    /* exportFont는 화면에서 잰 공백 폭을 준다. 이 값은 폭 없이 직접 부른 때에만 쓴다. */
    var spaces = spec.spaces || { 32: 500, 160: 500, 12288: UPM };
    Object.keys(spaces).forEach(function (code) {
      mapping[code] = glyphs.length;
      glyphs.push({ advance: spaces[code], bytes: [], box: [0, 0, 0, 0], points: 0, contours: 0 });
    });
    var common; // 음절은 한 글꼴 안에서 폭이 같다. 앱이 읽는 평균 폭에 첫 음절의 값을 적는다.
    var maxComponents = 0;
    var maxCompositePoints = 0;
    var maxCompositeContours = 0;
    spec.glyphs.forEach(function (glyph) {
      var box = [Infinity, Infinity, -Infinity, -Infinity];
      var points = 0, contours = 0;
      var components = [];
      glyph.components.forEach(function (component) {
        var index = cellIndex[component.cell];
        if (index === undefined) { return; }
        var cell = glyphs[index];
        if (!cell.contours) { return; }
        components.push(component);
        points += cell.points;
        contours += cell.contours;
        includeComponent(box, cell.box, component);
      });
      var rounded = components.length ? box : null;
      if (rounded) {
        for (var i = 0; i < 4; i += 1) { rounded[i] = Math.round(rounded[i]); }
      }
      if (onGlyph) { onGlyph(glyph, components, rounded); }
      /* 그릴 칸이 하나도 없는 글자는 매핑하지 않는다 — 다른 글꼴로 대체되게. */
      if (!components.length) {
        return;
      }
      mapping[glyph.codepoint] = glyphs.length;
      maxComponents = Math.max(maxComponents, components.length);
      maxCompositePoints = Math.max(maxCompositePoints, points);
      maxCompositeContours = Math.max(maxCompositeContours, contours);
      glyphs.push({ advance: advanceOf(glyph.advance, UPM), components: components, box: rounded });
      if (isSyllable(glyph.codepoint) && common === undefined) { common = glyphs[glyphs.length - 1].advance; }
    });

    /* 복합 글리프에는 머리 10바이트와 부품마다 최대 16바이트(변환 2×2)가 필요하다.
     * 4바이트 정렬까지 한 번에 잡고, 실제로 쓴 데까지만 파일에 담는다. */
    var capacity = glyphs.reduce(function (sum, glyph) {
      return sum + (glyph.components ? 12 + 16 * glyph.components.length : paddedLength(glyph.bytes.length));
    }, 0);
    var glyf = new Uint8Array(capacity);
    var view = new DataView(glyf.buffer);
    /* 두 표 모두 글리프당 4바이트다. loca에는 마지막 글리프가 끝나는 위치를 한 번 더 쓴다. */
    var loca = new Uint8Array((glyphs.length + 1) * 4);
    var hmtx = new Uint8Array(glyphs.length * 4);
    var offsets = new DataView(loca.buffer);
    var metrics = new DataView(hmtx.buffer);
    var at = 0;
    /* loca와 hmtx를 쓰면서 head·hhea·maxp에 넣을 한계도 구한다. */
    var fontBox = notdef.box.slice();
    var minLsb = Infinity, minRsb = Infinity, maxExtent = -Infinity, maxAdvance = 0;
    var maxPoints = 0, maxContours = 0;
    glyphs.forEach(function (glyph, i) {
      var box = glyph.box;
      var drawn = Boolean(glyph.components || glyph.bytes.length);
      offsets.setUint32(i * 4, at);
      metrics.setUint16(i * 4, glyph.advance);
      metrics.setInt16(i * 4 + 2, drawn ? box[0] : 0);
      if (glyph.components) {
        at = writeCompositeGlyph(view, at, glyph, cellIndex);
      } else {
        glyf.set(glyph.bytes, at);
        at += paddedLength(glyph.bytes.length);
      }
      if (drawn) {
        fontBox[0] = Math.min(fontBox[0], box[0]);
        fontBox[1] = Math.min(fontBox[1], box[1]);
        fontBox[2] = Math.max(fontBox[2], box[2]);
        fontBox[3] = Math.max(fontBox[3], box[3]);
      }
      minLsb = Math.min(minLsb, drawn ? box[0] : 0);
      minRsb = Math.min(minRsb, drawn ? glyph.advance - box[2] : 0);
      maxExtent = Math.max(maxExtent, drawn ? box[2] : 0);
      maxAdvance = Math.max(maxAdvance, glyph.advance);
      maxPoints = Math.max(maxPoints, glyph.points || 0);
      maxContours = Math.max(maxContours, glyph.contours || 0);
    });
    offsets.setUint32(glyphs.length * 4, at);

    /* 아래 한계를 밝히면 hhea, OS/2 win, OS/2 typo가 모두 그 값을 쓴다. 브라우저와 운영체제마다 읽는 표가 달라 하나만 넓히면 어디에선가
     * 획이 잘린다. */
    var DESCENT = spec.descent || DEFAULT_DESCENT;
    var typo = spec.descent ? [ASCENT, -DESCENT, 0] : [CELL_TOP, CELL_TOP - UPM, ASCENT + DESCENT - UPM];
    var date = spec.date || new Date(0);
    var family = spec.familyName || "FontKku";
    var style = spec.styleName || "Regular";
    // SemiBold·ExtraBold는 보통체와 짝을 이루는 Bold가 아니다.
    var bold = /bold/i.test(String(style).replace(/(?:semi|demi|extra|ultra)[\s-]*bold/gi, ""));
    var italic = /italic|oblique/i.test(style);
    var chosenName = spec.postscriptName;
    var postscript = chosenName ? asciiName(chosenName) : asciiName(family) + "-" + asciiName(style);

    var head = new ByteWriter();
    head.u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x0009).u16(UPM);
    longDateTime(head, date);
    longDateTime(head, date);
    head.i16(fontBox[0]).i16(fontBox[1]).i16(fontBox[2]).i16(fontBox[3]).u16((bold ? 1 : 0) | (italic ? 2 : 0)).u16(8).i16(2).i16(1).i16(0);

    var hhea = new ByteWriter();
    hhea.u32(0x00010000).i16(ASCENT).i16(-DESCENT).i16(0).u16(maxAdvance).i16(minLsb).i16(minRsb).i16(maxExtent)
      .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(glyphs.length);

    var maxp = new ByteWriter();
    maxp.u32(0x00010000).u16(glyphs.length).u16(maxPoints).u16(maxContours)
      .u16(maxCompositePoints).u16(maxCompositeContours)
      .u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(maxComponents).u16(maxComponents ? 1 : 0);

    /* 한글과 공백만 들어 있으면 OS/2와 cmap 형식 4가 정렬한 목록 하나를 함께 쓴다. */
    var codes = Object.keys(mapping).map(Number);
    var bmp = codes.every(function (code) { return code <= 0xffff; }) ? codes :
      codes.filter(function (code) { return code <= 0xffff; }).sort(function (a, b) { return a - b; });
    codes.sort(function (a, b) { return a - b; });
    var os2 = new ByteWriter();
    os2.u16(4).i16(Math.min(common === undefined ? UPM : common, 0x7fff)).u16(spec.weightClass || (bold ? 700 : 400)).u16(5).u16(0)
      .i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(50).i16(300).i16(0)
      .append([2, 0, 5, 0, 0, 0, 0, 0, 0, 0])
      .u32(0).u32(1 << 24).u32(0).u32(0) // ulUnicodeRange2 bit 56: Hangul Syllables
      .tag("FKKU").u16(0x0080 | (bold ? 0x0020 : 0) | (italic ? 0x0001 : 0) | (bold || italic ? 0 : 0x0040)) // fsSelection
      .u16(codes.length ? Math.min(codes[0], 0xffff) : 0).u16(codes.length ? Math.min(codes[codes.length - 1], 0xffff) : 0)
      .i16(typo[0]).i16(typo[1]).i16(typo[2]).u16(ASCENT).u16(DESCENT)
      .u32(1 << 19).u32(0) // 코드 페이지: 한국어(완성형)
      .i16(0).i16(0).u16(0).u16(32).u16(0);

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
      cmap: cmapTable(mapping, bmp),
      glyf: glyf.subarray(0, at),
      head: head.bytes,
      hhea: hhea.bytes,
      hmtx: hmtx,
      loca: loca,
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
      offset += paddedLength(bytes.length);
      return record;
    });
    var tableSum = 0;
    records.forEach(function (record) {
      out.tag(record.tag).u32(record.sum).u32(record.offset).u32(record.length);
      tableSum = (tableSum + record.sum) >>> 0;
    });
    var bytes = packedBytes(out, offset, records);
    var headOffset = records.filter(function (r) { return r.tag === "head"; })[0].offset;
    /* 표가 4바이트 경계에서 시작하고 채움이 0이므로 머리와 표별 체크섬의 합이 파일 전체의 합이다. */
    var adjustment = (0xb1b0afba - checksum(out.bytes) - tableSum) >>> 0;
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
    /* 이미 떼어 둔 표 하나를 그대로 보낸다. 큰 표도 쓰는 쪽이 막히지 않게 읽기를 먼저 시작한다. */
    var stream = new CompressionStream("deflate");
    var writer = stream.writable.getWriter();
    var result = await Promise.all([
      new Response(stream.readable).arrayBuffer(),
      writer.write(bytes), writer.close()
    ]);
    return new Uint8Array(result[0]);
  }

  /* 글꼴 하나(sfnt)의 머리와 표 목록이 바이트 안에 다 들어 있는가 */
  function isFont(bytes) {
    if (Object.prototype.toString.call(bytes) !== "[object Uint8Array]" || bytes.length < 28 ||
        [0x00010000, 0x4f54544f, 0x74727565].indexOf(readU32(bytes, 0)) < 0) { // 1.0, "OTTO", "true"
      return false;
    }
    var end = 12 + readU16(bytes, 4) * 16;
    if (end === 12 || end > bytes.length) { return false; }
    for (var at = 12; at < end; at += 16) {
      if (readU32(bytes, at + 8) + readU32(bytes, at + 12) > bytes.length) { return false; }
    }
    return true;
  }

  /* TTF → WOFF 1.0(테이블마다 zlib). CompressionStream이 없으면 null. */
  async function toWoff(ttf) {
    if (!isFont(ttf)) {
      throw new TypeError("font-kku-export: toWoff() needs the bytes (Uint8Array) of one whole TrueType or OpenType font file");
    }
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
      // Node Buffer의 slice는 원본을 공유한다. 압축에 넘길 때는 지금 읽은 표를 보존한다.
      var compressed = await deflate(data.buffer === ttf.buffer ? new Uint8Array(data) : data);
      entries.push({
        tag: tag,
        checksum: readU32(ttf, at + 4),
        origLength: length,
        bytes: compressed && compressed.length < length ? compressed : data
      });
    }
    var header = 44 + numTables * 20;
    var offset2 = header;
    entries.forEach(function (entry) {
      entry.offset = offset2;
      offset2 += paddedLength(entry.bytes.length);
    });
    var w = new ByteWriter();
    w.tag("wOFF").u32(0x00010000).u32(offset2).u16(numTables).u16(0).u32(ttf.length).u16(1).u16(0)
      .u32(0).u32(0).u32(0).u32(0).u32(0);
    entries.forEach(function (entry) {
      w.tag(entry.tag).u32(entry.offset).u32(entry.bytes.length).u32(entry.origLength).u32(entry.checksum);
    });
    return packedBytes(w, offset2, entries);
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
  var MAX_MARKER_TEMPLATES = 256;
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
  function drawnBox(span, view) {
    var svg = span.firstElementChild && span.querySelector(':scope > [part="vector"]');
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
    var style = view.getComputedStyle(span);
    var w = span.offsetWidth;
    var h = span.offsetHeight;
    if (span.dataset.element === "ring") {
      var borders = [style.borderLeftWidth, style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth].map(function (v) {
        return parseFloat(v) || 0;
      });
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

  /* 화면에서 다음 글자가 시작하는 거리. 글꼴마다, 음절과 낱자마다 다르므로 글자 칸에서 읽는다. */
  function glyphAdvance(glyphStyle, k) {
    return advanceOf(k * (parseFloat(glyphStyle.width) + (parseFloat(glyphStyle.marginInlineEnd) || 0)), UPM);
  }

  /* 화면의 띄어쓰기 폭. 글꼴 CSS가 em이 아닌 길이나 calc()로 줄 수 있어 표식의 상자로 잰다. 전각 공백은 온폭이다. */
  function spaceAdvances(doc, view, glyph, k) {
    var probe = marker(doc, "0", "0");
    probe.style.width = "var(--fy-space-width, 0.5em)";
    probe.style.marginInlineEnd = "var(--fy-word-gap, 0)";
    glyph.appendChild(probe);
    var space = glyphAdvance(view.getComputedStyle(probe), k);
    probe.remove();
    return { 32: space, 160: space, 12288: UPM };
  }

  function checkMeasuringBox(box, options, start) {
    if (!box.getClientRects().length) {
      var details = { font: options.font || null, jamoSet: options.jamoSet || null };
      throw start
        ? exportError("EXPORT_SOURCE_CHANGED", "the page removed the measuring box or hid the element that holds it during layout — " +
          "export again while the page keeps its content, or pass root: an element the page does not redraw or hide", details)
        : exportError("EXPORT_NO_GLYPHS", "nothing can be measured inside an element that is not displayed (display: none) — " +
          "show it, or pass root: an element that is displayed", Object.assign({ missing: options.chars.slice() }, details));
    }
  }

  /* WebKit은 화면 좌표를 구할 때 스크롤 거리를 더했다 빼면서 작은 배율 차이를 만든다.
   * 문서 좌표를 바로 읽을 수 있으면 측정용 고정 요소도 문서 첫 화면의 같은 자리에 둔다.
   * 진행 중에도 화면을 움직일 수 있으므로 묶음마다 한 번씩만 위치를 읽는다. */
  function webkitPageOffset(view) {
    if (typeof view.webkitConvertPointFromNodeToPage !== "function" || typeof view.WebKitPoint !== "function") {
      return null;
    }
    var x = view.scrollX || 0, y = view.scrollY || 0;
    return x || y ? { x: x, y: y, zero: new view.WebKitPoint(0, 0) } : null;
  }

  function positionCell(host, pinned) {
    host.style.position = pinned ? "fixed" : "absolute";
    host.style.left = pinned ? "-200000px" : "0";
    host.style.top = "0";
  }

  /* 로컬 명령이 코어와 두 CSS, 자소판이면 그림까지 확인해 빈 문서에서 전체 파일을 만들 때만 쓴다.
   * 페이지에서는 같은 외접 상자라도 조상의 회전·반사나 표식을 고르는 규칙에 따라 모서리가 다르다. */
  function plainFullFile(options) {
    var size = options.cellSize || 256;
    return !options.document && !options.root && options.text === undefined && options.batch === 240 &&
      !options.jamoSet && !options.design && !options.sheet && (size === 64 || size === 128 || size === 256);
  }

  function localCorners(doc, options, cellMaterial, fixedBox) {
    if (!plainFullFile(options)) { return null; }
    if (cellMaterial) {
      var sheet = checkedSheet(doc);
      var sample = fixedBox && fixedBox.firstElementChild;
      if (!sheet || !sheet.points || sheet.points !== options.font || !sample) { return null; }
      var style = doc.defaultView.getComputedStyle(sample);
      return sheet.url === cssUrl(style.getPropertyValue("--fy-sprite-url")) ? new Map() : null;
    }
    return (!options.font || options.font === "sebul") &&
      typeof Symbol === "function" && Symbol.for && doc[Symbol.for("font-kku.export.checked-element")] === true
      ? new Map() : null;
  }

  /* 자소판은 모서리를 정하는 자모의 변환과 잘림·확대 값도 비교한다(CROP_X, CROP_Y, CELL_SPAN). */
  function cellCornerKey(node, view) {
    var style = view.getComputedStyle(node);
    return [node.dataset.spriteJamoKind, style.transform,
      style.getPropertyValue("--fy-optical-sprite-crop-x"), style.getPropertyValue("--fy-sprite-crop-x"),
      style.getPropertyValue("--fy-optical-sprite-crop-y"), style.getPropertyValue("--fy-sprite-crop-y"),
      style.getPropertyValue("--fy-sprite-cell"), style.getPropertyValue("--fy-optical-sprite-zoom"),
      style.getPropertyValue("--fy-sprite-zoom")].join("|");
  }

  /* 굵기를 맞춘 뒤의 화면 위치·크기, 변환과 표식을 놓을 상자가 모두 같은 첫 마디나 칸에서 세 점을 잰다.
   * 같은 묶음에서는 아래 쓰기와 읽기가 같은 순서다. 다음 묶음에 남기는 것은 숫자 세 쌍뿐이다. */
  function sharedCorners(points, entry, view) {
    var r = entry.node.getBoundingClientRect();
    var key = entry.shape
      ? entry.shape.kind + "|" + entry.shape.box + "|" + entry.node.style.getPropertyValue("--fy-el-angle")
      : cellCornerKey(entry.node, view);
    key += "|" + r.x + "|" + r.y + "|" + r.width + "|" + r.height;
    var sample = points.get(key);
    if (sample) {
      entry.sample = sample;
      return true;
    }
    if (points.size < 4096) {
      entry.sample = {};
      points.set(key, entry.sample);
    }
    return false;
  }

  /* 검산한 자소판 5종은 같은 초성·중성이라도 받침에 따라 앞 두 칸의 위치와 잘림이 달라진다.
   * 반대로 같은 중성·종성도 초성에 따라 마지막 칸이 달라진다. 서로 바꿔도 모든 점이 같은 문맥만 묶는다.
   * 이 범위는 CSS를 포함한 원본과 함께 probe_engine_export.py --check-layout-points로 다시 확인한다. */
  function sheetContexts() {
    function group(order, sets) {
      return order.split("").map(function (ch) {
        for (var i = 0; i < sets.length; i += 1) {
          if (sets[i].indexOf(ch) >= 0) { return sets[i][0]; }
        }
        return ch;
      });
    }
    var finals = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
    return {
      vertical: group(finals, ["ㄱㄲㅁㅆㅇㅋ", "ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ", "ㄷㅈㅊㅍㅎ", "ㄹㅂㅌ"]),
      other: group(finals, ["ㄱㄲㄳㄵㄶㄷㅁㅂㅅㅆㅇㅈㅋㅍ", "ㄹㄺㄻㄼㄽㄾㄿㅀㅄㅊㅌ"]),
      initial: group("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", ["ㄱㄲ", "ㄴㄷㄸㅁㅂㅃㅅㅆㅇㅈㅉㅋㅍ", "ㄹㅊㅌ"])
    };
  }

  /* 로컬 전체 명령의 받침 있는 음절만 대상으로 한다. 같은 초성·중성의 앞부분과 같은 중성·종성의 뒷부분을
   * 처음 등장할 때 직접 잰다. 마디의 칸 이름과 변환은 그 뒤에 바꾸지 않으므로 두 목록을 그대로 이어 쓴다.
   * 묶음 안에서 먼저 나온 글자도 조립할 수 있게 측정할 대상을 정한 뒤 같은 순서로 결과를 채운다. */
  function measuredParts(doc, box, options, sheet) {
    var flow = options.font === "sebul";
    var contexts = sheet && sheetContexts();
    var heads = new Map();
    var tails = new Map();
    var spacer;
    var columns = 1;
    return {
      plan: function (ch, index) {
        var n = ch.charCodeAt(0) - SYLLABLE_FIRST;
        var t = n % 28;
        if (!index || !t || (flow && index % columns === 0)) { heads.clear(); }
        if (n < 0 || !t) { return null; }
        var vowel = Math.floor(n % 588 / 28);
        var vertical = vowel < 8 || vowel === 20; // ㅏ~ㅖ, ㅣ
        var front = sheet ? (vertical ? contexts.vertical : contexts.other)[t] : "";
        var back = n % 588 + (sheet && !vertical ? contexts.initial[Math.floor(n / 588)] : "");
        var head = heads.get(front);
        var tail = tails.get(back);
        if (head && tail) { return { head: head, tail: tail }; }
        var sample = {};
        if (!head) { heads.set(front, sample); }
        if (!tail) { tails.set(back, sample); }
        return sample;
      },
      slots: function (hosts) {
        if (!spacer) { return hosts.filter(Boolean); }
        return hosts.map(function (host) { return host || spacer.cloneNode(false); });
      },
      read: function (sample, glyph, item, rect) {
        /* 명시 세벌식은 원래 줄의 첫 글자에서 사선 보정 좌표가 달라진다. 직접 재지 않는 글자도
         * 빈 칸을 두어 줄바꿈을 지키고, 위에서 매 줄 맨 앞부터 초성·중성을 새로 잰다. */
        if (flow && !spacer) {
          columns = Math.floor(box.clientWidth / rect.width) || 1;
          spacer = doc.createElement("span");
          spacer.style.cssText = "display:inline-block;vertical-align:top;width:" + rect.width + "px;height:" + rect.height + "px";
        }
        var count = sheet ? 1 : item.glyph.querySelectorAll('[data-jamo-role="jongseong"] [part="element"]').length;
        if (!count || count >= glyph.components.length || item.nodes.length !== glyph.components.length ||
            (sheet && glyph.components.length !== 3)) {
          throw exportError("EXPORT_SOURCE_CHANGED", "the measured syllable no longer has the expected parts",
            { font: options.font || null, jamoSet: null });
        }
        sample.advance = glyph.advance;
        sample.prefix = glyph.components.slice(0, -count);
        sample.coda = glyph.components.slice(-count);
      }
    };
  }

  async function captureLayout(options, checkSource, selection, fixedBox, cellMaterial) {
    var FontKku = pageGlobal("FontKku");
    if (!FontKku || typeof FontKku.upgradeAll !== "function") {
      throw new Error("font-kku-export: load font-kku.js (window.FontKku) first");
    }
    var doc = options.document || global.document;
    var parent = options.root || doc.body;
    var box = doc.createElement("div");
    box.setAttribute("aria-hidden", "true");
    /* 이 상자의 바탕 요소만 코어 CSS에서 선택 표시를 미리 정한다.
     * 모서리 표식을 붙일 때마다 :has()가 글자 전체의 스타일을 다시 계산하지 않게 한다. */
    box.setAttribute("data-fy-export-layout", "");
    /* 페이지의 글 방향과 들여쓰기는 부품 자리를 옮긴다. 물려받지 않게 밝힌다. */
    box.style.cssText = "position:absolute;left:-200000px;top:0;width:4000px;visibility:hidden;pointer-events:none;" +
      "direction:ltr;writing-mode:horizontal-tb;text-indent:0;";
    parent.appendChild(box);
    /* 페이지의 zoom은 선 굵기까지 배율대로 반올림하므로 상자에서 지운다. 남은 배율(transform: scale)은 화면에서 잰 길이를 나눠
     * 글자 크기와 같은 CSS px로 되돌린다. 가로세로가 다른 배율과 회전은 되돌리지 못한다. */
    if (box.currentCSSZoom && box.currentCSSZoom !== 1) { box.style.zoom = String(1 / box.currentCSSZoom); }
    var shown = Math.round(box.getBoundingClientRect().width / 4000 * 1e4) / 1e4 || 1;
    var result = [];
    var sources = Object.create(null);
    // 디자인과 세트를 둘 다 지정했을 때만 이미 그린 획의 출처를 읽는다.
    var usage = selection && selection.design && typeof Symbol === "function" && Symbol.for &&
      FontKku[Symbol.for("font-kku.usage.v1")];
    var missing = [];
    var unclipped = 0;
    var spaces;
    var spacesFrom;
    var view = doc.defaultView || global;
    /* 각 묶음에서 같은 모서리의 첫 표식을 나머지 표식의 원본으로 쓴다.
     * 모두 복제한 뒤 페이지에 붙여야 페이지가 바꾼 표식이 섞이지 않는다. */
    var markerTemplates = new Map();
    var cornerSamples = localCorners(doc, options, cellMaterial, fixedBox);
    /* 확인한 명령에서 글꼴을 생략한 기본 글꼴은 조립 전에 같은 원점에 놓아도 세 점이 같다.
     * 세벌식을 명시하면 일부 사선의 위치가 달라지므로 조립한 뒤에 옮긴다. */
    var sharedOrigin = cornerSamples && !options.font;
    var parts = cornerSamples && measuredParts(doc, box, options, cellMaterial);
    if (sharedOrigin) { box.style.left = "-4096px"; }
    function cornerMarker(left, top) {
      var key = left + "|" + top;
      var template = markerTemplates.get(key);
      if (template) { return template.cloneNode(false); }
      var node = marker(doc, left, top);
      if (markerTemplates.size < MAX_MARKER_TEMPLATES) { markerTemplates.set(key, node); }
      return node;
    }
    var batch = options.batch;
    try {
      for (var start = 0; start < options.chars.length; start += batch) {
        if (start && checkSource) { checkSource(); }
        // 조립 직후 스크롤 위치를 읽으면 아직 자리를 잡지 않은 글자까지 한 번 더 배치한다.
        var offset = webkitPageOffset(view);
        // 조상에 transform 등이 있으면 고정 요소도 문서와 함께 움직인다.
        var shift = offset && !(fixedBox && fixedBox.offsetParent) ? offset : null;
        // 화면 좌표로 읽는 브라우저는 스크롤로 원점이 멀어지지 않게 한다.
        var pinToView = !offset && (view.scrollX || view.scrollY);
        var chars = options.chars.slice(start, start + batch);
        var plan = parts && chars.map(parts.plan);
        var hosts = chars.map(function (ch, index) {
          if (plan && plan[index] && plan[index].head) { return null; }
          var host = hostFor(doc, options, ch);
          // 자소판과 벡터는 조립 뒤에도 같은 자리에 놓인다. 두 번 배치하지 않도록 먼저 위치를 준다.
          if (cellMaterial || sharedOrigin) { positionCell(host, !sharedOrigin && pinToView); }
          if (usage) { usage.observe(host, true); }
          return host;
        });
        box.replaceChildren.apply(box, parts ? parts.slots(hosts) : hosts);
        FontKku.upgradeAll(box);
        // Firefox는 앞글자 수나 줄바꿈에 따라 끝자리가 바뀐다. 각 글자를 단독 출력의 첫 칸에 놓는다.
        if (!sharedOrigin) {
          hosts.forEach(function (host) {
            if (!host) { return; }
            if (drawnFace(host)) {
              host.style.position = "fixed";
              host.style.left = shift ? (-4096 - shift.x) + "px" : "-4096px";
              host.style.top = shift ? -shift.y + "px" : "0";
            } else {
              positionCell(host, pinToView);
            }
          });
        }
        /* 떼어 냈거나 display: none 안에 든 상자에서는 모든 자리가 0으로 읽혀 글자가 통째로 빠지거나 빈 글자가 된다. 빈 상자를 숨기는
         * 페이지 CSS(div:empty)에 걸리지 않게 글자를 넣은 뒤에 본다. */
        /* 자소판과 벡터는 표식을 붙이기 전에 치수를 읽지 않는다. 상자가 있는지 스타일만으로
         * 확인할 수 있으면 배치도 한 번에 한다. 숨은 내용이나 미지원 환경은 원래의 상자로 확인한다. */
        if (!(cellMaterial && typeof box.checkVisibility === "function" && box.checkVisibility())) {
          checkMeasuringBox(box, options, start);
        }
        /* 1) 마디 상자 읽기 — 자소판·벡터 칸은 자모 노드에, 원소·그림 세트 재료는 마디([part="element"])마다. 표식 넣기(쓰기)는 묶음의
         * 읽기가 다 끝난 뒤 한 번에(아래) — 마디마다 읽고 쓰기를 번갈면 마디마다 강제 레이아웃이 일어나 원소 재료 배치의 7할이 drawnBox였다
         * (2026-11-08 Chromium 프로파일, 세벌식 2,000자 7.2초) */
        var work = hosts.map(function (host, index) {
          if (!host) { return { ch: chars[index], nodes: [] }; }
          checkGlyphMapping(FontKku, host, options);
          var glyph = host.querySelector('[part="glyph"]');
          var face = drawnFace(host);
          var nodes;
          if (face) {
            nodes = Array.prototype.map.call(host.querySelectorAll('[part="element"]'), function (span) {
              return { node: span, markers: null, shape: drawnBox(span, view) };
            });
          } else {
            var kinds = String(host.dataset.fySpriteKinds || "").split(/\s+/);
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
            if (cornerSamples && (!entry.shape || entry.shape.kind !== "drawing") &&
                sharedCorners(cornerSamples, entry, view)) { return; }
            if (entry.shape) {
              var b = entry.shape.box;
              entry.markers = [
                cornerMarker(b[0] + "px", b[1] + "px"),
                cornerMarker(b[2] + "px", b[1] + "px"),
                cornerMarker(b[0] + "px", b[3] + "px")
              ];
            } else {
              entry.markers = [
                cornerMarker(CROP_X, CROP_Y),
                cornerMarker("calc(" + CROP_X + " + " + CELL_SPAN + ")", CROP_Y),
                cornerMarker(CROP_X, "calc(" + CROP_Y + " + " + CELL_SPAN + ")")
              ];
            }
          });
        });
        markerTemplates.clear();
        work.forEach(function (item) {
          item.nodes.forEach(function (entry) {
            if (entry.markers) { entry.node.append(entry.markers[0], entry.markers[1], entry.markers[2]); }
          });
        });
        /* 3) 한 번에 읽기. 표식을 넣으면 :has()로 상자가 숨을 수 있다. 좌표를 읽기 직전에도 확인한다. */
        checkMeasuringBox(box, options, start);
        work.forEach(function (item, index) {
          var slot = plan && plan[index];
          if (!item.host) {
            var repeated = { codepoint: item.ch.codePointAt(0), advance: slot.head.advance,
              components: slot.head.prefix.concat(slot.tail.coda) };
            result.push(repeated);
            return;
          }
          if (!item.face && item.material !== "sprite" && item.material !== "vector") {
            missing.push(item.ch);
            return;
          }
          /* 자소판·벡터 칸은 글자 칸([part="glyph"]) 원점이다(글자 칸 위 = 바탕 요소 위). 원소·그림 세트 재료의 글자 칸은 바탕 요소 안에서
           * 아래로 내려앉아(위에 0.15em 여유) 같은 원점이면 글꼴 파일이 런타임보다 그만큼 위에 그려진다 — 바탕 요소 상자를 원점으로 삼아
           * 같은 크기의 글줄에서 런타임과 같은 자리에 놓이게 한다 */
          var origin = item.face ? item.host : item.glyph;
          var glyphRect = origin.getBoundingClientRect();
          if (!glyphRect.width && !glyphRect.height) { checkMeasuringBox(origin, options, start); }
          var originPoint = offset && view.webkitConvertPointFromNodeToPage(origin, offset.zero);
          var glyphStyle = view.getComputedStyle(item.glyph);
          var fontSize = parseFloat(glyphStyle.fontSize) || SIZE;
          var k = UPM / fontSize;
          var hostStyle = null;
          /* 기본 세벌식은 음절이 있을 때와 낱자뿐일 때 띄어쓰기가 다르다. 전체 글꼴은 낱자부터 읽으므로 첫 음절에서 한 번 더 잰다. */
          if (!spaces || (!spacesFrom && isSyllable(item.ch.codePointAt(0)))) {
            spacesFrom = isSyllable(item.ch.codePointAt(0));
            spaces = spaceAdvances(doc, view, item.glyph, k);
          }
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
              var inset = parseInsetPx(clip, r.width / shown, r.height / shown);
              if (!inset) {
                unclipped += 1;
                return;
              }
              hoekClips.set(hoek, [(r.left - glyphRect.left) / shown + inset[3], (r.top - glyphRect.top) / shown + inset[0],
                (r.right - glyphRect.left) / shown - inset[1], (r.bottom - glyphRect.top) / shown - inset[2]]);
            });
          }
          item.nodes.forEach(function (entry) {
            var pts = entry.markers ? entry.markers.map(function (m) {
              var r = m.getBoundingClientRect();
              // 페이지가 빈 i 또는 바탕 요소만 숨기면 바깥 상자는 있어도 표식은 전부 (0, 0)이다.
              // 실제 원점은 상자가 있다. 원소 재료에서 일부러 숨긴 개별 마디는 아래의 길이 검사로 계속 거른다.
              if (r.left === 0 && r.top === 0 && (!entry.shape || entry.node.getClientRects().length)) {
                checkMeasuringBox(m, options, start);
              }
              // WebKit 문서 좌표만으로는 숨은 표식을 가릴 수 없어 위에서 화면 상자를 먼저 확인한다.
              if (originPoint) {
                var pt = view.webkitConvertPointFromNodeToPage(m, offset.zero);
                return [(pt.x - originPoint.x) / shown, (pt.y - originPoint.y) / shown];
              }
              return [(r.left - glyphRect.left) / shown, (r.top - glyphRect.top) / shown];
            }) : entry.sample.points;
            if (entry.sample && entry.markers) { entry.sample.points = pts; }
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
              if (hoekClips.size || (usage && entry.shape.svg)) {
                hoek = entry.node.closest && entry.node.closest('[part="hoek"]');
              }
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
              var row = spriteRow(style, item.host, options);
              var key = "r" + row + "-" + entry.node.dataset.spriteJamo;
              var cellPx = Math.hypot(x1 - x0, y1 - y0);
              var clip = parseInset(style.clipPath, cellPx);
              cellName = clip ? key + "@" + clip.map(function (v) { return v.toFixed(1); }).join(",") : key;
              if (!sources[cellName]) {
                if (!hostStyle) { hostStyle = view.getComputedStyle(item.host); }
                sources[cellName] = sourceOf(entry.node, item, hostStyle, style, key, clip, row);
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
          var row = { codepoint: item.ch.codePointAt(0), advance: glyphAdvance(glyphStyle, k), components: components };
          if (slot) { parts.read(slot, row, item, glyphRect); }
          result.push(row);
        });
        if (options.onProgress) {
          options.onProgress(Math.min(1, (start + chars.length) / options.chars.length) * 0.6, "layout");
        }
        await nextFrame();
      }
    } finally {
      box.remove();
    }
    return { glyphs: result, sources: sources, missing: missing, unclipped: unclipped, spaces: spaces };
  }

  function cssUrl(value) {
    // 계산된 url("...") 안의 작은따옴표와 닫는 괄호도 폴더·파일 이름의 일부다.
    var match = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^()"'\s]+))\s*\)/i.exec(String(value || ""));
    return match ? match[1] || match[2] || match[3] : null;
  }

  /* 굵기 보정 칸을 6행 자소판 아래에 둔 글꼴(data-fy-sprite-weights, sprite-system)은 자소판의 보이는 6행에서 칸을 뜬다 — 그림으로 실은
   * 자소판과 options.sheet(작업실이 고친 자소판)가 모두 6행이다. 묶음은 6행씩이라 행을 6으로 나눈 나머지가 기반 행이다. */
  var SHEET_ROWS = 6;
  /* 초성 ㅎ 아래의 ㅝ·ㅟ만은 굵기가 아니라 모양이 다른 칸이라(scripts/build_jamo_svg.js markUnderHieut) 접지 않는다. options.sheet에는
   * 보이는 6행뿐이라 접는다. */
  var UNDER_HIEUT_ROW = 11;
  function ownWeights(host) {
    return Boolean(host && host.hasAttribute && host.hasAttribute("data-fy-sprite-weights"));
  }
  function spriteRow(style, host, options) {
    var row = parseInt(style.getPropertyValue("--fy-sprite-row"), 10) || 0;
    return ownWeights(host) && (options.sheet || row !== UNDER_HIEUT_ROW) ? row % SHEET_ROWS : row;
  }

  function checkedSheet(doc) {
    return typeof Symbol === "function" && Symbol.for && doc[Symbol.for("font-kku.export.checked-sheet")];
  }

  function sourceOf(node, item, hostStyle, style, key, clip, row) {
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
    } else if (!url) {
      /* 로컬 명령이 원본 CSS와 그림을 모두 확인하고 숨긴 상자의 배경을 비운 경우다.
       * 바탕의 주소가 다르거나 일반 페이지에서 그림을 비운 칸은 그대로 둔다. */
      var checked = checkedSheet(node.ownerDocument);
      if (checked && checked.sourceOnly && checked.url === cssUrl(hostStyle.getPropertyValue("--fy-sprite-url"))) {
        url = checked.url;
      }
    }
    var weights = ownWeights(item.host);
    return {
      kind: "sheet",
      url: url,
      key: key,
      clip: clip,
      col: parseInt(node.dataset.spriteJamoIndex, 10) || 0,
      row: weights ? row % SHEET_ROWS : row,
      block: weights ? Math.floor(row / SHEET_ROWS) : 0,
      cols: parseInt(hostStyle.getPropertyValue("--fy-sprite-cols"), 10) || 21,
      rows: weights ? SHEET_ROWS : parseInt(hostStyle.getPropertyValue("--fy-sprite-rows"), 10) || 2
    };
  }

  function openImage(doc, url, cors) {
    return new Promise(function (resolve, reject) {
      var image = new (doc.defaultView || global).Image();
      if (cors) { image.crossOrigin = "anonymous"; }
      image.onload = function () { resolve(image); };
      image.onerror = reject;
      image.src = url;
    });
  }

  /* 다른 서버(CDN)의 그림은 CORS로 청해야 화소를 읽을 수 있다. 화면의 배경 칠은 CORS 없이 받으므로, Origin이 있을 때만 허용 머리를 주는
   * 서버에서는 Chromium이 그때 받아 둔 응답으로 CORS 요청을 막는다 — 막히면 캐시를 거치지 않고 한 번 더 받는다. */
  async function loadImage(doc, url, options) {
    var address = doc.createElement("a");
    address.href = url;
    var remote = /^https?:$/.test(address.protocol);
    try {
      return await openImage(doc, url, remote);
    } catch (error) { /* 아래에서 다시 받거나 까닭을 가린다 */ }
    if (remote) {
      var copy = null;
      try {
        var response = await fetch(address.href, { cache: "reload" });
        if (response.ok) { copy = URL.createObjectURL(await response.blob()); }
        if (copy) { return await openImage(doc, copy); }
      } catch (error) { /* 받지 못했다 */ } finally {
        if (copy) { URL.revokeObjectURL(copy); }
      }
    }
    var shown = remote && await openImage(doc, url).then(function () { return true; }, function () { return false; });
    // data: 주소에는 그림 원문이 통째로 들어 있어 문구에 옮기지 않는다.
    throw exportError("EXPORT_IMAGE_FAILED", shown
      ? "the page may show " + url + " but not read its pixels — its server must send Access-Control-Allow-Origin, or put the jamo sheet on the page's own server"
      : "could not load " + (/^data:/i.test(url)
        ? "a jamo drawing (a data: image) — a Content-Security-Policy must allow data: in img-src"
        : url + " — check the address and the img-src of the page's Content-Security-Policy"),
      { font: options.font || null, jamoSet: options.jamoSet || null });
  }

  /* 보이는 6행 아래의 묶음은 보기 상자를 그만큼 내린 사본에서 읽는다. 자소판의 글을 받지 못하는 페이지(CSP connect-src·img-src)에서는
   * null — 접은 행의 칸으로 그린다. */
  async function lowerBlock(doc, url, block, options) {
    try {
      var text = await (await fetch(url)).text();
      return await loadImage(doc, "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
        text.replace(/(<svg\b[^>]*\sviewBox=")(\S+) (\S+) (\S+) (\S+)"/, function (all, head, x, y, w, h) {
          return head + [x, Number(y) + block * h, w, h].join(" ") + "\"";
        })), options);
    } catch (error) {
      return null;
    }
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

  function clearCanvas(canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }

  /* 자소판 한 장을 통째로 그린 캔버스. 브라우저마다 다른 한도를 넘으면 null을 주거나, 던지거나, 말없이 빈 그림이 되므로 점 하나를
   * 찍어 본다. 넘었거나 화소가 2^27(메모리 512MB)보다 많으면 null — 칸마다 따로 그린다. */
  function wholeSheet(doc, image, width, height, usedHeight, compact) {
    if (width * height > 134217728) { return null; }
    var canvas = doc.createElement("canvas");
    canvas.width = width;
    /* Chromium에서 높이 16384px를 경계로 같은 SVG도 획 가장자리의 알파가 달랐다.
     * 확인한 원본·크기에서만 마지막 행 한 화소 아래까지 줄이고 그 경계를 넘나들지 않는다.
     * 원본 전체를 그리는 배율과 캔버스 한도를 판단하는 크기는 그대로 둔다. */
    var limit = usedHeight + 1;
    canvas.height = compact && limit < height ? (height >= 16384 ? Math.max(limit, 16384) : limit) : height;
    try {
      var context = canvas.getContext("2d", { willReadFrequently: true });
      context.fillRect(0, 0, 1, 1);
      if (context.getImageData(0, 0, 1, 1).data[3]) {
        context.clearRect(0, 0, 1, 1);
        if (limit < height) {
          context.beginPath();
          context.rect(0, 0, width, limit);
          context.clip();
        }
        context.drawImage(image, 0, 0, width, height);
        return canvas;
      }
    } catch (error) {
      /* 캔버스 한도를 넘으면 아래에서 비우고 칸마다 그린다. */
    }
    clearCanvas(canvas);
    return null;
  }

  /* 검산한 21×90 원본의 256px 전체 명령에서만 쓴다. 세로를 나누면 16384px 경계에서 가장자리 알파가 달라진다.
   * 세 열씩 읽거나 작은 판에서 같은 칸만 남기면 자수의 알파가 달라진다. 높이와 배율을 지키고 일곱 열씩
   * 나눠 필요한 칸과 바깥 한 화소만 그린다. 그림판 한도를 만나면 원래 방식으로 한 장을 그린다. */
  function checkedSheetPixels(doc, image, size, usedHeight, names, sources) {
    var columns = 7;
    var strips = [[], [], []];
    var pixels = [];
    for (var n = 0; n < names.length; n += 1) {
      var cell = sources[names[n]];
      if (cell.kind !== "sheet" || cell.url !== image.src || cell.block || cell.cols !== 21 || cell.rows !== 90 ||
          !Number.isInteger(cell.row) || cell.row < 0 || cell.row >= 90 ||
          !Number.isInteger(cell.col) || cell.col < 0 || cell.col >= 21) { return null; }
      var key = cell.row * 21 + cell.col;
      if (pixels[key] === undefined) {
        pixels[key] = null;
        strips[Math.floor(cell.col / columns)].push(cell);
      }
    }
    var canvas = doc.createElement("canvas");
    canvas.width = columns * size;
    canvas.height = Math.min(90 * size, Math.max(usedHeight + 1, 16384));
    try {
      var context = canvas.getContext("2d", { willReadFrequently: true });
      context.fillRect(0, 0, 1, 1);
      if (!context.getImageData(0, 0, 1, 1).data[3]) { return null; }
      for (var s = 0; s < strips.length; s += 1) {
        var strip = strips[s];
        if (!strip.length) { continue; }
        var left = s * canvas.width;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.save();
        context.beginPath();
        strip.forEach(function (c) {
          context.rect(c.col * size - left - 1, c.row * size - 1, size + 2, size + 2);
        });
        context.clip();
        context.drawImage(image, -left, 0, 21 * size, 90 * size);
        context.restore();
        strip.forEach(function (c) {
          pixels[c.row * 21 + c.col] = context.getImageData(c.col * size - left, c.row * size, size, size).data;
        });
        if (context.isContextLost && context.isContextLost()) { return null; }
      }
      return pixels;
    } catch (error) {
      return null;
    } finally {
      clearCanvas(canvas);
    }
  }

  async function cellOutlines(sources, options) {
    var doc = options.document || global.document;
    var canvas = doc.createElement("canvas");
    var sheets = new Map();
    try {
      return await traceCells(sources, options, doc, canvas, sheets);
    } finally {
      /* 21열 90행을 칸마다 256px로 그리면 약 473MiB다. 진행 콜백이 작업을 취소해도 그림을 바로 놓는다. */
      clearCanvas(canvas);
      sheets.forEach(function (blocks) {
        blocks.forEach(function (block) { if (block.whole) { clearCanvas(block.whole); } });
      });
    }
  }

  function fullyOpaque(data, size) {
    if (data.length !== size * size * 4) { return false; }
    for (var i = 3; i < data.length; i += 4) {
      if (data[i] !== 255) { return false; }
    }
    return true;
  }

  async function traceCells(sources, options, doc, canvas, sheets) {
    var size = options.cellSize || 256;
    canvas.width = size;
    canvas.height = size;
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var names = Object.keys(sources);
    var cells = [];
    var solid;
    var yielded = Date.now();
    for (var n = 0; n < names.length; n += 1) {
      // 원소·자소판은 이미지 대기 없이 수백 칸을 연달아 그릴 수 있다.
      // 진행 표시를 쓰는 작업에서만 입력을 처리할 기회를 준다. 한 칸의 윤곽은 한 번에 완성한다.
      if (options.onProgress && n && Date.now() - yielded >= 40) {
        await delay(0);
        yielded = Date.now();
      }
      var source = sources[names[n]];
      var data = null;
      context.clearRect(0, 0, size, size);
      if (source.kind === "vector") {
        var vectorImage = await loadImage(doc, vectorCellUrl(source, options.stroke), options);
        context.drawImage(vectorImage, 0, 0, size, size);
      } else if (source.kind === "line" || source.kind === "ring") {
        drawCssShape(context, size, source);
      } else if (source.kind === "drawing") {
        /* 화면 비례 그대로(긴 쪽이 size) — 획이 non-scaling-stroke라 비례를 늘이면 굵기가 한쪽으로 늘어난다. 빈 쪽은 아핀(fx·fy)이 맡는다 */
        var cw = source.raster.w;
        var ch = source.raster.h;
        var drawingImage = await loadImage(doc, drawingUrl(source, cw, ch, source.raster.stroke), options);
        context.drawImage(drawingImage, 0, 0, cw, ch);
      } else {
        var url = options.sheet || source.url;
        if (!url) {
          source.emptyReason = "unavailable";
          continue;
        }
        /* 시트 전체를 칸 size px로 한 번 그려 둔다 — SVG는 그 해상도로 다시 그려져 선명하다. */
        /* data: 주소에는 그림 전체가 담긴다. 주소를 그대로 키로 쓰고
         * 그 안에서 그리기 크기와 묶음을 구분해 같은 긴 문자열의 복사를 줄인다. */
        var address = String(url);
        var blocks = sheets.get(address);
        if (!blocks) {
          blocks = new Map();
          sheets.set(address, blocks);
        }
        var sheetKey = source.cols + "x" + source.rows + "|" + source.block;
        var sheet = blocks.get(sheetKey);
        if (!sheet) {
          var image = (source.block && await lowerBlock(doc, url, source.block, options)) || await loadImage(doc, url, options);
          /* 행을 가로지르는 그림은 한 사각형으로 잘라도 알파가 달라질 수 있다. 로컬 명령이 확인하고
           * 그 바이트로 직접 응답한 21×90 자소판만 줄인다. 일반 웹 페이지·묶음·교체한 그림은 전부 그린다. */
          var usedHeight = source.rows * size;
          var pixels = null;
          var checked = checkedSheet(doc);
          if (checked && checked.url === image.src && !options.sheet && !source.block &&
              source.cols === 21 && source.rows === 90 && (size === 64 || size === 128 || size === 256)) {
            usedHeight = names.reduce(function (limit, name) {
              var cell = sources[name];
              return cell.kind === "sheet" ? Math.max(limit, (cell.row + 1) * size) : limit;
            }, 0);
            if (size === 256 && checked.compact && checked.points && checked.points === options.font &&
                plainFullFile(options)) {
              pixels = checkedSheetPixels(doc, image, size, usedHeight, names, sources);
            }
          }
          sheet = { image: image, pixels: pixels, whole: pixels ? null :
            wholeSheet(doc, image, source.cols * size, source.rows * size, usedHeight, checked && checked.compact) };
          blocks.set(sheetKey, sheet);
        }
        if (sheet.pixels) {
          data = sheet.pixels[source.row * 21 + source.col];
        } else if (sheet.whole) {
          context.drawImage(sheet.whole, source.col * size, source.row * size, size, size, 0, 0, size, size);
        } else {
          context.drawImage(sheet.image, -source.col * size, -source.row * size, source.cols * size, source.rows * size);
        }
      }
      try {
        if (!data) { data = context.getImageData(0, 0, size, size).data; }
      } catch (error) {
        throw exportError("EXPORT_IMAGE_FAILED", "the browser does not let the page read the pixels of " +
          (source.kind === "sheet" ? "the jamo sheet" : "a jamo drawing") + " — open the page over http, not file://",
          { font: options.font || null, jamoSet: options.jamoSet || null });
      }
      var contours;
      /* 같은 파일 안에서 화소가 모두 찬 직선만 자르기 전 윤곽을 공유한다.
       * 도형 이름이나 모서리만으로는 실제 캔버스의 알파를 알 수 없다. */
      if (source.kind === "line" && !source.radius && fullyOpaque(data, size)) {
        /* 진행 콜백 뒤에 윤곽 조건이 달라졌으면 같은 화소도 다시 읽는다. */
        if (!solid || solid.threshold !== options.threshold || solid.tolerance !== options.tolerance ||
            solid.minArea !== options.minArea) {
          solid = { threshold: options.threshold, tolerance: options.tolerance, minArea: options.minArea,
            contours: outlineFromPixels(data, size, options, 4) };
        }
        contours = solid.contours;
      } else {
        contours = outlineFromPixels(data, size, options, 4);
      }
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

  function isSyllable(code) {
    return code >= SYLLABLE_FIRST && code <= SYLLABLE_LAST;
  }

  /* 긴 원문 전체를 한 글자씩 배열에 복사하지 않는다. NFC로 맞춘 뒤 처음 만난
   * 코드 포인트만 문자열로 만들어 내보낼 글자와 건너뛴 글자를 각각 원문 차례로 담는다. */
  function requestedChars(text, skipped) {
    var value = String(text).normalize("NFC");
    var seen = new Set();
    var chars = [];
    for (var i = 0; i < value.length; i += 1) {
      var code = value.codePointAt(i);
      if (code > 0xffff) { i += 1; }
      if (seen.has(code)) { continue; }
      seen.add(code);
      var ch = String.fromCodePoint(code);
      if (isSyllable(code) || COMPAT_JAMO.indexOf(ch) >= 0) { chars.push(ch); }
      else if (!/^\s$/.test(ch)) { skipped.push(ch); }
    }
    return chars;
  }

  // ── 내보낼 것이 없으면 거절한다 ───────────────────────────────

  /* 빈 글꼴(.notdef와 공백뿐)을 성공으로 돌려주지 않는다. 오류는 Error에 code를 단다:
   *   EXPORT_NO_HANGUL            text에 한글 음절(U+AC00–D7A3)·호환 자모가 없다(빈 문자열 포함, NFC로 맞춘 뒤)
   *   EXPORT_FONT_NOT_LOADED      그 글꼴 CSS가 문서(root)에 없다 — 필요할 때 받기가 실패했거나 꺼졌거나 오타
   *   EXPORT_SOURCE_CHANGED       배치를 읽는 동안 시트·디자인·그림 세트가 바뀌어 파일을 만들지 않았다. 글꼴과 무관한 시트가 더해져도
   *                               멈춘다 — 코어와 글꼴 CSS를 따로 실은 그림자 트리를 root로 주면 페이지의 시트를 보지 않는다.
   *                               페이지가 측정 상자를 지우거나 display: none으로 숨겨도 같다
   *   EXPORT_JAMO_SET_NOT_LOADED  jamoSet이 등록되지 않았다
   *   EXPORT_UNSUPPORTED_FACE     재료가 그림 자소·벡터 자소가 아니다(원소 획 element, 8칸 그림 세트 svg,
   *                               기기 글꼴 device·system) — error.face
   *   EXPORT_NO_GLYPHS            칸 그림에 잉크가 없다(빈 자소판, 읽지 못한 자소판). 처음부터 display: none인 root도 잴 수 없어 같다
   *   EXPORT_IMAGE_FAILED         칸 그림이나 자소판을 열거나 읽지 못했다(CSP img-src에 data:가 없음, 받지 못한 자소판, 읽기를 허용하는
   *                               머리(Access-Control-Allow-Origin)가 없는 다른 출처의 자소판, Chromium·WebKit에서 file://의 자소판)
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
   * 다른 출처의 시트는 규칙을 읽을 수 없어 주소와 적용 조건만 본다. 런타임이 만들어 붙인 시트(Firefox의 자소판 칸 칠)는 페이지가 바꾼 것이
   * 아니고 자리도 옮기지 않으므로 뺀다. */
  function layoutStyles(host, styles) {
    var root = host.getRootNode();
    var made = styles ? styles.made(host.ownerDocument) : null;
    var sheets = Array.from(root.styleSheets || []).concat(Array.from(root.adoptedStyleSheets || []))
      .filter(function (sheet) { return sheet !== made; });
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

  /* 표본을 그리면 런타임이 그 트리에 코어·확장 CSS를 넣기도 한다. 읽는 중에 도착하면 페이지가 시트를 바꾼 것과 구별할 수 없으니
   * 받던 것이 끝나거나 실패할 때까지 먼저 기다린다. */
  async function pendingStyles(styles, root) {
    var deadline = Date.now() + LOAD_WAIT_MS;
    while (styles && Date.now() < deadline) {
      var loads = styles.pending(root);
      if (!loads.length) { return; }
      await Promise.race([Promise.allSettled(loads), delay(deadline - Date.now())]);
    }
  }

  /* 글자 하나로 먼저 본다 — 11,223자를 다 조립한 뒤에야 빈 글꼴임을 알지 않게. 글꼴 CSS·벡터 자소
   * 세트가 아직 없고 런타임이 받는 중(data-fy-font-pending)이면 도착·실패(font-kku:loaderror)까지
   * 기다린다. 표본 바탕 요소는 position:fixed라 화면을 어디까지 내렸든 런타임이 바로 받는다. */
  async function checkedLayout(options) {
    var FontKku = pageGlobal("FontKku");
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
      var runtimeStyles = typeof Symbol === "function" && Symbol.for ? FontKku[Symbol.for("font-kku.styles.v1")] : null;
      if (options.chars.length > options.batch) {
        await pendingStyles(runtimeStyles, host.getRootNode());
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
        var styles = layoutStyles(host, runtimeStyles);
        checkSource = function () {
          if (!host.isConnected || !host.contains(sample) || layoutStyles(host, runtimeStyles) !== styles) {
            throw exportError("EXPORT_SOURCE_CHANGED", "the font or a style sheet of the page changed during layout — export again once the page is still, " +
              "or pass root: a shadow tree that holds its own core and font CSS", details);
          }
        };
      }
      var selection = setName && {
        name: setName, status: info.jamoSetStatus || null, design: Boolean(info.design), matched: false
      };
      var layout = await captureLayout(options, checkSource, info.face === "svg" ? selection : null, box,
        material === "sprite" || material === "vector");
      layout.selection = selection;
      layout.descent = DEEP_LAYOUTS[host.dataset.fyLayout];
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

  function pageDocument(doc, name) {
    if (!doc || typeof doc.createElement !== "function") {
      throw new Error("font-kku-export: " + name + "() works only in a browser page — run it in a page or a headless browser");
    }
    return doc;
  }

  /* exportFont({ font?, jamoSet?, design?, text?, familyName?, postscriptName?, styleName?, version?, copyright?,
   *   weightClass?, cellSize?, stroke?, sheet?, minArea?, tolerance?, root?, document?, onProgress? })
   * → { ttf, woff, report } (Uint8Array, Uint8Array|null). text가 없으면(undefined·null) 한글 음절
   * 11,172자와 호환 자모 51자. text는 NFC로 맞춘 뒤 한글 음절·호환 자모만 쓴다. 그릴 글자가 하나도
   * 없으면 code가 달린 오류로 거절한다(위 exportError). design은 등록된 디자인 이름(문자열)이다 — 디자인 JSON(객체)은 거절한다. */
  async function exportFont(options) {
    var opts = Object.assign({}, options);
    checkDate(opts.date);
    if (opts.date) { opts.date = new Date(opts.date.getTime()); }
    /* 입력칸의 값을 그대로 넘기기도 한다. 비었거나 NaN이면 기본값, "512"는 512다. */
    opts.cellSize = Number(opts.cellSize || 0);
    if (!(Number.isInteger(opts.cellSize) && opts.cellSize >= 0)) {
      throw new TypeError("font-kku-export: exportFont { cellSize } must be a whole number of pixels (default 256)");
    }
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
    pageDocument(opts.document || global.document, "exportFont");
    var runtime = pageGlobal("FontKku");
    if (!runtime || typeof runtime.upgradeAll !== "function") {
      throw new Error("font-kku-export: load font-kku.js (window.FontKku) first");
    }
    var hasText = opts.text !== undefined && opts.text !== null;
    var skipped = [];
    var chars = hasText ? requestedChars(opts.text, skipped) : defaultChars();
    if (!chars.length) {
      throw exportError("EXPORT_NO_HANGUL", "text has no Hangul to export (syllables U+AC00–U+D7A3 or compatibility jamo, after NFC)",
        { font: opts.font || null, jamoSet: opts.jamoSet || null, skipped: skipped });
    }
    var layout = await checkedLayout(Object.assign({}, opts, { chars: chars }));
    /* 코드 모자이크는 한 획 안에 기호가 여러 개 들어간다. #의 가운데와 $의
     * 작은 틈을 보존한다. 별도 자소판·그림 세트와 호출자가 정한 값은 그대로 둔다. */
    var fine = opts.font === "ascii" && !opts.sheet && !opts.jamoSet && !opts.design;
    var cells = await cellOutlines(layout.sources, fine ? Object.assign({}, opts, {
      minArea: opts.minArea === undefined ? 0.12 : opts.minArea,
      tolerance: opts.tolerance === undefined ? 1.3 : opts.tolerance
    }) : opts);
    var missing = layout.missing.slice();
    var partial = [];
    var drawn = 0;
    var descent = layout.descent || DEFAULT_DESCENT;
    var overflow;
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
      descent: layout.descent,
      weightClass: opts.weightClass,
      date: opts.date,
      cells: cells,
      spaces: layout.spaces,
      glyphs: layout.glyphs
    }, function (glyph, components, box) {
      if (!components.length) {
        /* 처음부터 부품이 없는 글자는 layout.missing에 있다. */
        if (glyph.components.length) { missing.push(String.fromCodePoint(glyph.codepoint)); }
        return;
      }
      drawn += 1;
      /* 파일에 적은 글자별 경계로만 판단한다. 쓰지 않은 칸도 담는 head나 실제 앱에서 자르는 줄 상자와는 다르다. */
      if (box[1] < -descent || box[3] > ASCENT) {
        if (!overflow) { overflow = { count: 0, examples: [], above: 0, below: 0 }; }
        overflow.count += 1;
        if (overflow.examples.length < 5) { overflow.examples.push(String.fromCodePoint(glyph.codepoint)); }
        overflow.above = Math.max(overflow.above, box[3] - ASCENT);
        overflow.below = Math.max(overflow.below, -descent - box[1]);
      }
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
    if (overflow) { report.verticalOverflow = overflow; }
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
    var d = pageDocument(doc || global.document, "download");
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
