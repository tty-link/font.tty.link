/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("magazine", "", function ({ dot }) {
  // 긴 제목이 줄바꿈되어도 배경 선이 획 사이를 가르지 않게 한다.
  return dot(508,174,158,"#95261b");
}, {
  paper:"#d8462c", ink:"#fff9e9", size:22, room:66, turn:"-7deg",
  paint({dot,line}) {
    const petals = Array.from({length:11}, (_,i) => '<ellipse cy="-66" rx="22" ry="67" transform="rotate('+i*360/11+')"/>').join("");
    return line("M34 34H644M34 315H644",3,"#fff6d5") +
      '<g transform="translate(565 302)" fill="#ffa785">'+petals+dot(0,0,32,"#ffcd49")+'</g>';
  }
});
