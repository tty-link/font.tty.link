/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("playground", "claude-balloon-2", function ({ line, dot, cells }) {
  let a = "";
  for(let [x,y,r,c] of [[80,78,55,"#fb8572"],[600,228,68,"#b4e057"],[301,298,40,"#efa7ec"],[427,34,22,"#72d9ee"]])a+=dot(x,y,r,c)+dot(x-10,y-9,r*.19,"#fff7");
  return a;
});
