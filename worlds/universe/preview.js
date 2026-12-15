/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("universe", "claude-marker-1", function ({ line, dot, cells }) {
  let a = "";
  for(let j=1;j<82;j++)a+=dot(j*421%690, j*j*53%347, j%8===1?1.7:.8,"#fff9");
  a+='<g stroke="#a8bfff77" fill="none"><ellipse cx="340" cy="180" rx="305" ry="99" transform="rotate(-15 340 180)"/><ellipse cx="340" cy="180" rx="245" ry="123" transform="rotate(18 340 180)"/></g>'+dot(548,61,26,"#ffb254")+dot(540,52,23,"#ffdb89")+dot(137,74,9,"#aecfff")+dot(116,284,13,"#fc8467")+dot(403,309,4,"white");
  for(const [x,y] of [[236,42],[550,279],[60,202],[612,102],[359,292]])a+='<path fill="#fffad8" transform="translate('+x+' '+y+')" d="M0 -15Q1 -1 10 0Q1 1 0 15Q-1 1 -10 0Q-1 -1 0 -15"/>';
  return a;
}, {
  size:25, room:74
});
