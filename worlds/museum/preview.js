/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("museum", "claude-brush-1", function ({ line, dot, cells }) {
  let a = "";
  a+=dot(520,86,51,"#cf4628");for(let j=0;j<12;j++)a+=line("M0 "+(255+j*8)+"Q125 "+(210+j*7)+" 242 "+(294+j*4)+"T470 "+(262+j*8)+"T680 "+(238+j*9),1.8,"#435a4366")
  return a;
});
