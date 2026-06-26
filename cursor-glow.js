/* Soft spell-like cursor trail: red -> blue -> yellow, blended by low opacity. */
(function () {
  var palette = [
    [255, 56, 48],
    [42, 100, 255],
    [255, 205, 48],
  ];

  function mix(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];
  }

  function colorAt(time) {
    var phase = (time / 2.35) % palette.length;
    var i = Math.floor(phase);
    var t = phase - i;
    t = t * t * (3 - 2 * t);
    return mix(palette[i], palette[(i + 1) % palette.length], t);
  }

  function rgba(c, a) {
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }

  window.initCursorGlow = function (host) {
    if (!host || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var panel = host.closest ? host.closest(".panel") : null;
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var points = [];
    var running = false;
    var animId = 0;
    var lastMove = 0;

    canvas.className = "rgb-trail-canvas";
    host.appendChild(canvas);

    function enabled() {
      return panel ? panel.classList.contains("is-active") : true;
    }

    function resize() {
      var rect = host.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
    }

    function addPoint(e) {
      if (!enabled()) return;
      var rect = host.getBoundingClientRect();
      var now = performance.now() / 1000;
      points.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        t: now,
        color: colorAt(now),
      });
      if (points.length > 34) points.shift();
      lastMove = now;
      if (!running) {
        running = true;
        animId = requestAnimationFrame(draw);
      }
    }

    function draw() {
      var rect = host.getBoundingClientRect();
      var now = performance.now() / 1000;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, rect.width, rect.height);

      points = points.filter(function (p) { return now - p.t < 2.0; });

      if (points.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (var layer = 0; layer < 4; layer++) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.shadowBlur = layer === 0 ? 80 : layer === 1 ? 48 : layer === 2 ? 26 : 12;
          ctx.lineWidth = layer === 0 ? 86 : layer === 1 ? 52 : layer === 2 ? 28 : 10;

          for (var i = 1; i < points.length; i++) {
            var p0 = points[i - 1];
            var p1 = points[i];
            var age = now - p1.t;
            var life = Math.max(0, 1 - age / 2.0);
            var c = p1.color;
            var alpha = life * (layer === 0 ? 0.018 : layer === 1 ? 0.032 : layer === 2 ? 0.052 : 0.09);
            ctx.strokeStyle = rgba(c, alpha);
            ctx.shadowColor = rgba(c, alpha * 1.8);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            var mx = (p0.x + p1.x) / 2;
            var my = (p0.y + p1.y) / 2;
            ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
            ctx.stroke();
          }
          ctx.restore();
        }

      }

      if (points.length || now - lastMove < 0.2) animId = requestAnimationFrame(draw);
      else running = false;
    }

    function onScroll() {
      if (!enabled()) points = [];
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", addPoint, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return {
      destroy: function () {
        running = false;
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener("resize", resize);
        window.removeEventListener("mousemove", addPoint);
        window.removeEventListener("scroll", onScroll);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      },
    };
  };
})();
