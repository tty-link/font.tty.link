/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("anatomy", "", function ({ line, dot, cells }) {
  let a = "";
  a+=line("M0 90H680M0 257H680M52 28V317M628 28V317M340 28V317",1.5,"#4980ae");for(let x of [52,628])for(let y of [90,257])a+=dot(x,y,6,"#1c61ad")
  return a;
}, {
  paper:"#1853bf", ink:"#ffffff", size:24,
  paint({line}) {
    const grid = Array.from({length:23}, (_,i) => "M"+i*32+" 0V350M0 "+i*32+"H680").join("");
    return line(grid, 1, "#ffffff24") + line("M0 66H680M0 284H680M116 0V350M564 0V350M340 20V330",2,"#e9f5fbaa");
  }
});
