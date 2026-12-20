// The Amber Isles: a hand-placed archipelago. Terrain height is a sum of
// island cones with a little ridge noise; runways flatten their own apron.
// Coordinates are metres, x east, y north. Heading 0 = north, clockwise.
'use strict';
SW.world = (function () {
  // Peaks sit away from the strips so approaches cross shore and fields,
  // not a crater wall of the island's own making.
  var ISLANDS = [
    { name: 'Port Saffron', x: -850,  y: -650,  r: 1550, peak: 165 },
    { name: 'Gull Rock',    x: 2850,  y: 4150,  r: 1100, peak: 250 },
    { name: 'Tern Holm',    x: -3550, y: 3150,  r: 950,  peak: 150 },
    { name: 'Amber Cay',    x: 1100,  y: 7350,  r: 1300, peak: 210 },
    { name: 'Kittiwake',    x: -1800, y: 6400,  r: 800,  peak: 390 },
    { name: 'Low Fenwick',  x: 4200,  y: -1600, r: 950,  peak: 120 },
    { name: 'The Needles',  x: -4600, y: -600,  r: 700,  peak: 460 },
    { name: 'Saltmarsh',    x: 600,   y: -3800, r: 1300, peak: 90 }
  ];

  // heading is the runway direction of travel for a landing approach.
  var RUNWAYS = [
    { name: 'Port Saffron 36', x: 0,     y: 120,   heading: 0,            len: 980, wid: 64, elev: 14 },
    { name: 'Gull Rock 09',    x: 2600,  y: 3250,  heading: Math.PI / 2,  len: 820, wid: 56, elev: 26 },
    { name: 'Amber Cay 27',    x: 1500,  y: 6650,  heading: -Math.PI / 2, len: 900, wid: 60, elev: 18 },
    { name: 'Tern Holm 18',    x: -3200, y: 2500,  heading: Math.PI,      len: 760, wid: 52, elev: 12 }
  ];

  function ridgeNoise(x, y) {
    return Math.sin(x * 0.0016 + y * 0.0011) * 14 +
           Math.sin(x * 0.0043 - y * 0.0031) * 6 +
           Math.sin((x + y) * 0.009) * 2.2;
  }

  function rawHeight(x, y) {
    var h = -26; // seabed
    for (var i = 0; i < ISLANDS.length; i++) {
      var isl = ISLANDS[i];
      var dx = x - isl.x, dy = y - isl.y;
      var d2 = (dx * dx + dy * dy) / (isl.r * isl.r);
      if (d2 < 4) h += (isl.peak + 26) * Math.exp(-d2 * 1.65);
    }
    if (h > 2) h += ridgeNoise(x, y) * Math.min(1, h / 90);
    return h;
  }

  // Local runway coordinates: u along the strip (-len/2..len/2), v across.
  function runwayLocal(rw, x, y) {
    var fx = Math.sin(rw.heading), fy = Math.cos(rw.heading);
    var dx = x - rw.x, dy = y - rw.y;
    return { u: dx * fx + dy * fy, v: dx * fy - dy * fx };
  }

  function heightAt(x, y) {
    var h = rawHeight(x, y);
    for (var i = 0; i < RUNWAYS.length; i++) {
      var rw = RUNWAYS[i];
      var loc = runwayLocal(rw, x, y);
      var du = Math.abs(loc.u) - rw.len / 2, dv = Math.abs(loc.v) - rw.wid / 2;
      var outside = Math.max(du, dv);
      if (outside < 460) {
        var t = SW.clamp(1 - Math.max(0, outside) / 460, 0, 1);
        h = SW.lerp(h, rw.elev, t * t * (3 - 2 * t));
      }
    }
    return h;
  }

  function runwayAt(x, y) {
    for (var i = 0; i < RUNWAYS.length; i++) {
      var rw = RUNWAYS[i], loc = runwayLocal(rw, x, y);
      if (Math.abs(loc.u) <= rw.len / 2 && Math.abs(loc.v) <= rw.wid / 2) {
        return { runway: rw, u: loc.u, v: loc.v };
      }
    }
    return null;
  }

  function nearTown(x, y) {
    for (var i = 0; i < RUNWAYS.length; i++) {
      var rw = RUNWAYS[i];
      var dx = x - (rw.x + rw.wid * 3.6), dy = y - (rw.y - rw.wid * 2.2);
      if (dx * dx + dy * dy < 260 * 260) return true;
    }
    return false;
  }

  // Surface colour for a terrain cell centre, with painted runway marks.
  function surfaceColor(x, y, h) {
    var P = SW.PAL;
    // Asphalt under the strip; the renderer paints the markings on top
    // at true scale, since terrain cells are far wider than a centreline.
    if (runwayAt(x, y)) return P.runway;
    if (h < -7) return P.seaDeep;
    if (h < 0.5) return P.seaShallow;
    if (h < 4) return P.sand;
    if (nearTown(x, y)) {
      var roof = SW.hash2(Math.floor(x / 72), Math.floor(y / 72));
      return roof > 0.68 ? P.roof : (roof > 0.42 ? P.town : P.meadow);
    }
    if (h > 330) return P.peak;
    if (h > 215) return P.rock;
    if (h > 150) return SW.hash2(Math.floor(x / 150), Math.floor(y / 150)) > 0.4 ? P.forest : P.scrub;
    // Patchwork fields on the low ground, hedgerows between plots.
    var bx = Math.floor(x / 288), by = Math.floor(y / 288);
    var plot = SW.hash2(bx, by);
    if (Math.abs(x % 288) < 9 || Math.abs(y % 288) < 9) return P.forest;
    if (plot > 0.72) return P.fieldB;
    if (plot > 0.38) return P.fieldA;
    if (plot > 0.16) return P.meadow;
    return P.forest;
  }

  return {
    ISLANDS: ISLANDS, RUNWAYS: RUNWAYS,
    heightAt: heightAt, runwayAt: runwayAt, surfaceColor: surfaceColor,
    runwayLocal: runwayLocal
  };
})();
