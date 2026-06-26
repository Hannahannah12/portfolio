(function () {
  class CursorCrosshair {
    constructor() {
      this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.desktopPointer = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
      this.enabled =
        !this.reduceMotion.matches &&
        this.desktopPointer.matches &&
        window.innerWidth > 760;

      if (!this.enabled) return;

      this.target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      this.current = { ...this.target };
      this.visible = false;
      this.activeEl = null;
      this.idleTimer = 0;
      this.raf = 0;

      this.root = document.createElement("div");
      this.root.className = "cursor-crosshair";
      this.root.setAttribute("aria-hidden", "true");
      this.root.innerHTML = [
        '<span class="cursor-crosshair__line cursor-crosshair__line--h"></span>',
        '<span class="cursor-crosshair__line cursor-crosshair__line--v"></span>',
        '<span class="cursor-crosshair__mark"></span>',
        '<span class="cursor-crosshair__coord cursor-crosshair__coord--x"></span>',
        '<span class="cursor-crosshair__coord cursor-crosshair__coord--y"></span>',
        '<span class="cursor-crosshair__label"></span>',
      ].join("");

      document.body.appendChild(this.root);
      document.body.classList.add("cursor-crosshair-enabled");

      this.mark = this.root.querySelector(".cursor-crosshair__mark");
      this.coordX = this.root.querySelector(".cursor-crosshair__coord--x");
      this.coordY = this.root.querySelector(".cursor-crosshair__coord--y");
      this.label = this.root.querySelector(".cursor-crosshair__label");

      this.onPointerMove = this.onPointerMove.bind(this);
      this.onPointerLeave = this.onPointerLeave.bind(this);
      this.tick = this.tick.bind(this);

      window.addEventListener("pointermove", this.onPointerMove, { passive: true });
      window.addEventListener("pointerleave", this.onPointerLeave);
      this.raf = requestAnimationFrame(this.tick);
    }

    onPointerMove(event) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      this.target.x = event.clientX;
      this.target.y = event.clientY;
      this.visible = true;
      this.root.classList.add("is-visible");
      this.root.classList.remove("is-idle");
      window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => {
        this.root.classList.add("is-idle");
      }, 1200);
      this.updateHover(event.target);
    }

    onPointerLeave() {
      this.visible = false;
      this.activeEl = null;
      window.clearTimeout(this.idleTimer);
      this.root.classList.remove("is-visible", "is-active", "is-idle");
      this.label.textContent = "";
    }

    updateHover(target) {
      const interactive = target && target.closest(
        'a[href], button, [role="button"], input, textarea, select, summary, .wg-item, .work-tile, .cap-title-link, [data-cursor="active"]'
      );
      if (interactive === this.activeEl) return;

      this.activeEl = interactive;
      this.root.classList.toggle("is-active", Boolean(interactive));
      this.label.textContent = interactive ? this.getLabel(interactive) : "";
    }

    getLabel(el) {
      const explicit = el.getAttribute("data-cursor-label");
      if (explicit) return explicit.toUpperCase();

      const mode = el.getAttribute("data-cursor");
      if (mode && mode !== "active") return mode.toUpperCase();

      if (el.classList.contains("wg-item") || el.classList.contains("work-tile")) return "OPEN";
      if (el.classList.contains("cap-title-link")) return "OPEN";
      return "ENTER";
    }

    tick() {
      const ease = this.visible ? 0.18 : 0.12;
      this.current.x += (this.target.x - this.current.x) * ease;
      this.current.y += (this.target.y - this.current.y) * ease;

      const x = this.current.x;
      const y = this.current.y;
      const size = this.activeEl ? 34 : 22;
      const textX = x + 10;
      const coordY = y + 22;
      const labelY = y - 36;
      const xi = Math.max(0, Math.round(x));
      const yi = Math.max(0, Math.round(y));

      this.root.style.setProperty("--cx", `${x.toFixed(2)}px`);
      this.root.style.setProperty("--cy", `${y.toFixed(2)}px`);
      this.root.style.setProperty("--cursor-size", `${size}px`);
      this.mark.style.transform = `translate3d(${(x - size / 2).toFixed(2)}px, ${(y - size / 2).toFixed(2)}px, 0)`;
      this.coordX.style.transform = `translate3d(${textX.toFixed(2)}px, ${coordY.toFixed(2)}px, 0)`;
      this.coordY.style.transform = `translate3d(${textX.toFixed(2)}px, ${(coordY + 14).toFixed(2)}px, 0)`;
      this.label.style.transform = `translate3d(${textX.toFixed(2)}px, ${labelY.toFixed(2)}px, 0)`;
      this.coordX.textContent = `X: ${String(xi).padStart(4, "0")}`;
      this.coordY.textContent = `Y: ${String(yi).padStart(4, "0")}`;

      this.raf = requestAnimationFrame(this.tick);
    }

    destroy() {
      window.clearTimeout(this.idleTimer);
      cancelAnimationFrame(this.raf);
      window.removeEventListener("pointermove", this.onPointerMove);
      window.removeEventListener("pointerleave", this.onPointerLeave);
      document.body.classList.remove("cursor-crosshair-enabled");
      this.root && this.root.remove();
    }
  }

  window.CursorCrosshair = CursorCrosshair;

  const boot = () => {
    if (document.body.classList.contains("detail-page")) return;
    window.__cursorCrosshair = new CursorCrosshair();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
