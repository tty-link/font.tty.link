/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("factory", "", function ({ line, dot, cells }) {
  let a = "";
  a+=line("M20 64H660M20 289H660",3,"#392819")+line("M20 72H660M20 297H660",1,"#392819");
  for(let j=0;j<8;j++)a+='<rect rx="7" x="'+(55+j*73)+'" y="6" width="52" height="45" fill="#bd371d"/><text text-anchor="middle" x="'+(81+j*73)+'" y="38" fill="#ffecd5" font-size="29">'+cells[j]+'</text>';
  for(let j=0;j<19;j++)a+=dot(39+j*33,319,12,"#8b421d")+dot(39+j*33,319,4,"#f9d683");
  return a;
}, {
  paper:"#ffcf3d", ink:"#1a1a11", size:19, room:66,
  paint({line, dot}) {
    return '<rect x="93" y="68" width="494" height="204" rx="20" fill="#fff9e2" stroke="#21190f" stroke-width="5"/>' +
      line("M0 298H680M0 337H680", 4, "#21190f") +
      Array.from({length:18}, (_,i) => dot(18+38*i,317,10,"#21190f")).join("");
  }
});
