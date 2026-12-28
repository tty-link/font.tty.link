#!/usr/bin/env node
"use strict";

var FontKku = require("../font-kku.js");

function printUsage(stream) {
  stream.write("Usage: font-kku-text [text...]\n");
  stream.write("       font-kku-text -             # read from stdin\n");
  stream.write("       font-kku-text -- <text...>  # render remaining args as text (may start with '-')\n");
  stream.write("       echo \"안녕하세요\" | font-kku-text\n");
  stream.write("\n");
  stream.write("Multiple text arguments are joined with a single space.\n");
  stream.write("Piped input may be UTF-8, UTF-16 with a BOM, or CP949 (EUC-KR).\n");
  stream.write("Lines wider than the terminal wrap between syllables; piped output is not wrapped.\n");
  stream.write("Options:\n");
  stream.write("  -h, --help     show this help\n");
  stream.write("  -v, --version  show the installed font-kku version\n");
  stream.write("  -           read text from stdin\n");
  stream.write("  --          stop option parsing; treat every following arg as text\n");
}

function readStdin() {
  return new Promise(function (resolve, reject) {
    var chunks = [];
    process.stdin.on("data", function (chunk) {
      chunks.push(chunk);
    });
    process.stdin.on("end", function () {
      resolve(Buffer.concat(chunks));
    });
    process.stdin.on("error", reject);
  });
}

/* 두 바이트를 CP949 글자로 바꾸는 함수를 만든다(없는 짝은 ""). Node의 euc-kr은 완성형 2,350자만 읽고 A2E6·A2E7(€·®)을 모른다.
 * CP949가 더한 8,822자는 남은 음절을 유니코드 차례로 놓은 것이라 자리를 셈으로 찾는다: 앞 바이트 81–A0은 178자씩,
 * A1–C6은 84자씩이다. */
function cp949Reader() {
  var wansung = new TextDecoder("euc-kr");
  var read = { 0xA2E6: "\u20AC", 0xA2E7: "\u00AE" };
  var known = new Set();
  for (var first = 0xB0; first <= 0xC8; first += 1) {
    for (var second = 0xA1; second <= 0xFE; second += 1) {
      known.add(wansung.decode(Uint8Array.of(first, second)));
    }
  }
  var added = Array.from({ length: 11172 }, function (_, index) {
    return String.fromCharCode(0xAC00 + index);
  }).filter(function (syllable) { return !known.has(syllable); });

  function look(lead, trail) {
    if (lead >= 0xA1 && trail >= 0xA1) {
      var character = lead <= 0xFE && trail <= 0xFE ? wansung.decode(Uint8Array.of(lead, trail)) : "";
      return character.length === 1 && character !== "\uFFFD" ? character : "";
    }
    var column = trail >= 0x41 && trail <= 0x5A ? trail - 0x41
      : trail >= 0x61 && trail <= 0x7A ? trail - 0x61 + 26
      : trail >= 0x81 && trail <= 0xFE ? trail - 0x81 + 52 : NaN;
    return added[lead <= 0xA0 ? (lead - 0x81) * 178 + column : 32 * 178 + (lead - 0xA1) * 84 + column] || "";
  }

  return function (lead, trail) {
    var code = lead * 256 + trail;
    if (read[code] === undefined) {
      read[code] = look(lead, trail);
    }
    return read[code];
  };
}

/* CP949로 읽은 글과 세 가지 셈: wide는 두 바이트 글자의 수, known은 그 가운데 완성형 음절이 차지한 바이트, damaged는 못 읽은
 * 자리의 수다. 끝에서 잘린 글자는 damaged로 세지 않는다. */
function readCp949(bytes) {
  var reader = cp949Reader();
  var result = { text: "", wide: 0, known: 0, damaged: 0 };
  for (var index = 0; index < bytes.length; index += 1) {
    var lead = bytes[index];
    var trail = bytes[index + 1];
    if (lead < 0x80) {
      result.text += String.fromCharCode(lead);
      continue;
    }
    var character = reader(lead, trail);
    result.text += character || "\uFFFD";
    if (character) {
      result.wide += 1;
      result.known += trail < 0xA1 || lead < 0xB0 ? 0 : lead <= 0xC8 ? 2 : 1;
    } else if (index + 1 < bytes.length) {
      result.damaged += 1;
    }
    /* 못 읽은 짝도 둘째가 한글 바이트면 함께 넘긴다. 아니면 뒤의 짝이 모두 한 바이트씩 밀린다. */
    if (character || (lead > 0x80 && lead < 0xFF && trail >= 0x80)) {
      index += 1;
    }
  }
  return result;
}

