/* =====================================================================
   THE TRAIL: Alex's path so far, drawn on a map
   As you scroll through the stops, the AK marker walks the trail, the map
   follows it uphill, and each place gets its name when he reaches it.
   At the last stop the map pulls back to show the whole climb.

   To add or move a stop: add a <li> to the list in index.html AND a line
   to STOPS below, in the same order. x and y are places on the map, from
   0 to 1 (0,0 is the top left corner). side: 1 puts the name to the right
   of the dot, -1 to the left.
   ===================================================================== */
(function () {
  var STOPS = [
    { name: "Publix", x: .13, y: .87, side: -1 },
    { name: "College admissions", x: .37, y: .80, side: 1 },
    { name: "Nonprofit operations", x: .25, y: .61, side: -1 },
    { name: "Product launches", x: .52, y: .60, side: 1 },
    { name: "Mastermind community", x: .43, y: .41, side: -1 },
    { name: "Treasury and finance", x: .67, y: .42, side: 1 },
    { name: "Karpos Consulting", x: .715, y: .20, side: -1 }
  ];
  var section = document.querySelector(".trail"), canvas = section && section.querySelector("canvas"), stops = section && [].slice.call(section.querySelectorAll(".stop"));
  if (!canvas || !canvas.getContext || !window.Contours) return;
  var pen = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, sharp = Math.min(window.devicePixelRatio || 1, 2);
  var MAP = 1000, EDGE = 420, FULL = MAP + EDGE * 2, W = 0, H = 0, at = 0, goal = 0, running = false;

  // ---------- the land: one high summit, two shoulders and some rolling ground ----------
  function hill(x, y, cx, cy, size) { var dx = x - cx, dy = y - cy; return Math.exp(-(dx * dx + dy * dy) / (size * size)); }
  function height(x, y) { x /= MAP; y /= MAP; return hill(x, y, .73, .18, .30) * 1.15 + hill(x, y, .42, .44, .19) * .42 + hill(x, y, .98, .60, .24) * .4 + hill(x, y, .08, .28, .22) * .36 + hill(x, y, .62, 1.05, .26) * .3 + Contours.bumps(x * 5.2, y * 5.2) * .13 + (1 - y) * .12; }
  var levels = [], i; for (i = 0; i < 44; i++) levels.push(-.14 + i * .034);
  var lines = Contours.lines(function (x, y) { return height(x - EDGE, y - EDGE); }, FULL, FULL, 9, levels);

  // soft shading under the lines: low ground is sage, high ground catches the light
  var relief = (function () {
    var size = 230, c = document.createElement("canvas"); c.width = c.height = size; var p = c.getContext("2d"), pic = p.createImageData(size, size), k = 0, s = FULL / size;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var mx = x * s - EDGE, my = y * s - EDGE, h = height(mx, my), light = (height(mx + 9, my + 9) - h) * -9, t = Math.max(0, Math.min(1, h / 1.25));
      [[203, 214, 200], [237, 234, 212]].reduce(function (low, high) { for (var n = 0; n < 3; n++) pic.data[k++] = low[n] + (high[n] - low[n]) * t + light * 46; }); pic.data[k++] = 255;
    }
    p.putImageData(pic, 0, 0); return c;
  })();

  // ---------- the trail: a smooth path through every stop ----------
  var path = [], marks = [];
  STOPS.forEach(function (stop, n) {
    marks.push(path.length); if (n == STOPS.length - 1) { path.push([stop.x * MAP, stop.y * MAP]); return; }
    var p0 = STOPS[n - 1] || stop, p1 = stop, p2 = STOPS[n + 1], p3 = STOPS[n + 2] || p2;
    for (var s = 0; s < 40; s++) { var t = s / 40, a = t * t, b = a * t, wander = Math.sin(t * Math.PI) * Math.sin(t * 9 + n * 2) * 9, spot = ["x", "y"].map(function (d) { return MAP * .5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * a + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * b); }); path.push([spot[0] + wander, spot[1] + wander * .6]); }
  });
  function spotAt(p) { var n = Math.min(path.length - 1, Math.max(0, p * 40)), k = Math.floor(n), f = n - k, a = path[k], b = path[Math.min(path.length - 1, k + 1)]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }

  function size() { W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); }

  function draw() {
    var last = STOPS.length - 1, here = spotAt(at), wide = W > 560, end = Math.max(0, Math.min(1, at - last + 1)); end = end * end * (3 - 2 * end);
    var close = Math.max(W / 760, H / 720), whole = Math.min(W / 900, H / 900), zoom = close + (whole - close) * end;      // pulls back at the summit
    var cx = here[0] + (455 - here[0]) * end, cy = here[1] + (515 - here[1]) * end, k = zoom * sharp, midX = W * (wide ? .53 : .5), midY = H * (.54 - .02 * end);
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(k, 0, 0, k, (midX - cx * zoom) * sharp, (midY - cy * zoom) * sharp);
    pen.drawImage(relief, -EDGE, -EDGE, FULL, FULL);
    pen.save(); pen.translate(-EDGE, -EDGE); lines.forEach(function (l, n) { var bold = n % 5 == 0; pen.strokeStyle = bold ? "rgba(62,90,70,.50)" : "rgba(72,100,80,.30)"; pen.lineWidth = (bold ? 1.5 : .9) / zoom; pen.stroke(l); }); pen.restore();
    pen.lineCap = pen.lineJoin = "round";
    // what's ahead is dotted, what's behind him is solid
    var done = Math.round(at * 40), n; pen.beginPath(); path.forEach(function (p, m) { m ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]); }); pen.setLineDash([1 / zoom, 9 / zoom]); pen.lineWidth = 3 / zoom; pen.strokeStyle = "rgba(31,37,34,.55)"; pen.stroke(); pen.setLineDash([]);
    pen.beginPath(); for (n = 0; n <= done && n < path.length; n++) n ? pen.lineTo(path[n][0], path[n][1]) : pen.moveTo(path[n][0], path[n][1]); pen.lineTo(here[0], here[1]); pen.lineWidth = 9 / zoom; pen.strokeStyle = "rgba(238,238,218,.85)"; pen.stroke(); pen.lineWidth = 4.5 / zoom; pen.strokeStyle = "#1F2522"; pen.stroke();
    // places and their names
    STOPS.forEach(function (stop, m) {
      var x = stop.x * MAP, y = stop.y * MAP, near = Math.max(0, Math.min(1, (at - m + .35) * 4)); pen.beginPath(); pen.arc(x, y, 6.5 / zoom, 0, 7); pen.fillStyle = near > .5 ? "#1F2522" : "#E6EADB"; pen.fill(); pen.lineWidth = 2 / zoom; pen.strokeStyle = "#1F2522"; pen.stroke();
      var current = Math.round(goal) == m, big = wide ? 17 : 14.5; if (!near || !wide && !current) return; pen.globalAlpha = near; pen.font = "italic 400 " + big / zoom + "px 'Libre Baskerville', Georgia, serif"; pen.textBaseline = "middle"; pen.textAlign = stop.side > 0 ? "left" : "right";
      if (wide && !current) { var edge = midX + (x - cx) * zoom + stop.side * (27 + pen.measureText(stop.name).width * zoom); if (edge < (W < innerWidth ? W * .2 : 8) || edge > W - 8) { pen.globalAlpha = 1; return; } }      // no half-cut names at the edges
      var lx = x + stop.side * 27 / zoom; if (!wide) { pen.textAlign = "center"; lx = x; y += 38 / zoom; }      // phones show one name at a time, under the marker
      pen.lineWidth = 6 / zoom; pen.strokeStyle = "rgba(226,231,214,.92)"; pen.strokeText(stop.name, lx, y); pen.fillStyle = "#1F2522"; pen.fillText(stop.name, lx, y); pen.globalAlpha = 1;
    });
    // the AK marker
    pen.beginPath(); pen.arc(here[0], here[1], 19 / zoom, 0, 7); pen.fillStyle = "#1F2522"; pen.fill(); pen.lineWidth = 2.5 / zoom; pen.strokeStyle = "#E9E4C6"; pen.stroke();
    pen.font = "700 " + 13 / zoom + "px Inter, Arial, sans-serif"; pen.fillStyle = "#EEEDE9"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText("AK", here[0], here[1] + .6 / zoom);
  }

  // ---------- which stop is being read ----------
  function measure() {
    var mapBox = canvas.getBoundingClientRect(), stacked = getComputedStyle(section).getPropertyValue("--stacked").trim() == "1", eye = stacked ? mapBox.bottom + (innerHeight - mapBox.bottom) * .42 : innerHeight * .5;
    var mids = stops.map(function (s) { var r = s.getBoundingClientRect(); return stacked ? r.top + 24 : r.top + r.height * .4; }), n = 0; while (n < mids.length - 1 && mids[n + 1] < eye) n++;
    goal = mids[0] > eye ? 0 : n == mids.length - 1 ? n : n + (eye - mids[n]) / (mids[n + 1] - mids[n]);
    var pause = goal % 1; goal = Math.floor(goal) + Math.max(0, Math.min(1, (pause - .18) / .64));      // rests at each stop while you read it
    var now = Math.round(goal); stops.forEach(function (s, m) { s.classList.toggle("here", m == now); s.classList.toggle("been", m < now); });
  }
  function step() { at += (goal - at) * .12; if (calm || Math.abs(goal - at) < .002) at = goal; draw(); running = at != goal; if (running) requestAnimationFrame(step); }
  function wake() { var r = section.getBoundingClientRect(); if (r.top > innerHeight * 1.2 || r.bottom < -200) return; measure(); if (!running) { running = true; requestAnimationFrame(step); } }

  size(); measure(); at = goal; draw(); addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", function () { if (canvas.clientWidth != W || canvas.clientHeight != H) size(); measure(); draw(); });
  if (document.fonts && document.fonts.ready) document.fonts.load("italic 17px 'Libre Baskerville'").then(draw, draw);
})();
