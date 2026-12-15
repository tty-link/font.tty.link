/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("vending", "claude-pen-1", function ({ line, dot, cells }) {
  let a = "";
  for(let x=45;x<670;x+=18)for(let y of [45,65,290,310])a+=dot(x,y,4,"#a8e8d451")
  return a;
}, {
  paper:"#ceceff", ink:"#efff9c", size:17, room:49, turn:"-4deg",
  paint() {
    return '<rect x="104" y="70" width="355" height="224" fill="#fff" transform="rotate(-14 280 180)"/>' +
      '<rect x="226" y="74" width="359" height="214" fill="#fff" transform="rotate(16 406 182)"/>' +
      '<g transform="rotate(-4 340 175)"><rect x="151" y="48" width="378" height="254" fill="#34256f"/>' +
      '<path d="M160 99H519M160 250H519" stroke="#cec2f3" stroke-width="3" stroke-dasharray="9 8"/>' +
      '<text x="173" y="82" font-size="26" fill="#fffdb3" font-family="monospace">042</text></g>';
  }
});