/* UTF-8로 읽은 글과 같은 셈. known은 여러 바이트 글자가 차지한 바이트다. 처음과 끝에서 잘린 글자(tail -c, head -c)는
 * damaged로 세지 않는다. */
function readUtf8(bytes) {
  var start = 0;
  while (start < 3 && (bytes[start] & 0xC0) === 0x80) {
    start += 1;
  }
  var inner = new TextDecoder("utf-8").decode(bytes.subarray(start), { stream: true });
  var wide = inner.replace(/[\u0000-\u007F\uFFFD]/gu, "");
  return {
    text: new TextDecoder("utf-8").decode(bytes),
    wide: wide.length,
    known: Buffer.byteLength(wide),
    damaged: inner.split("\uFFFD").length - 1,
  };
}

/* 파이프와 파일의 바이트를 글로 읽는다: BOM이 있는 UTF-16, UTF-8(BOM은 뺀다), CP949(EUC-KR) 차례. 한국어 Windows의
 * 명령 프롬프트와 PowerShell 5, 옛 파일이 뒤의 둘을 낸다. 끝에서 잘린 UTF-8(head -c)은 UTF-8이다.
 * 온전한 UTF-8이 아니면 두 가지로 읽어 보고, 알아본 바이트에서 못 읽은 자리를 뺀 값이 큰 쪽을 쓴다. 몇 바이트가 깨진 글은
 * 그 자리만 U+FFFD로 두고 나머지를 그린다. CP949에서 완성형 음절만 세는 까닭은, UTF-8을 CP949로 잘못 읽으면 한자와 드문
 * 음절이 나오기 때문이다. 완성형으로 쓴 온전한 글은 UTF-8로 알아본 바이트가 더 많을 수 없고, 같으면 CP949다. */
function decodeInput(bytes) {
  if ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF)) {
    return new TextDecoder(bytes[0] === 0xFF ? "utf-16le" : "utf-16be").decode(bytes);
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes, { stream: true });
    return new TextDecoder("utf-8").decode(bytes);
  } catch (error) {
    var utf8 = readUtf8(bytes);
    var cp949 = readCp949(bytes);
    var best = utf8.known - utf8.damaged > cp949.known - cp949.damaged ? utf8 : cp949;
    if (best.damaged && !best.wide) {
      throw new Error("cannot read the input as UTF-8, UTF-16 or CP949 (EUC-KR) text");
    }
    return best.text;
  }
}

/* 그린 칸의 열 수 — 아랫줄은 언제나 전각 글자뿐이다. */
function columnsOf(rows) {
  return rows[1].length * 2;
}

/* 터미널보다 긴 줄을 여러 줄로 나눈다. 터미널이 꺾으면 윗줄과 아랫줄이 갈라져 읽을 수 없다. 낱말이 들어가면 빈칸에서
 * 꺾고(그 빈칸은 버린다) 들어가지 않으면 글자 칸 사이에서 꺾는다. 낱말과 글자 사이는 전각 한 칸(2열)이다. */
function wrapLine(line, columns) {
  var parts = [];
  var part = "";
  var used = 0;
  var spaces = 0;

  function place(source, width, lead) {
    /* 줄 맨 앞의 빈칸은 첫 글자가 들어갈 만큼만 둔다. */
    if (!part && lead + width > columns) {
      spaces = Math.max(0, Math.floor((columns - width) / 2));
      lead = spaces * 2;
    }
    if (part && used + lead + width > columns) {
      parts.push(part);
      part = "";
      used = lead = spaces = 0;
    }
    part += " ".repeat(spaces) + source;
    used += lead + width;
    spaces = 0;
  }

  line.children.forEach(function (child) {
    if (child.type === "space") {
      spaces = child.count;
      return;
    }
    var glyphs = child.children.map(function (glyph) {
      return { source: glyph.source, width: columnsOf(FontKku.renderText(glyph.source)) };
    });
    var word = glyphs.reduce(function (sum, glyph) { return sum + 2 + glyph.width; }, -2);
    var lead = spaces ? spaces * 2 : part ? 2 : 0;
    if (word <= columns) {
      place(glyphs.map(function (glyph) { return glyph.source; }).join(""), word, lead);
      return;
    }
    glyphs.forEach(function (glyph, index) {
      place(glyph.source, glyph.width, index ? 2 : lead);
    });
  });
  return parts.concat(part);
}

