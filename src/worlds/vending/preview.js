/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("vending", "claude-pen-1", function ({ line, dot, cells }) {
  let a = "";
  for(let x=45;x<670;x+=18)for(let y of [45,65,290,310])a+=dot(x,y,4,"#a8e8d451")
  return a;
});
