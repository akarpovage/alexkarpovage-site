/* =====================================================================
   CONTOUR LINES
   The map-line drawing used across the site. Give it a rule for how high
   the land is at any spot, and it finds the lines of equal height, the
   same way a trail map does.
   Used by summit.js (the top map), trail.js (the career map) and
   hills.js (the dark hills and the lines around the family photo).
   ===================================================================== */
window.Contours = (function () {
  // Smooth, natural-looking bumps. Same input always gives the same land.
  function bumps(x, y) {
    x += .8 * Math.sin(y * .9 + 1.7); y += .8 * Math.sin(x * .8 + .4);
    return .5 * Math.sin(x * 1.1 + y * .5 + 1.3) + .3 * Math.sin(x * -.9 + y * 1.7 + 4.1) + .2 * Math.sin(x * 2.3 - y * 1.4 + 2.2);
  }

  // Returns one drawable line set per height. height(x, y) = the land, cell = how finely to look (smaller is smoother)
  function lines(height, width, tall, cell, levels) {
    var cols = Math.ceil(width / cell), rows = Math.ceil(tall / cell), grid = [], x, y;
    for (y = 0; y <= rows; y++) for (x = 0; x <= cols; x++) grid.push(height(x * cell, y * cell));
    return levels.map(function (level) {
      var path = new Path2D();
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
        var k = y * (cols + 1) + x, a = grid[k] - level, b = grid[k + 1] - level, c = grid[k + cols + 2] - level, d = grid[k + cols + 1] - level, hits = [];
        // where does this height cross each side of the square?
        if (a * b < 0) hits.push([x + a / (a - b), y]); if (b * c < 0) hits.push([x + 1, y + b / (b - c)]);
        if (c * d < 0) hits.push([x + d / (d - c), y + 1]); if (d * a < 0) hits.push([x, y + a / (a - d)]);
        for (var i = 0; i + 1 < hits.length; i += 2) { path.moveTo(hits[i][0] * cell, hits[i][1] * cell); path.lineTo(hits[i + 1][0] * cell, hits[i + 1][1] * cell); }
      }
      return path;
    });
  }
  return { bumps: bumps, lines: lines };
})();
