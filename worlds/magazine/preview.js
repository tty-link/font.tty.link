/* 무대와 작은 창에서 함께 쓰는 벡터 배경. */
WorldPreview.define("magazine", "", function ({ line, dot, cells }) {
  let a = "";
  a+=dot(508,174,158,"#95261b")+line("M42 28H638M42 320H638",3,"#fff4cc")+line("M50 329L624 19",1,"#fff4cc")
  return a;
});
