/* ============================================================
   Ink traces — vanilla port of the Framer canvas component.
   Organic ink blobs that follow the cursor and spawn on their
   own, dissipating into the background colour over time.

     window.initInkTraces(canvasEl, {
       backgroundColor: "#f4f4f4", // fade/dissipation colour (match page bg)
       opacity: 0.75,              // ink strength
       trailOpacity: 0.02,         // fade speed (larger = clears faster)
       intervalMs: 800,            // auto-spawn interval
       transparentFade: true,       // fade ink to transparent when media sits below
     });

   If the canvas lives inside a ".panel", it only animates while
   that panel is the active one (keeps the deck cheap); a canvas
   with no .panel ancestor always runs.
   ============================================================ */
(function () {
  function parseColor(color) {
    if (!color) return [243, 245, 242];
    var rgb = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (rgb) return [parseInt(rgb[1]), parseInt(rgb[2]), parseInt(rgb[3])];
    var hex = color.replace("#", "");
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ];
    }
    return [243, 245, 242];
  }

  window.initInkTraces = function (canvas, opts) {
    opts = opts || {};
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var opacity = opts.opacity != null ? opts.opacity : 0.75;
    var trailOpacity = opts.trailOpacity != null ? opts.trailOpacity : 0.02;
    var intervalMs = opts.intervalMs != null ? opts.intervalMs : 800;
    var transparentFade = opts.transparentFade === true;
    var bg = parseColor(opts.backgroundColor || "#F3F5F2");
    var bgR = bg[0], bgG = bg[1], bgB = bg[2];

    var MAX_POINTS = 180;
    var MAX_AGE = 180;
    var CONNECT_DIST = 55;

    var mousePos = { x: -999, y: -999 };
    var lastMousePos = { x: -999, y: -999 };
    var hold = { active: false, x: 0, y: 0, radius: 0, MAX_RADIUS: 50 };
    var state = { points: [], cluster: { x: 200, y: 300 } };

    // Only animate while visible: a panel-bound canvas waits for is-active.
    var panel = canvas.closest ? canvas.closest(".panel") : null;
    function isEnabled() {
      return panel ? panel.classList.contains("is-active") : true;
    }

    // Power saving: sleep when the cursor's been still for a while (after the
    // ink has fully dissipated) and when the tab is hidden; wake on activity.
    var idleAfterMs = opts.idleAfterMs != null ? opts.idleAfterMs : 5000;
    function now() {
      return window.performance && performance.now ? performance.now() : Date.now();
    }
    var lastActivity = now();
    var running = false, animId = 0;
    function awake() { return now() - lastActivity < idleAfterMs; }
    function start() {
      if (running) return;
      running = true;
      lastActivity = now();
      animId = requestAnimationFrame(render);
    }
    function stop() {
      running = false;
      if (animId) cancelAnimationFrame(animId);
    }
    function markActive() {
      lastActivity = now();
      if (!running && !document.hidden) start();
    }

    function resize() {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      state.cluster = { x: canvas.width * 0.5, y: canvas.height * 0.5 };
    }
    resize();
    window.addEventListener("resize", resize);

    function onMove(e) {
      var rect = canvas.getBoundingClientRect();
      mousePos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (hold.active) {
        hold.x = e.clientX - rect.left;
        hold.y = e.clientY - rect.top;
      }
      markActive();
    }
    function onDown(e) {
      var rect = canvas.getBoundingClientRect();
      hold.active = true;
      hold.x = e.clientX - rect.left;
      hold.y = e.clientY - rect.top;
      hold.radius = 0;
      markActive();
    }
    function onUp() {
      hold.active = false;
      hold.radius = 0;
    }
    function onScroll() { markActive(); }
    function onVisibility() { if (document.hidden) stop(); else markActive(); }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    function drawBlob(cx, cy, radius, alpha, jitter) {
      if (jitter == null) jitter = 0.55;
      var steps = Math.floor(Math.random() * 6) + 10;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#111";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = Math.random() * 3 + 1;
      ctx.beginPath();
      for (var i = 0; i <= steps; i++) {
        var angle = (i / steps) * Math.PI * 2;
        var r = radius * (1 + (Math.random() - 0.5) * jitter * 2);
        var nx = cx + Math.cos(angle) * r;
        var ny = cy + Math.sin(angle) * r * (0.4 + Math.random() * 0.8);
        if (i === 0) ctx.moveTo(nx, ny);
        else ctx.lineTo(nx, ny);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawJaggedStroke(x1, y1, x2, y2, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#111";
      ctx.lineWidth = Math.random() * 0.7 + 0.15;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = Math.random() * 6 + 7;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      var steps = Math.floor(Math.random() * 2) + 2;
      for (var i = 1; i < steps; i++) {
        var t = i / steps;
        var kx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 12;
        var ky = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 12;
        ctx.lineTo(kx, ky);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function drawOrganicPoly(pts, alpha) {
      if (pts.length < 3) return;
      var cx = pts.reduce(function (s, p) { return s + p.x; }, 0) / pts.length;
      var cy = pts.reduce(function (s, p) { return s + p.y; }, 0) / pts.length;
      var sorted = pts.slice().sort(function (a, b) {
        return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
      });
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#111";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 5;
      ctx.beginPath();
      sorted.forEach(function (p, i) {
        var next = sorted[(i + 1) % sorted.length];
        if (i === 0) ctx.moveTo(p.x, p.y);
        var mx = (p.x + next.x) / 2 + (Math.random() - 0.5) * 16;
        var my = (p.y + next.y) / 2 + (Math.random() - 0.5) * 16;
        ctx.lineTo(mx, my);
        ctx.lineTo(next.x, next.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function addPoints(newPts) {
      var p = state.points;
      for (var i = 0; i < newPts.length; i++) p.push(newPts[i]);
      if (p.length > MAX_POINTS) state.points = p.slice(p.length - MAX_POINTS);
    }

    var frameCount = 0;

    function render() {
      if (!running) return;
      if (document.hidden) { stop(); return; }
      animId = requestAnimationFrame(render);
      if (!isEnabled()) { if (!awake()) stop(); return; }
      frameCount++;

      if (transparentFade) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(0,0,0," + trailOpacity + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(" + bgR + "," + bgG + "," + bgB + "," + trailOpacity + ")";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (hold.active && hold.radius < hold.MAX_RADIUS) {
        var remaining = hold.MAX_RADIUS - hold.radius;
        hold.radius += remaining * 0.008 + 0.2;
        state.points.forEach(function (p) {
          var dx = p.x - hold.x;
          var dy = p.y - hold.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < hold.radius && dist > 0) {
            var force = 0.002 * (1 - dist / hold.radius);
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        });
        if (Math.random() < 0.55) {
          var a = Math.random() * Math.PI * 2;
          var rr = Math.random() * hold.radius * 0.5;
          var sp = Math.random() * 0.3 + 0.05;
          addPoints([{
            x: hold.x + Math.cos(a) * rr + (Math.random() - 0.5) * 4,
            y: hold.y + Math.sin(a) * rr + (Math.random() - 0.5) * 4,
            age: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          }]);
        }
      }

      state.points = state.points
        .map(function (p) {
          return {
            x: p.x + p.vx, y: p.y + p.vy,
            age: p.age + 1,
            vx: p.vx * 0.58, vy: p.vy * 0.58,
          };
        })
        .filter(function (p) { return p.age < MAX_AGE; });

      var pts = state.points;
      var used = {};

      for (var i = 0; i < pts.length; i++) {
        if (used[i]) continue;
        var group = [i];
        for (var j = i + 1; j < pts.length; j++) {
          if (used[j]) continue;
          var dx = pts[i].x - pts[j].x;
          var dy = pts[i].y - pts[j].y;
          if (Math.sqrt(dx * dx + dy * dy) < CONNECT_DIST) {
            group.push(j);
            if (group.length >= 5) break;
          }
        }

        var ageFactor = 1 - pts[i].age / MAX_AGE;

        if (group.length >= 3) {
          var polyPts = group.map(function (idx) {
            return { x: pts[idx].x, y: pts[idx].y };
          });
          if (Math.random() < 0.8) {
            drawOrganicPoly(polyPts, opacity * ageFactor * 0.55);
          } else {
            drawOrganicPoly(polyPts, opacity * ageFactor * 0.15);
            for (var aIdx = 0; aIdx < group.length - 1; aIdx++) {
              var pi = pts[group[aIdx]];
              var pj = pts[group[aIdx + 1]];
              var d = Math.sqrt((pi.x - pj.x) * (pi.x - pj.x) + (pi.y - pj.y) * (pi.y - pj.y));
              if (d < CONNECT_DIST) {
                drawJaggedStroke(pi.x, pi.y, pj.x, pj.y, opacity * ageFactor * 0.55);
              }
            }
          }
          group.forEach(function (idx) { used[idx] = true; });
        } else if (group.length === 2) {
          var p0 = pts[group[0]], p1 = pts[group[1]];
          drawJaggedStroke(p0.x, p0.y, p1.x, p1.y, opacity * ageFactor * 0.5);
          drawBlob(p0.x, p0.y, 2.5, opacity * ageFactor * 0.28, 0.7);
          group.forEach(function (idx) { used[idx] = true; });
        } else {
          drawBlob(
            pts[i].x, pts[i].y,
            Math.random() * 2.5 + 1,
            opacity * ageFactor * 0.35, 0.85
          );
        }
      }

      if (frameCount % 3 === 0) {
        var mx = mousePos.x, my = mousePos.y;
        if (mx > 0 && my > 0) {
          for (var k = 0; k < pts.length; k++) {
            var p = pts[k];
            var ddx = p.x - mx, ddy = p.y - my;
            if (Math.sqrt(ddx * ddx + ddy * ddy) < 55) {
              var af = 1 - p.age / MAX_AGE;
              drawJaggedStroke(mx, my, p.x, p.y, opacity * 0.28 * af);
            }
          }
        }
      }

      // Idle: ink has fully dissipated and the cursor's been still — halt the
      // loop entirely (no rAF cost). It wakes on the next mouse move / scroll.
      if (!awake() && state.points.length === 0 && !hold.active) {
        if (transparentFade) ctx.clearRect(0, 0, canvas.width, canvas.height);
        else {
          ctx.fillStyle = "rgb(" + bgR + "," + bgG + "," + bgB + ")";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        stop();
      }
    }
    start();

    function spawnCluster() {
      var count = Math.floor(Math.random() * 4) + 3;
      var tx = Math.random() * canvas.width;
      var ty = Math.random() * canvas.height;
      state.cluster.x += (tx - state.cluster.x) * 0.38;
      state.cluster.y += (ty - state.cluster.y) * 0.38;
      var clusterScale = Math.random() * 5 + 0.3;
      var newPts = [];
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = (Math.random() * 1.2 + 0.3) * clusterScale;
        newPts.push({
          x: state.cluster.x + (Math.random() - 0.5) * 6,
          y: state.cluster.y + (Math.random() - 0.5) * 6,
          age: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        });
      }
      addPoints(newPts);
    }
    var autoTimer = setInterval(function () {
      if (isEnabled() && awake()) spawnCluster();
    }, intervalMs);

    var mouseTimer = setInterval(function () {
      if (!isEnabled() || !awake()) return;
      var mx = mousePos.x, my = mousePos.y;
      var moved = Math.sqrt(
        (mx - lastMousePos.x) * (mx - lastMousePos.x) +
        (my - lastMousePos.y) * (my - lastMousePos.y)
      );
      lastMousePos = { x: mx, y: my };
      if (moved < 5 || mx < -100) return;
      var count = Math.floor(Math.random() * 3) + 2;
      var newPts = [];
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = Math.random() * 0.8 + 0.2;
        newPts.push({
          x: mx + (Math.random() - 0.5) * 6,
          y: my + (Math.random() - 0.5) * 6,
          age: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        });
      }
      addPoints(newPts);
    }, 300);

    return {
      destroy: function () {
        stop();
        clearInterval(autoTimer);
        clearInterval(mouseTimer);
        window.removeEventListener("resize", resize);
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mousedown", onDown);
        window.removeEventListener("mouseup", onUp);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("touchstart", onScroll);
        document.removeEventListener("visibilitychange", onVisibility);
      },
    };
  };
})();
