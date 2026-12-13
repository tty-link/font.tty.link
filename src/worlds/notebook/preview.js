/* 작은 표지에서도 공책의 철선, 두 모양, 연필을 알아볼 수 있게 한다. */
WorldPreview.define("notebook", "claude-pen-1", function ({ line }) {
  return line("M0 35H680M0 105H680M0 175H680M0 245H680M0 315H680", 1.4, "#c4dddb")
    + line("M48 0V350", 1.5, "#f2b9a9");
}, {
  paper:"#d8eee3", ink:"#113c40", size:19, room:63,
  paint({ line, dot }) {
    const rings = Array.from({length:12}, (_, i) => {
      const x = 110 + i * 41;
      return dot(x, 50, 7, "#17383f") + line("M" + x + " 50v-28", 7, "#327565");
    }).join("");
    return '<rect x="74" y="43" width="542" height="282" rx="10" fill="#1d6759"/>' +
      '<rect x="66" y="33" width="542" height="282" rx="10" fill="#fffdf3"/>' + rings +
      line("M66 102H608M66 245H608M66 286H608", 2, "#94c8c7") +
      line("M141 275l46 -4M246 258c-23 -8 -30 30 -6 26c18 -2 21 -24 4 -28", 6, "#bb301e") +
      '<g transform="translate(481 270) rotate(-45)"><path d="M0 0L29 -12H162V12H29Z" fill="#ffbc36" stroke="#123c40" stroke-width="4"/>' +
      '<path d="M0 0L13 -6V6Z" fill="#123c40"/><path d="M141 -10h19v20h-19z" fill="#ff7866"/></g>';
  }
});
