/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("playground", "claude-balloon-2", function ({ line, dot, cells }) {
  let a = "";
  for(let [x,y,r,c] of [[80,78,55,"#fb8572"],[600,228,68,"#b4e057"],[301,298,40,"#efa7ec"],[427,34,22,"#72d9ee"]])a+=dot(x,y,r,c)+dot(x-10,y-9,r*.19,"#fff7");
  return a;
}, {
  paper:"#fbcfe1", ink:"#2b2354", size:19, room:68, turn:"-3deg",
  paint({dot}) {
    const flower = Array.from({length:10}, (_,i) => '<ellipse cy="24" rx="8" ry="27" transform="rotate('+i*36+')"/>').join("");
    return '<g transform="translate(72 83)" fill="#cc462f">'+flower+dot(0,0,15,"#ffbe31")+'</g>' +
      '<rect x="134" y="79" width="412" height="192" rx="92" transform="rotate(-3 340 175)" fill="#eeff96"/>' +
      dot(593,242,46,"#ca275e")+dot(588,79,22,"#5643d2");
  }
});
