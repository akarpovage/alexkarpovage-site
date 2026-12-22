/* =====================================================================
   THE SUMMIT: the living map at the top of the page
   Alex's photo sits on the highest point and the map lines ring out from
   it. The land drifts very slowly. It rises under the cursor, or wherever
   someone taps, so the lines bend around that spot. On wide screens a
   trail climbs up to the photo, a preview of the career map below.

   The page needs:  <div class="summit"> with a <canvas> in it, placed
   inside .hero, plus the photo (.me). Lines fade out behind .hero-words
   and the top menu so they never run through the text.
   Drawn on the graphics chip when there is one. Otherwise the same map is
   drawn once and stays still.
   ===================================================================== */
(function () {
  var box = document.querySelector(".summit"), photo = document.querySelector(".me"), words = document.querySelector(".hero-words"), menu = document.querySelector(".head"); if (!box || !photo || !window.Contours) return;
  var canvas = box.querySelector("canvas"), trail = box.querySelector("svg"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, W, H, spot = {}, sharp = 1;
  var push = { x: 0, y: 0, tx: 0, ty: 0, lift: 0, want: 0 }, started = 0, last = 0, drawn = 0, slow = 0, still = calm, onScreen = true, queued = false;

  /* The shape of the land, written once for the graphics chip and once for plain drawing. Heights are counted in map lines.
     13.5 = how steep the hill under the photo is, 4.6 = how hilly the rest is */
  var LAND = [
    "float bumps(vec2 p){p.x+=.8*sin(p.y*.9+1.7+time*.05);p.y+=.8*sin(p.x*.8+.4-time*.04);return .5*sin(p.x*1.1+p.y*.5+1.3)+.3*sin(p.x*-.9+p.y*1.7+4.1)+.2*sin(p.x*2.3-p.y*1.4+2.2);}",
    "float away(vec2 p){return max(0.,length(p-me.xy)-me.z);}",
    "float land(vec2 p){float d=away(p);vec2 c=p-push.xy;return 13.5*exp(-d/(me.z*1.5))+4.6*bumps(p/230.)*smoothstep(0.,me.z*1.9,d)+push.z*4.2*exp(-dot(c,c)/13000.)*smoothstep(0.,me.z*.8,d);}"
  ].join("\n");
  function landPlain(x, y) { var d = Math.max(0, Math.hypot(x - spot.x, y - spot.y) - spot.r), t = Math.min(1, d / (spot.r * 1.9)); return 13.5 * Math.exp(-d / (spot.r * 1.5)) + 4.6 * Contours.bumps(x / 230, y / 230) * t * t * (3 - 2 * t); }

  // ---------- setting up the graphics chip ----------
  var gl = canvas.getContext("webgl", { antialias: false, alpha: false }), at = {};
  if (gl && gl.getExtension("OES_standard_derivatives")) {
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, "attribute vec2 corner;void main(){gl_Position=vec4(corner,0.,1.);}"],
     [gl.FRAGMENT_SHADER, ["#extension GL_OES_standard_derivatives : enable\nprecision highp float;uniform vec2 size;uniform vec4 quiet;uniform vec3 me,push;uniform float time,sharp,open,menu;", LAND,
      // turns height into thin lines
      "float line(float h,float w){float f=fwidth(h);return 1.-smoothstep(f*(w-.6),f*(w+.6),abs(fract(h-.5)-.5));}",
      "void main(){vec2 p=vec2(gl_FragCoord.x,size.y*sharp-gl_FragCoord.y)/sharp;float h=land(p),d=away(p);",
      " float light=(land(p+vec2(5.,5.))-h)*-.16;",                                                           // slopes facing the light are a touch brighter
      " vec3 low=vec3(.112,.170,.138),high=vec3(.262,.372,.305),mist=vec3(.141,.208,.173);",
      " vec3 c=mix(low,high,clamp(h/11.+.18,0.,1.))+clamp(light*.7,-.035,.035);",
      // the words: distance from the text block, so the map melts away behind it
      " vec2 q=max(max(quiet.xy-p,p-quiet.zw),0.);float clear=smoothstep(14.,170.,length(q))*(menu>0.?smoothstep(menu*.72,menu*1.5,p.y):1.);c=mix(mist,c,clear);",
      " float shown=clear*smoothstep(open,open-220.,d);",
      " c=mix(c,vec3(.725,.788,.714),line(h,.5*sharp*.9)*.34*shown);c=mix(c,vec3(.80,.86,.78),line(h/5.,.5*sharp*1.6)*.42*shown);",
      " float near=push.z*exp(-dot(p-push.xy,p-push.xy)/26000.);c=mix(c,vec3(.953,.890,.682),line(h,.5*sharp*1.3)*.85*near*shown);",      // lines catch the light near the cursor
      " gl_FragColor=vec4(c,1.);}"].join("\n")]].forEach(function (part) { var s = gl.createShader(part[0]); gl.shaderSource(s, part[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && window.console) console.warn("summit", gl.getShaderInfoLog(s)); gl.attachShader(program, s); });
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "corner"); gl.vertexAttribPointer(gl.getAttribLocation(program, "corner"), 2, gl.FLOAT, false, 0, 0);
      ["size", "quiet", "me", "push", "time", "sharp", "open", "menu"].forEach(function (n) { at[n] = gl.getUniformLocation(program, n); });
    } else gl = null;
  } else gl = null;

  // ---------- measuring: where the photo and the words are ----------
  function measure() {
    var b = box.getBoundingClientRect(), p = photo.getBoundingClientRect(), q = words && words.getBoundingClientRect(); W = b.width; H = b.height;
    spot = { x: p.left - b.left + p.width / 2, y: p.top - b.top + p.height / 2, r: p.width / 2 };
    spot.quiet = q ? [q.left - b.left, q.top - b.top, q.right - b.left, q.bottom - b.top] : [-9999, -9999, -9998, -9998];
    sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (W * H))); var w = Math.round(W * sharp), h = Math.round(H * sharp); if (canvas.width != w || canvas.height != h) { canvas.width = w; canvas.height = h; }
    drawTrail(); if (gl) paint(); else plain();
  }

  // the trail that climbs to the photo (wide screens only)
  function drawTrail() {
    if (!trail) return; trail.setAttribute("viewBox", "0 0 " + W + " " + H); if (W < 1150) return;
    var x = spot.x, y = spot.y, r = spot.r, gap = (H - y - r);
    var foot = y + r, d = "M" + (x + r * 1.75) + " " + (H + 8)                                                             // comes over the dark hill on the right,
      + " C" + (x + r * 1.5) + " " + (foot + gap * .62) + " " + (x + r * .9) + " " + (foot + gap * .30) + " " + (x + r * .15) + " " + (foot + gap * .42)      // cuts back left below the photo,
      + " S" + (x - r * 1.2) + " " + (foot + gap * .56) + " " + (x - r * 1.36) + " " + (foot + gap * .25)
      + " S" + (x - r * 1.12) + " " + (y + r * .92) + " " + (x - r * .66) + " " + (y + r * .66);                            // and climbs into it from the side
    var paths = trail.querySelectorAll("path"), dots = trail.querySelectorAll("circle"); [].forEach.call(paths, function (p) { p.setAttribute("d", d); });
    var long = paths[0].getTotalLength(); [].forEach.call(dots, function (dot, n) { var part = [.24, .42, .60, .76][n], p = paths[0].getPointAtLength(long * part); dot.setAttribute("cx", p.x); dot.setAttribute("cy", p.y); dot.style.animationDelay = (.5 + 2.6 * part * .82).toFixed(2) + "s"; });
  }

  function paint() {
    var age = started ? (performance.now() - started) / 1000 : 0, open = calm ? 1 : 1 - Math.pow(1 - Math.min(1, age / 2.4), 3);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at.size, W, H); gl.uniform4fv(at.quiet, spot.quiet); gl.uniform3f(at.me, spot.x, spot.y, spot.r); gl.uniform3f(at.push, push.x, push.y, push.lift);
    gl.uniform1f(at.time, calm ? 0 : age); gl.uniform1f(at.sharp, sharp); gl.uniform1f(at.menu, menu ? menu.offsetHeight : 0); gl.uniform1f(at.open, calm ? 99999 : open * (Math.hypot(W, H) + 220)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // no graphics chip: the same map, drawn once
  function plain() {
    var pen = canvas.getContext("2d"); if (!pen) return; pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.fillStyle = "#20302A"; pen.fillRect(0, 0, W, H);
    var glow = pen.createRadialGradient(spot.x, spot.y, spot.r, spot.x, spot.y, spot.r * 4.6); glow.addColorStop(0, "#435F4E"); glow.addColorStop(1, "rgba(32,48,42,0)"); pen.fillStyle = glow; pen.fillRect(0, 0, W, H);
    var levels = []; for (var i = -5; i < 15; i++) levels.push(i); Contours.lines(landPlain, W, H, 7, levels).forEach(function (path, n) { var bold = (levels[n] + 10) % 5 == 0; pen.lineWidth = bold ? 1.7 : 1; pen.strokeStyle = bold ? "rgba(200,216,196,.42)" : "rgba(185,201,182,.26)"; pen.stroke(path); });
    var q = spot.quiet; pen.save(); pen.filter = "blur(34px)"; pen.fillStyle = "#24352C"; pen.fillRect(q[0] - 50, q[1] - 40, q[2] - q[0] + 100, q[3] - q[1] + 80); if (menu) pen.fillRect(-60, -60, W + 120, menu.offsetHeight + 60); pen.restore();
  }

  // ---------- motion ----------
  function frame(now) {
    queued = false; if (!onScreen) return; if (!started) started = performance.now();
    push.x += (push.tx - push.x) * .10; push.y += (push.ty - push.y) * .10; push.lift += (push.want - push.lift) * .06;
    var busy = Math.abs(push.want - push.lift) > .004 || Math.hypot(push.tx - push.x, push.ty - push.y) > .5 || performance.now() - started < 2600;
    if (busy || now - drawn > 32) { paint(); drawn = now; }                                              // the slow drift only needs 30 pictures a second
    if (last && now - last > 60 && now - last < 1000) { if (++slow > 25) still = true; } last = now;       // a struggling device stops drifting and only answers touches
    if (!still || busy) next();
  }
  function next() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  measure(); box.classList.add("ready");
  var again; addEventListener("resize", function () { clearTimeout(again); again = setTimeout(measure, 120); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure); if (!photo.complete) photo.addEventListener("load", measure);
  if (!gl || calm) return;
  var hero = box.parentElement;
  function raise(e) { var b = box.getBoundingClientRect(); push.tx = e.clientX - b.left; push.ty = e.clientY - b.top; if (push.lift < .05) { push.x = push.tx; push.y = push.ty; } push.want = 1; next(); }
  hero.addEventListener("pointermove", function (e) { if (e.pointerType != "touch") raise(e); }); hero.addEventListener("pointerleave", function () { push.want = 0; next(); });
  hero.addEventListener("pointerdown", function (e) { if (e.pointerType == "touch") { raise(e); setTimeout(function () { push.want = 0; next(); }, 900); } });
  new IntersectionObserver(function (seen) { onScreen = seen[0].isIntersecting; last = 0; if (onScreen) next(); }).observe(box);
})();
