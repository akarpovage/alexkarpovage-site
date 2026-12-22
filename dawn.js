/* =====================================================================
   FIRST LIGHT: the hills behind Alex at the top of the page
   Six ridges, pale and far to dark and near, each with its own map lines.
   Alex stands between the last two. The sun comes up when the page opens
   and keeps climbing as you scroll. Move the cursor and the hills shift a
   little, and the map lines near it catch the light.

   The page needs:  <div class="dawn"> with a <div class="dawn-sun"> and an <img class="dawn-alex"> in it
                    (add the class "centered" when Alex stands in the middle, as on links.html)
   Also draws any   <div class="ridge"> (the dark hill that leads into a dark section)
   Colors and sizes for the photo and sky live in site.css.
   ===================================================================== */
(function () {
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches, canHover = matchMedia("(hover: hover)").matches;
  var sharp = Math.min(window.devicePixelRatio || 1, 2);

  /* Each ridge: crest = where its top sits (0 = top of Alex's head, 1 = bottom of the photo), tall = how hilly,
     top/low = its color at the crest and lower down in the mist, line = map-line color, near = how much it moves */
  var RIDGES = [
    { crest: .47, tall: .17, rough: 3.1, top: "#BECCBC", low: "#D9E1D2", line: "rgba(74,98,80,.20)", gap: .021, near: .10, seed: 2.0 },
    { crest: .59, tall: .14, rough: 2.5, top: "#A2B5A2", low: "#C6D2C3", line: "rgba(52,76,60,.24)", gap: .025, near: .20, seed: 7.4 },
    { crest: .70, tall: .12, rough: 2.0, top: "#7F977F", low: "#A9BBA8", line: "rgba(238,243,232,.26)", gap: .030, near: .34, seed: 11.1 },
    { crest: .78, tall: .10, rough: 1.6, top: "#5B735F", low: "#7E957F", line: "rgba(232,239,226,.24)", gap: .036, near: .52, seed: 4.6 },
    { crest: .875, tall: .07, rough: 1.3, top: "#3A4B3F", low: "#33433A", line: "rgba(214,226,208,.20)", gap: .040, near: .76, seed: 15.8 },
    { crest: 1.03, tall: .06, rough: 1.1, top: "#1F2522", low: "#1F2522", line: "rgba(200,214,196,.13)", gap: .046, near: 1, seed: 9.3 }
  ];

  // The outline of a ridge: big slow rises with smaller ones on top. Returns 0 (low) to 1 (high)
  function outline(u, ridge) {
    var x = u * ridge.rough + ridge.seed;
    return .5 + .27 * Math.sin(x * 1.9 + .6) + .15 * Math.sin(x * 4.3 + ridge.seed) + .06 * Math.sin(x * 9.1 + 2) + .025 * Math.sin(x * 21 + ridge.seed * 3);
  }

  // Paints one ridge on its own canvas. lit = a second copy of the lines in warm light, shown only near the cursor
  function paintRidge(ridge, width, tall, unit, crestAt, quietLeft) {
    var canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), glow = document.createElement("canvas"), warm = glow.getContext("2d"), x;
    [canvas, glow].forEach(function (c) { c.width = Math.round(width * sharp); c.height = Math.round(tall * sharp); c.style.width = width + "px"; c.style.height = tall + "px"; });
    pen.scale(sharp, sharp); warm.scale(sharp, sharp);
    var shape = new Path2D(); shape.moveTo(0, tall); for (x = 0; x <= width + 4; x += 3) shape.lineTo(x, crestAt(x)); shape.lineTo(width + 4, tall); shape.closePath();
    var fill = pen.createLinearGradient(0, 0, 0, unit * .34); fill.addColorStop(0, ridge.top); fill.addColorStop(1, ridge.low); pen.fillStyle = fill; pen.fill(shape);
    pen.save(); pen.clip(shape); warm.save(); warm.clip(shape);
    // the map lines follow the crest up high and wander more further down
    var gap = ridge.gap * unit, levels = []; for (x = 1; x < Math.min(44, tall / gap); x++) levels.push(x);
    var paths = Contours.lines(function (px, py) { var below = py - crestAt(px); return below / gap + Contours.bumps(px / unit * 3.4 + ridge.seed, py / unit * 5) * Math.min(1.9, Math.max(0, below) / gap * .5); }, width, tall, 6, levels);
    paths.forEach(function (path, i) { pen.lineWidth = i % 4 == 3 ? 1.7 : .9; pen.strokeStyle = ridge.line; pen.stroke(path); warm.lineWidth = i % 4 == 3 ? 2.2 : 1.3; warm.strokeStyle = "#F6E6B4"; warm.stroke(path); });
    pen.restore(); warm.restore();
    // keep the lines away from the words on wide screens
    if (quietLeft) {
      pen.save(); pen.clip(shape);
      var patch = document.createElement("canvas"); patch.width = canvas.width; patch.height = canvas.height; var p = patch.getContext("2d"); p.scale(sharp, sharp); p.fillStyle = fill; p.fillRect(0, 0, width, tall);
      p.globalCompositeOperation = "destination-in"; var fade = p.createLinearGradient(0, 0, width, 0); fade.addColorStop(.36, "#000"); fade.addColorStop(.6, "transparent"); p.fillStyle = fade; p.fillRect(0, 0, width, tall);
      pen.drawImage(patch, 0, 0, width, tall); pen.restore(); }
    // sunlight along the top edge
    pen.beginPath(); for (x = 0; x <= width + 4; x += 3) pen.lineTo(x, crestAt(x) + .8);
    var edge = pen.createLinearGradient(0, 0, width, 0); edge.addColorStop(.25, "rgba(250,240,205,0)"); edge.addColorStop(.52, "rgba(250,240,205," + (.75 - ridge.near * .45) + ")"); edge.addColorStop(.85, "rgba(250,240,205,.08)"); pen.strokeStyle = edge; pen.lineWidth = 1.6; pen.stroke();
    return { canvas: canvas, glow: glow };
  }

  // ---------- the hero scene ----------
  var scene = document.querySelector(".dawn");
  if (scene) {
    var alex = scene.querySelector(".dawn-alex"), sun = scene.querySelector(".dawn-sun"), layers = [], W = 0, cursor = { x: .5, y: .5, tx: .5, ty: .5 }, opened = calm ? 1 : 0, start = 0, moving = false;

    function build() {
      if (Math.abs(scene.clientWidth - W) < 2 && layers.length && Math.abs(scene.clientHeight - scene.builtFor) < 90) return;      // a phone's address bar sliding away isn't a resize
      W = scene.clientWidth; var H = scene.builtFor = scene.clientHeight, wide = W >= 900 && !scene.classList.contains("centered"), spare = Math.round(W * .03) + 10, width = W + spare * 2;
      var box = { top: alex.offsetTop, tall: alex.offsetHeight }, unit = box.tall * (wide ? 1.1 : 1);
      layers.forEach(function (l) { l.box.remove(); }); layers = [];
      RIDGES.forEach(function (ridge, n) {
        var u = width / Math.max(760, unit * 2.2), high = ridge.tall * unit, base = box.top + ridge.crest * box.tall;
        // on wide screens the land falls away to the left, which leaves open sky behind the words
        function crest(x) { var t = x / width, fall = wide ? (1 - t) * (1 - t) * unit * .17 * (1 - ridge.near * .72) : 0; return (1 - outline(t * u, ridge)) * high + fall; }
        var top = base - high * .5, tall = H - top + 4, painted = paintRidge(ridge, width, Math.max(60, tall), unit, crest, wide && n < 5);
        var holder = document.createElement("div"); holder.className = "dawn-ridge"; holder.style.cssText = "left:" + -spare + "px;top:" + Math.round(top) + "px;z-index:" + (n < 4 ? n + 2 : n + 4);
        holder.appendChild(painted.canvas); if (canHover && !calm) { painted.glow.className = "dawn-lit"; holder.appendChild(painted.glow); }
        scene.appendChild(holder); layers.push({ box: holder, glow: painted.glow, near: ridge.near, top: top, spare: spare });
      });
      scene.classList.add("ready"); draw();
    }

    function draw() {
      var y = Math.min(window.scrollY, scene.clientHeight), rise = 1 - Math.pow(1 - opened, 3), unit = alex.offsetHeight;
      layers.forEach(function (l) {
        // far hills lag behind the scroll, near ones keep up with the page
        var dx = (.5 - cursor.x) * 26 * l.near, dy = y * .34 * (1 - l.near) + (1 - rise) * 60 * l.near * (l.near < 1 ? 1 : 0);
        l.box.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0)";
        if (canHover) { l.glow.style.setProperty("--x", (cursor.x * W + l.spare - dx).toFixed(0) + "px"); l.glow.style.setProperty("--y", (cursor.y * scene.clientHeight - l.top - dy).toFixed(0) + "px"); }
      });
      sun.style.transform = "translate3d(" + ((.5 - cursor.x) * 6).toFixed(1) + "px," + ((1 - rise) * unit * .26 + y * .16).toFixed(1) + "px,0)";
      alex.style.transform = "translate3d(" + ((.5 - cursor.x) * 15).toFixed(1) + "px," + (y * .075).toFixed(1) + "px,0)";
    }

    function step(now) {
      if (!start) start = now; if (!calm) opened = Math.min(1, (now - start) / 2200);
      cursor.x += (cursor.tx - cursor.x) * .08; cursor.y += (cursor.ty - cursor.y) * .16; draw();
      moving = opened < 1 || Math.abs(cursor.tx - cursor.x) + Math.abs(cursor.ty - cursor.y) > .001; if (moving) requestAnimationFrame(step);      // rests when nothing changes
    }
    function wake() { if (!moving) { moving = true; requestAnimationFrame(step); } }

    var hero = scene.parentElement;
    if (canHover && !calm) {
      hero.addEventListener("pointermove", function (e) { var r = scene.getBoundingClientRect(); cursor.tx = (e.clientX - r.left) / r.width; cursor.ty = (e.clientY - r.top) / r.height; scene.classList.add("lit"); wake(); });
      hero.addEventListener("pointerleave", function () { cursor.tx = .5; scene.classList.remove("lit"); wake(); });
    }
    if (!calm) addEventListener("scroll", function () { if (window.scrollY < scene.clientHeight * 1.1) wake(); }, { passive: true });
    var again; addEventListener("resize", function () { clearTimeout(again); again = setTimeout(function () { build(); buildSmall(); buildRings(); }, 160); });
    if (alex.complete) build(); else alex.addEventListener("load", build); wake();
  }

  // ---------- the dark hill that leads into a dark section ----------
  function buildSmall() {
    document.querySelectorAll(".ridge").forEach(function (spot, n) {
      var width = spot.clientWidth, tall = spot.clientHeight; if (spot.dataset.width == width) return; spot.dataset.width = width; spot.textContent = "";
      var ridge = { top: "#1F2522", low: "#1F2522", line: "rgba(200,214,196,.13)", gap: .07, near: 1, seed: 3 + n * 5.7, rough: 1.5 };
      var canvas = paintRidge(ridge, width, tall, 230, function (x) { return 6 + (1 - outline(x / 900, ridge)) * tall * .62; }).canvas, pen = canvas.getContext("2d");
      var fade = pen.createLinearGradient(0, tall * .6, 0, tall); fade.addColorStop(0, "rgba(31,37,34,0)"); fade.addColorStop(1, "#1F2522"); pen.globalCompositeOperation = "source-atop"; pen.fillStyle = fade; pen.fillRect(0, 0, width, tall);      // the lines melt into the section below
      spot.appendChild(canvas);
    });
  }

  // ---------- map lines around the family photo, as if it sits on the highest hill ----------
  function buildRings() {
    var ground = document.querySelector(".family"), photo = ground && ground.querySelector("img"); if (!photo) return;
    var old = ground.querySelector(".rings"), width = ground.clientWidth, tall = ground.clientHeight; if (old && +old.dataset.width == width) return; if (old) old.remove();
    var canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), g = ground.getBoundingClientRect(), r = photo.getBoundingClientRect(); canvas.className = "rings"; canvas.dataset.width = width; canvas.setAttribute("aria-hidden", "true");
    canvas.width = width * sharp; canvas.height = tall * sharp; pen.scale(sharp, sharp);
    var cx = r.left - g.left + r.width / 2, cy = r.top - g.top + r.height / 2, levels = [], reach = width < 900 ? 9 : 15, gap = width < 900 ? 24 : 32; for (var i = 1; i <= reach; i++) levels.push(i);
    Contours.lines(function (x, y) { // how far this spot is from the edge of the photo, with some wander the further out it gets
      var dx = Math.max(0, Math.abs(x - cx) - r.width / 2 + 24), dy = Math.max(0, Math.abs(y - cy) - r.height / 2 + 24), away = (Math.hypot(dx, dy) - 24) / gap; return away + Contours.bumps(x / 210, y / 210) * Math.min(2.2, Math.max(0, away) * .45);
    }, width, tall, 7, levels).forEach(function (path, i) { pen.globalAlpha = Math.pow(1 - i / reach, 1.2) * .75; pen.strokeStyle = "#7F977F"; pen.lineWidth = i % 4 == 3 ? 1.8 : 1; pen.stroke(path); });
    ground.insertBefore(canvas, ground.firstChild);
  }
  buildSmall(); buildRings();

  // ---------- "Hi" becomes good morning, afternoon or evening by the visitor's own clock ----------
  var hello = document.querySelector("[data-hello]"), hour = new Date().getHours();
  if (hello) hello.textContent = hour < 4 || hour > 17 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon";
})();
