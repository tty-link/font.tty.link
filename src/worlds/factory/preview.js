/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("factory", "", function ({ line, dot, cells }) {
  let a = "";
  a+=line("M20 64H660M20 289H660",3,"#392819")+line("M20 72H660M20 297H660",1,"#392819");
  for(let j=0;j<8;j++)a+='<rect rx="7" x="'+(55+j*73)+'" y="6" width="52" height="45" fill="#bd371d"/><text text-anchor="middle" x="'+(81+j*73)+'" y="38" fill="#ffecd5" font-size="29">'+cells[j]+'</text>';
  for(let j=0;j<19;j++)a+=dot(39+j*33,319,12,"#8b421d")+dot(39+j*33,319,4,"#f9d683");
  return a;
});
