/* 두 줄에서 보이는 점과 블록 모양. 점은 알파벳 획을 그리는 데만 쓴다. */
(function (global) {
  "use strict";
  // 5×7(아래로 내려오는 소문자는 5×8), 한 줄이 16진수 두 자리다.
  const rows = {
    A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110e',
    H:'1111111f111111',I:'0e04040404040e',J:'0702020212120c',K:'11121418141211',L:'1010101010101f',M:'111b1511111111',N:'11191515131111',O:'0e11111111110e',
    P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',V:'111111110a0a04',
    W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
    a:'00000e010f110f',b:'10101e1111111e',c:'00000f1010100f',d:'01010f1111110f',e:'00000e111f100e',f:'0608091c080808',g:'00000f11110f010e',
    h:'10101e11111111',i:'04000c0404040e',j:'020006020202120c',k:'10101214181412',l:'0c04040404040e',m:'00001a15151515',n:'00001e11111111',
    o:'00000e1111110e',p:'00001e11111e1010',q:'00000f11110f0101',r:'00001619101010',s:'00000f100e011e',t:'08081e08080906',u:'0000111111110f',
    v:'00001111110a04',w:'0000111115150a',x:'0000110a040a11',y:'00001111110f010e',z:'00001f0204081f',
    0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',3:'1e01010e01011e',4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',
    7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e','!':'04040404040004','?':'0e110102040004','-':'0000000e000000','+':'0004041f040400'
  };
  const blocks = {
    "0": "█▀█|█▄█", "1": "▄█ |▄█▄", "2": "▀▀█|█▄▄", "3": "▀▀█|▄▄█", "4": "█ █|▀▀█",
    "5": "█▀▀|▄▄█", "6": "█▀▀|█▀█", "7": "▀▀█| ▄▀", "8": "▄▀▄|█▀█", "9": "█▀█|▄▄█",
    "A": "█▀█|█▀█", "B": "█▀▄|█▀▄", "C": "█▀▀|█▄▄", "D": "█▀▄|█▄▀", "E": "█▀▀|█▀▄",
    "F": "█▀▀|█▀ ", "G": "█▀▀ |█▄▀█", "H": "█ █|█▀█", "I": "▀█▀|▄█▄", "J": "  █|█▄█",
    "K": "█ ▄▀|█▀▄ ", "L": "█  |█▄▄", "M": "█▄ ▄█|█ ▀ █", "N": "█▄ █|█ ▀█", "O": "█▀█|█▄█",
    "P": "█▀█|█▀▀", "Q": "█▀█ |█▄▀▄", "R": "█▀█|█▀▄", "S": "█▀▀|▄▀█", "T": "▀█▀| █ ",
    "U": "█ █|█▄█", "V": "█ █|▀▄▀", "W": "█   █|█▄▀▄█", "X": "▀▄▀|▄▀▄", "Y": "▀▄▀| █ ",
    "Z": "▀▀█|█▀▄", "a": " ▄▄|█▀█", "b": "█▄▄|█▄█", "c": "▄▄|█▄", "d": "▄▄█|█▄█",
    "e": "▄▀▄|█▀▄", "f": "▄▀|█▀", "g": "▄▀█|▄▀█", "h": "█  |█▀█", "i": "▀|█",
    "j": " ▀|▄█", "k": "█ ▄|█▀▄", "l": "█ |█▄", "m": "▄▄▄▄▄|█ █ █", "n": "▄▄▄|█ █",
    "o": "▄▄▄|█▄█", "p": "▄▀▄|█▀ ", "q": "▄▀▄| ▀█", "r": "▄▄|█ ", "s": "▄▀▀|▄▀█",
    "t": " █ |▀█▄", "u": "▄ ▄|█▄█", "v": "▄ ▄|▀▄▀", "w": "▄ ▄ ▄|▀▄▀▄▀", "x": "▄ ▄|▄▀▄",
    "y": "▄ ▄|▀▄█", "z": "▄▄|▄▀", "!": "█|▄", "?": "▀▀█| ▀ ", ".": " |▄",
    ":": "▄|▄", "-": "   |▀▀▀", "+": " ▄ |▀█▀", "/": " ▄▀|▀  ",
  };

  const dots = new Map();
  const bits = [[0, 3], [1, 4], [2, 5], [6, 7]];
  for (const [ch, pattern] of Object.entries(rows)) {
    const marks = pattern.match(/../g).map(s => parseInt(s, 16));
    const pair = ["", ""];
    for (let line = 0; line < 2; line++) {
      for (let x = 0; x < 6; x += 2) {
        let value = 0;
        for (let i = 0; i < 4; i++) {
          for (let k = 0; k < 2; k++) {
            if ((marks[4 * line + i] || 0) & (16 >> (x + k))) value |= 1 << bits[i][k];
          }
        }
        pair[line] += String.fromCodePoint(0x2800 + value);
      }
    }
    dots.set(ch, pair);
  }

  const segmenter = typeof Intl.Segmenter === "function" && new Intl.Segmenter("ko", {granularity: "grapheme"});
  function glyphs(s) {
    if (/^[\x20-\x7e가-힣ㄱ-ㅣ\u2800-\u28ff\u3000]+$/.test(s)) return Array.from(s);
    if (segmenter) return Array.from(segmenter.segment(s), part => part.segment);
    // 묶음 문자를 나누는 API가 없는 환경에서도 결합 기호·이모지 묶음은 보존한다.
    return s.normalize("NFC").match(/\p{Regional_Indicator}{2}|.[\p{Mark}\p{Emoji_Modifier}]*(?:\u200D.[\p{Mark}\p{Emoji_Modifier}]*)*/gsu) || [];
  }

  function cells(ch) {
    if (/^[\p{Mark}\u200b\u200d]/u.test(ch)) return 0;
    return /[\u1100-\u115f\u2329\u232a\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{20000}-\u{3ffff}]|\p{Emoji_Presentation}|\ufe0f/u.test(ch) ? 2 : 1;
  }
  function width(s) {
    return glyphs(s).reduce((sum, ch) => sum + cells(ch), 0);
  }
  function pad(s, length) {
    return s + " ".repeat(Math.max(0, length - width(s)));
  }

  function banner(text, cols, style, cache = new Map()) {
    const str = text.normalize("NFC").trim().replace(/\s+/gu, " ");
    const lines = [];
    let pair = ["", ""];
    let used = 0;
    let previous = "";
    function flush() {
      if (used) lines.push(pair.join("\n"));
      pair = ["", ""];
      used = 0;
      previous = "";
    }
    for (const ch of glyphs(str)) {
      if (ch === " ") { previous = "space"; continue; }
      const ko = /^[가-힣ㄱ-ㅣ]$/.test(ch);
      const kind = ko ? "ko" : "en";
      let shape = cache.get(ch);
      if (!shape) {
        const cell = ko ? FontKku.renderText(ch) : (style === 1 && dots.get(ch)) || blocks[ch]?.split("|") || [ch, ""];
        const size = Math.max(...cell.map(width));
        shape = {size, rows:cell.map(row => pad(row, size))};
        if (cache.size < 512) cache.set(ch, shape);
      }
      const {size, rows} = shape;
      let gap = "";
      if (used) {
        if (previous === "space" && ko) gap = "    ";
        else if (previous !== kind) gap = "  ";
        else if (ko) gap = "\u3000";
        else if (style === 2) gap = " ";
      }
      if (used + width(gap) + size > cols) {
        flush();
        gap = "";
      }
      for (let i = 0; i < 2; i++) pair[i] += gap + rows[i];
      used += width(gap) + size;
      previous = kind;
    }
    flush();
    return lines;
  }
  global.TextLetters = Object.freeze({glyphs, cells, width, pad, banner});
})(window);
