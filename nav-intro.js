/* Nav "decode" intro: each topbar label flickers through binary (0/1), then
   random letters, then resolves left-to-right into its real text. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Mid-decode glyph pool: upper + lower case + punctuation (the labels are
  // text-transform:uppercase, so we drop that during decode to show real case).
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%&*<>?/+=-_:;";
  var BINARY = "01";
  function pick(set) { return set.charAt((Math.random() * set.length) | 0); }

  function scramble(el, finalText, opts) {
    var delay = opts.delay || 0;
    var binaryMs = opts.binaryMs != null ? opts.binaryMs : 240;
    var duration = opts.duration || 1000;
    var tick = opts.tick || 45;             // ms between glyph re-rolls (keeps it readable)
    var chars = finalText.split("");
    var startAt = performance.now() + delay;
    var last = -1;

    // Safety net: land on the final text even if rAF is paused mid-decode
    // (e.g. a backgrounded tab), so a label can't get stuck showing glyphs.
    setTimeout(function () { el.textContent = finalText; }, delay + duration + 80);

    function frame(now) {
      var t = now - startAt;
      if (t < 0) { el.textContent = ""; requestAnimationFrame(frame); return; }
      if (t >= duration) { el.textContent = finalText; return; }
      if (now - last < tick) { requestAnimationFrame(frame); return; }
      last = now;

      var out;
      if (t < binaryMs) {
        // binary phase
        out = chars.map(function (c) { return c === " " ? " " : pick(BINARY); }).join("");
      } else {
        // resolve left-to-right, unresolved chars show random letters
        var p = (t - binaryMs) / (duration - binaryMs);
        var resolved = Math.floor(p * chars.length);
        out = "";
        for (var i = 0; i < chars.length; i++) {
          out += chars[i] === " " ? " " : (i < resolved ? chars[i] : pick(GLYPHS));
        }
      }
      el.textContent = out;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function run() {
    var els = [];
    var brand = document.querySelector(".topbar .brand");
    if (brand) els.push(brand);
    [].forEach.call(document.querySelectorAll(".topbar .links a"), function (a) { els.push(a); });
    // Lock each label to its final width first, so a delayed (briefly empty)
    // label can't collapse and pull the others out of place — the binary then
    // flickers in each label's real position instead of bunching up.
    els.forEach(function (el) {
      el.style.minWidth = el.getBoundingClientRect().width + "px";
      el.style.textAlign = "left";
      el.style.whiteSpace = "nowrap";
    });
    // Clear left-to-right cascade: each label clearly follows the previous.
    // Stagger (240ms) ≈ half the per-label duration (480ms), so you read the
    // sequence Work → About → Contact instead of them flashing at once. The
    // brand decodes slowly across the whole intro, finishing together with the
    // last label (Contact).
    var STAGGER = 340, LINK_DURATION = 700, BINARY_MS = 220, START = 80;
    var lastEnd = START + (els.length - 1) * STAGGER + LINK_DURATION;
    els.forEach(function (el, i) {
      var delay = START + i * STAGGER;
      var duration = el === brand ? lastEnd - delay : LINK_DURATION;
      scramble(el, el.textContent, { delay: delay, binaryMs: BINARY_MS, duration: duration });
    });
  }

  // Wait for the mono font so glyph widths don't jump, but don't block forever.
  if (document.fonts && document.fonts.ready) {
    Promise.race([
      document.fonts.ready,
      new Promise(function (r) { setTimeout(r, 800); }),
    ]).then(run);
  } else {
    setTimeout(run, 0);
  }
})();