/* 출력 줄들. columns(터미널 폭)를 모르면(파이프·파일) renderText() 그대로다. */
function renderRows(text, columns) {
  var rows = FontKku.renderText(text);
  if (!(columns > 0)) {
    return rows;
  }
  var wrapped = [];
  FontKku.createTextModel(text).lines.forEach(function (line, index) {
    var pair = rows.slice(index * 2, index * 2 + 2);
    if (columnsOf(pair) <= columns) {
      wrapped.push(pair[0], pair[1]);
      return;
    }
    wrapLine(line, columns).forEach(function (part) {
      FontKku.renderText(part).forEach(function (row) { wrapped.push(row); });
    });
  });
  return wrapped;
}

function normalizeInput(text, fromStdin) {
  var normalized = String(text == null ? "" : text).replace(/\r\n/g, "\n");
  if (fromStdin) {
    normalized = normalized.replace(/\n$/, "");
  }
  return normalized;
}

async function main() {
  var args = process.argv.slice(2);
  var textArgs = [];
  var explicitStdin = args.length === 1 && args[0] === "-";
  var afterSeparator = false;

  for (var index = 0; index < args.length; index += 1) {
    var arg = args[index];
    if (afterSeparator) {
      textArgs.push(arg);
      continue;
    }
    if (arg === "--") {
      afterSeparator = true;
      continue;
    }
    if (arg === "-h" || arg === "--help") {
      printUsage(process.stdout);
      return;
    }
    if (arg === "-v" || arg === "--version") {
      process.stdout.write("font-kku-text " + FontKku.version + "\n");
      return;
    }
    if (arg === "-" && explicitStdin) {
      continue;
    }
    if (arg.charAt(0) === "-") {
      process.stderr.write("font-kku-text: unknown option: " + arg + "\n");
      printUsage(process.stderr);
      process.exitCode = 2;
      return;
    }
    textArgs.push(arg);
  }

  /* `--` only terminates option parsing; it is not text by itself. Decide
   * whether to consume a pipe from the parsed text arguments so
   * `printf "안" | font-kku-text --` follows the same stdin path as the
   * no-argument form. */
  var pipedStdin = textArgs.length === 0 && !process.stdin.isTTY;
  var fromStdin = explicitStdin || pipedStdin;
  var input = "";

  if (fromStdin) {
    if (process.stdin.isTTY) {
      printUsage(process.stderr);
      process.exitCode = 1;
      return;
    }
    input = decodeInput(await readStdin());
  } else if (textArgs.length > 0) {
    input = textArgs.join(" ");
  }

  input = normalizeInput(input, fromStdin);
  if (!input) {
    printUsage(process.stderr);
    process.exitCode = 1;
    return;
  }

  if (!FontKku || typeof FontKku.renderText !== "function") {
    throw new Error("FontKku.renderText() is not available");
  }

  process.stdout.write(renderRows(input, process.stdout.isTTY ? process.stdout.columns : 0).join("\n") + "\n");
}

/* Unix pipes: when the reader closes early (`font-kku-text - < big.txt | head -2`)
 * the pending write fails with EPIPE. Exit quietly like other CLIs instead of
 * crashing on an unhandled 'error' event with a stack trace. A stdout that is a
 * socket (a parent process that spawned this command with piped stdio — Node on
 * macOS does) reports the same thing as ENOTCONN or ECONNRESET under load. */
var READER_GONE = { EPIPE: true, ENOTCONN: true, ECONNRESET: true };
process.stdout.on("error", function (error) {
  if (error && READER_GONE[error.code] === true) {
    process.exit(0);
  }
  throw error;
});

main().catch(function (error) {
  process.stderr.write("font-kku-text: " + error.message + "\n");
  process.exitCode = 1;
});
