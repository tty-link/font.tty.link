/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("museum", "claude-brush-1", function ({ line, dot, cells }) {
  let a = "";
  a+=dot(520,86,51,"#cf4628");for(let j=0;j<12;j++)a+=line("M0 "+(255+j*8)+"Q125 "+(210+j*7)+" 242 "+(294+j*4)+"T470 "+(262+j*8)+"T680 "+(238+j*9),1.8,"#435a4366")
  return a;
}, {
  paper:"#ede3cf", ink:"#362317", size:22, room:63, turn:"-6deg",
  paint() {
    return '<g transform="rotate(-6 340 175)"><rect x="93" y="48" width="494" height="267" rx="4" fill="#d2b88e70"/>' +
      '<rect x="90" y="39" width="494" height="267" rx="4" fill="#fffcf3"/>' +
      '<path d="M507 225h50v50h-50z M517 235h30v30h-30z" stroke="#bc4025" fill="none" stroke-width="6"/></g>';
  }
});
