/* Right-edge scroll-progress dot — shared by every project page.
   Moves the dot down the rail in proportion to how far the page is scrolled. */
(function () {
  var rail = document.querySelector(".scroll-rail");
  var dot = rail && rail.querySelector(".scroll-rail__dot");
  if (!dot) return;
  function update() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    var travel = rail.clientHeight - dot.offsetHeight; // keep the dot inside the track
    dot.style.top = p * travel + "px";
    rail.classList.toggle("is-scrolled", window.scrollY > 4); // grey → black once scrolled
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
