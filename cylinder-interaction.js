/* Vanilla port of the Framer CylinderCursor component. */
(function () {
  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var loadingPromise = null;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (loadingPromise) return loadingPromise;
    loadingPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = THREE_URL;
      script.onload = function () { resolve(window.THREE); };
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return loadingPromise;
  }

  window.initCylinderInteraction = function (mount, opts) {
    opts = opts || {};
    if (!mount) return;

    mount.innerHTML = "";
    mount.classList.add("is-loading");
    var rotationSpeed = opts.rotationSpeed == null ? 0.04 : opts.rotationSpeed;

    var trailCanvas = document.createElement("canvas");
    trailCanvas.className = "interaction-canvas interaction-canvas--trail";
    mount.appendChild(trailCanvas);
    var trailCtx = trailCanvas.getContext("2d");

    var cursorCanvas = document.createElement("canvas");
    cursorCanvas.className = "interaction-canvas interaction-canvas--cursor";
    mount.appendChild(cursorCanvas);
    var cursorCtx = cursorCanvas.getContext("2d");

    var hint = document.createElement("div");
    hint.className = "interaction-demo__hint mono";
    hint.textContent = "move cursor";
    mount.appendChild(hint);

    var STAMP_SIZE = 300;
    var glCanvas = document.createElement("canvas");
    glCanvas.width = STAMP_SIZE;
    glCanvas.height = STAMP_SIZE;

    var cleanup = [];
    var renderer, scene, camera, cylinder;
    var animId = 0;
    var cursorScale = 0.72;
    var targetScale = 0.72;
    var screenX = -9999, screenY = -9999;
    var prevScreenX = -9999, prevScreenY = -9999;

    function sizeCanvases() {
      var w = mount.clientWidth;
      var h = mount.clientHeight;
      trailCanvas.width = w;
      trailCanvas.height = h;
      cursorCanvas.width = w;
      cursorCanvas.height = h;
    }

    function addListener(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      cleanup.push(function () { target.removeEventListener(type, fn, options); });
    }

    function setup(THREE) {
      mount.classList.remove("is-loading");
      sizeCanvases();

      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(STAMP_SIZE, STAMP_SIZE);
      renderer.setClearColor(0x000000, 0);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(0, 1.5, 5);
      camera.lookAt(0, 0, 0);

      var geo = new THREE.CylinderGeometry(0.5, 0.5, 1.4, 38, 30, false);
      var colorTop = new THREE.Color(0x5588cc);
      var colorMid = new THREE.Color(0xcc5544);
      var colorBot = new THREE.Color(0xeecc44);
      var colors = [];
      var pos = geo.attributes.position.array;
      for (var v = 0; v < pos.length / 3; v++) {
        var x = pos[v * 3];
        var y = pos[v * 3 + 1];
        var z = pos[v * 3 + 2];
        var angle = Math.atan2(x, Math.sqrt(z * z + x * x));
        var norm = Math.max(0, Math.min(1, ((y / 0.7 + 1) / 2) * 0.6 + (Math.sin(angle) * 0.5 + 0.5) * 0.4));
        var col = new THREE.Color();
        if (norm > 0.5) col.lerpColors(colorMid, colorTop, (norm - 0.5) * 2);
        else col.lerpColors(colorBot, colorMid, norm * 2);
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

      var mat = new THREE.MeshPhongMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        shininess: 60,
        specular: new THREE.Color(0x443322),
      });
      cylinder = new THREE.Mesh(geo, mat);
      scene.add(cylinder);
      scene.add(new THREE.AmbientLight(0xffffff, 0.35));
      var dir = new THREE.DirectionalLight(0xffffff, 1.0);
      dir.position.set(-2, 4, 3);
      scene.add(dir);
      var rim = new THREE.DirectionalLight(0xc8a060, 0.4);
      rim.position.set(3, -1, -2);
      scene.add(rim);

      addListener(mount, "mousemove", function (e) {
        var rect = mount.getBoundingClientRect();
        screenX = e.clientX - rect.left;
        screenY = e.clientY - rect.top;
        hint.classList.add("is-hidden");
      });

      addListener(mount, "wheel", function (e) {
        e.preventDefault();
        targetScale -= e.deltaY * 0.0014;
        targetScale = Math.max(0.25, Math.min(2.3, targetScale));
      }, { passive: false });

      addListener(mount, "click", function () {
        trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
        prevScreenX = -9999;
        prevScreenY = -9999;
      });

      addListener(window, "resize", sizeCanvases);

      function drawStamp(ctx, x, y, stampSize) {
        var half = stampSize / 2;
        ctx.drawImage(glCanvas, x - half, y - half, stampSize, stampSize);
      }

      function animate() {
        animId = requestAnimationFrame(animate);
        cursorScale += (targetScale - cursorScale) * 0.1;
        cylinder.rotation.y += rotationSpeed;
        cylinder.rotation.x = 0;
        cylinder.rotation.z = 0;

        renderer.clear();
        renderer.render(scene, camera);

        var stampSize = STAMP_SIZE * cursorScale;
        if (screenX > 0 && screenY > 0) {
          if (prevScreenX > 0) {
            var dx = screenX - prevScreenX;
            var dy = screenY - prevScreenY;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var steps = Math.max(1, Math.floor(dist / (stampSize * 0.34)));
            trailCtx.globalAlpha = 0.72;
            for (var i = 0; i <= steps; i++) {
              var t = i / steps;
              drawStamp(trailCtx, prevScreenX + dx * t, prevScreenY + dy * t, stampSize);
            }
            trailCtx.globalAlpha = 1;
          }
          prevScreenX = screenX;
          prevScreenY = screenY;
        }

        cursorCtx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
        if (screenX > 0 && screenY > 0) drawStamp(cursorCtx, screenX, screenY, stampSize);
      }
      animate();
    }

    loadThree()
      .then(setup)
      .catch(function () {
        mount.classList.remove("is-loading");
        hint.textContent = "interaction unavailable";
      });

    return {
      destroy: function () {
        cleanup.forEach(function (fn) { fn(); });
        cancelAnimationFrame(animId);
        if (renderer) renderer.dispose();
        mount.innerHTML = "";
      },
    };
  };
})();
