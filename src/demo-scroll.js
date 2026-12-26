/* WebKit에서도 표·코드에 초점을 두고 좌우 끝을 읽을 수 있게 한다. */
for (const box of document.querySelectorAll("[data-demo-scroll]")) {
  box.addEventListener("keydown", event => {
    if (event.target !== box || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.defaultPrevented || box.scrollWidth <= box.clientWidth) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    box.scrollLeft += event.key === "ArrowLeft" ? -60 : 60;
  });
}
