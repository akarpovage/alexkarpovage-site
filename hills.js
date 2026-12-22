/* =====================================================================
   HILLS AND SMALL DETAILS
   - every <div class="ridge"> becomes a dark hill that leads into a dark section
     (add data-color="sage" for the light one above Follow along)
   - map lines ring out around the family photo
   - "Hi" turns into good morning, afternoon or evening
   ===================================================================== */
(function () {
  var sharp = Math.min(window.devicePixelRatio || 1, 2);

  // The outline of a ridge: big slow rises with smaller ones on top. Returns 0 (low) to 1 (high)
  function outline(u, ridge) {
    var x = u * ridge.rough + ridge.seed;
    return .5 + .27 * Math.sin(x * 1.9 + .6) + .15 * Math.sin(x * 4.3 + ridge.seed) + .06 * Math.sin(x * 9.1 + 2) + .025 * Math.sin(x * 21 + ridge.seed * 3);
  }

  // Paints one hill on its own canvas. crestAt(x) = how high its edge is there
  function paintRidge(ridge, width, tall, unit, crestAt) {
    var canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), x;
    canvas.width = Math.round(width * sharp); canvas.height = Math.round(tall * sharp); canvas.style.width = width + "px"; canvas.style.height = tall + "px"; pen.scale(sharp, sharp);
    var shape = new Path2D(); shape.moveTo(0, tall); for (x = 0; x <= width + 4; x += 3) shape.lineTo(x, crestAt(x)); shape.lineTo(width + 4, tall); shape.closePath();
    var fill = pen.createLinearGradient(0, 0, 0, unit * .34); fill.addColorStop(0, ridge.top); fill.addColorStop(1, ridge.low); pen.fillStyle = fill; pen.fill(shape);
    pen.save(); pen.clip(shape);
    // the map lines follow the crest up high and wander more further down
    var gap = ridge.gap * unit, levels = []; for (x = 1; x < Math.min(44, tall / gap); x++) levels.push(x);
    var paths = Contours.lines(function (px, py) { var below = py - crestAt(px); return below / gap + Contours.bumps(px / unit * 3.4 + ridge.seed, py / unit * 5) * Math.min(1.9, Math.max(0, below) / gap * .5); }, width, tall, 6, levels);
    paths.forEach(function (path, i) { pen.lineWidth = i % 4 == 3 ? 1.7 : .9; pen.strokeStyle = ridge.line; pen.stroke(path); });
    pen.restore();
    // sunlight along the top edge
    pen.beginPath(); for (x = 0; x <= width + 4; x += 3) pen.lineTo(x, crestAt(x) + .8);
    var edge = pen.createLinearGradient(0, 0, width, 0); edge.addColorStop(.25, "rgba(250,240,205,0)"); edge.addColorStop(.52, "rgba(250,240,205," + (.75 - ridge.near * .45) + ")"); edge.addColorStop(.85, "rgba(250,240,205,.08)"); pen.strokeStyle = edge; pen.lineWidth = 1.6; pen.stroke();
    return canvas;
  }

  // ---------- the dark hill that leads into a dark section ----------
  function buildSmall() {
    document.querySelectorAll(".ridge").forEach(function (spot, n) {
      var width = spot.clientWidth, tall = spot.clientHeight; if (spot.dataset.width == width) return; spot.dataset.width = width; spot.textContent = "";
      var light = spot.dataset.color == "sage", color = light ? "#B9C9B6" : "#192620";      // matches --sage and --deep in site.css
      var ridge = { top: color, low: color, line: light ? "rgba(25,38,32,.20)" : "rgba(200,214,196,.13)", gap: .07, near: 1, seed: 3 + n * 5.7, rough: 1.5 };
      var canvas = paintRidge(ridge, width, tall, 230, function (x) { return 6 + (1 - outline(x / 900, ridge)) * tall * .62; }), pen = canvas.getContext("2d");
      var fade = pen.createLinearGradient(0, tall * .6, 0, tall); fade.addColorStop(0, light ? "rgba(185,201,182,0)" : "rgba(25,38,32,0)"); fade.addColorStop(1, color); pen.globalCompositeOperation = "source-atop"; pen.fillStyle = fade; pen.fillRect(0, 0, width, tall);      // the lines melt into the section below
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
    }, width, tall, 7, levels).forEach(function (path, i) { pen.globalAlpha = Math.pow(1 - i / reach, 1.2) * .75; pen.strokeStyle = "#A9BDA8"; pen.lineWidth = i % 4 == 3 ? 1.8 : 1; pen.stroke(path); });
    ground.insertBefore(canvas, ground.firstChild);
  }
  buildSmall(); buildRings();
  var again; addEventListener("resize", function () { clearTimeout(again); again = setTimeout(function () { buildSmall(); buildRings(); }, 160); });

  // ---------- "Hi" becomes good morning, afternoon or evening by the visitor's own clock ----------
  var hello = document.querySelector("[data-hello]"), hour = new Date().getHours();
  if (hello) hello.textContent = hour < 4 || hour > 17 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon";
})();
