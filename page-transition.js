(function () {
  document.documentElement.classList.add("detail-ready");

  // This page's stable identity = its own filename slug (NOT a homepage index),
  // so returns keep matching the right panel however the homepage is reordered.
  var slug = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  // Report our own colour scheme so the homepage can pre-paint the matching
  // backdrop on arrival without needing to know panel order.
  var isDark = !document.body.classList.contains("theme-light");

  document.querySelectorAll("a.page-return").forEach(function (link) {
    link.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      try {
        sessionStorage.setItem("portfolioReturnWork", slug);
        sessionStorage.setItem("portfolioReturnDark", isDark ? "1" : "0");
      } catch (err) {}
      document.body.classList.add("is-leaving");
      setTimeout(function () {
        var ref = document.referrer || "";
        var cameFromHome = ref.indexOf(location.origin + "/") === 0 && ref.indexOf("/work/") === -1;
        if (cameFromHome && history.length > 1) {
          history.back();
        } else {
          window.location.href = link.href;
        }
      }, 580);
    });
  });
})();
