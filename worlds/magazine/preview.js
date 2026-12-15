/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("magazine", "", function ({ line, dot, cells }) {
  let a = "";
  a+=dot(508,174,158,"#95261b")+line("M42 28H638M42 320H638",3,"#fff4cc")+line("M50 329L624 19",1,"#fff4cc")
  return a;
}, {
  paper:"#d8462c", ink:"#fff9e9", size:22, room:66, turn:"-7deg",
  paint({dot,line}) {
    const petals = Array.from({length:11}, (_,i) => '<ellipse cy="-66" rx="22" ry="67" transform="rotate('+i*360/11+')"/>').join("");
    return line("M34 34H644M34 315H644",3,"#fff6d5") +
      '<g transform="translate(565 302)" fill="#ffa785">'+petals+dot(0,0,32,"#ffcd49")+'</g>';
  }
});
