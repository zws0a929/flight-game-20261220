// Chase-camera renderer. The world is a heightfield mesh of coloured
// cells projected through a pinhole camera tucked behind and above the
// mail plane; sky, guide rings, runway lights and the aeroplane herself
// are drawn in the same pass. No images, no libraries — all canvas paths.
'use strict';
SW.render = (function () {
  var W = SW.VIEW_W, H = SW.VIEW_H;

  function makeCamera(s) {
    var fx = Math.sin(s.heading), fy = Math.cos(s.heading);
    var cam = {
      x: s.x - fx * 48, y: s.y - fy * 48,
      alt: s.alt + 14 - s.pitchVis * 26,
      fx: fx, fy: fy, rx: fy, ry: -fx,
      horizon: H * 0.455 + s.pitchVis * 210
    };
    cam.project = function (x, y, h) {
      var dx = x - cam.x, dy = y - cam.y;
      var z = dx * cam.fx + dy * cam.fy;
      if (z < SW.NEAR) return null;
      var lat = dx * cam.rx + dy * cam.ry;
      return {
        sx: W / 2 + (lat / z) * SW.FOCAL,
        sy: cam.horizon - ((h - cam.alt) / z) * SW.FOCAL,
        z: z, lat: lat
      };
    };
    return cam;
  }

  function drawSky(ctx, s, mission, time) {
    var P = SW.PAL, dusk = mission.dusk;
    var grad = ctx.createLinearGradient(0, -260, 0, H * 0.72);
    grad.addColorStop(0, SW.mix(P.skyTop, P.duskTop, dusk));
    grad.addColorStop(0.55, SW.mix(P.skyMid, P.duskMid, dusk));
    grad.addColorStop(0.86, SW.mix(P.skyLow, P.duskLow, dusk));
    grad.addColorStop(1, SW.mix('#f9dcb0', '#b84a2e', dusk));
    ctx.fillStyle = grad;
    ctx.fillRect(-420, -420, W + 840, H + 840);

    // Low sun ahead-left of the dawn patrol, with a soft halo.
    var sunBearing = SW.wrapAngle(-0.85 - s.heading);
    var sunX = W / 2 + Math.tan(SW.clamp(sunBearing, -1.1, 1.1)) * SW.FOCAL;
    var sunY = H * (0.40 + dusk * 0.10) + s.pitchVis * 210;
    if (Math.abs(sunBearing) < 1.25) {
      var halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
      halo.addColorStop(0, 'rgba(255,240,190,0.95)');
      halo.addColorStop(0.18, 'rgba(255,205,120,0.55)');
      halo.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
      ctx.fillStyle = P.sun;
      ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    }
    drawClouds(ctx, s, time, dusk);
    drawBirds(ctx, s, time);
  }

  var CLOUDS = [];
  for (var i = 0; i < 46; i++) {
    CLOUDS.push({
      x: (SW.hash2(i, 7) - 0.5) * 15000, y: (SW.hash2(i, 13) - 0.5) * 15000 + 2500,
      alt: 700 + SW.hash2(i, 21) * 460, r: 170 + SW.hash2(i, 31) * 260
    });
  }
  function drawClouds(ctx, s, time, dusk) {
    var cam = makeCamera(s);
    for (var i = 0; i < CLOUDS.length; i++) {
      var c = CLOUDS[i];
      var p = cam.project(c.x + time * 6, c.y, c.alt);
      if (!p || p.z > 9000) continue;
      var r = (c.r / p.z) * SW.FOCAL;
      if (r < 6 || p.sx < -r * 2 || p.sx > W + r * 2) continue;
      ctx.fillStyle = dusk > 0.5 ? 'rgba(70,52,92,0.42)' : 'rgba(255,248,238,0.52)';
      for (var k = 0; k < 5; k++) {
        var ox = (k - 2) * r * 0.42, oy = Math.sin(k * 2.1 + i) * r * 0.10;
        ctx.beginPath();
        ctx.ellipse(p.sx + ox, p.sy + oy, r * (0.55 - Math.abs(k - 2) * 0.09), r * 0.20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = dusk > 0.5 ? 'rgba(240,140,90,0.35)' : 'rgba(255,205,150,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy + r * 0.13, r * 0.95, r * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBirds(ctx, s, time) {
    ctx.strokeStyle = 'rgba(30,40,60,0.75)';
    ctx.lineWidth = 2.4;
    for (var i = 0; i < 7; i++) {
      var bx = W * 0.5 + Math.sin(time * 0.11 + i * 1.7) * 420 + i * 34 - 100;
      var by = 120 + Math.cos(time * 0.23 + i * 2.3) * 36 + (i % 3) * 22;
      var flap = Math.sin(time * 7 + i * 1.3) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
      ctx.stroke();
    }
  }

  function drawTerrain(ctx, s, mission, time) {
    var cam = makeCamera(s);
    // Sea fills everything below the horizon first, so the mesh edge
    // far away reads as open water, never as a cut in the world.
    var sea = ctx.createLinearGradient(0, cam.horizon, 0, H + 300);
    sea.addColorStop(0, mission.dusk > 0.5 ? '#3a4a72' : '#7fb2c4');
    sea.addColorStop(0.25, SW.PAL.seaShallow);
    sea.addColorStop(1, SW.PAL.seaDeep);
    ctx.fillStyle = sea;
    ctx.fillRect(-520, cam.horizon - 2, W + 1040, H + 560);
    var cell = SW.CELL, far = SW.FAR;
    var heightCache = {};
    function cornerH(gx, gy) {
      var key = gx + ',' + gy;
      var v = heightCache[key];
      if (v === undefined) v = heightCache[key] = SW.world.heightAt(gx * cell, gy * cell);
      return v;
    }
    var cells = [];
    var gx0 = Math.floor((cam.x - far) / cell), gx1 = Math.floor((cam.x + far) / cell);
    var gy0 = Math.floor((cam.y - far) / cell), gy1 = Math.floor((cam.y + far) / cell);
    for (var gx = gx0; gx <= gx1; gx++) {
      for (var gy = gy0; gy <= gy1; gy++) {
        var cx = (gx + 0.5) * cell, cy = (gy + 0.5) * cell;
        var dx = cx - cam.x, dy = cy - cam.y;
        var z = dx * cam.fx + dy * cam.fy;
        if (z < SW.NEAR || z > far) continue;
        var lat = dx * cam.rx + dy * cam.ry;
        if (Math.abs(lat) > z * 1.25 + 160) continue;
        cells.push({ gx: gx, gy: gy, cx: cx, cy: cy, z: z });
      }
    }
    cells.sort(function (a, b) { return b.z - a.z; });

    var fogColour = mission.dusk > 0.5 ? 'rgba(120,80,90,' : 'rgba(246,205,160,';
    for (var n = 0; n < cells.length; n++) {
      var c = cells[n];
      var pts = [];
      var ok = true, hSum = 0, hMin = 1e9, hMax = -1e9;
      var corners = [[c.gx, c.gy], [c.gx + 1, c.gy], [c.gx + 1, c.gy + 1], [c.gx, c.gy + 1]];
      for (var k = 0; k < 4; k++) {
        var h = cornerH(corners[k][0], corners[k][1]);
        hSum += h; hMin = Math.min(hMin, h); hMax = Math.max(hMax, h);
        var p = cam.project(corners[k][0] * cell, corners[k][1] * cell, Math.max(h, -1.5));
        if (!p) { ok = false; break; }
        pts.push(p);
      }
      if (!ok) continue;
      var hMid = hSum / 4;
      var colour = SW.world.surfaceColor(c.cx, c.cy, hMid);
      // Slope shading: faces tilted toward the dawn sun catch the light.
      var shade = hMid < 0.5 ? 1 : SW.clamp(1 - (hMax - hMin) / 130, 0.72, 1.04);
      ctx.fillStyle = shadeColour(colour, shade, c, time, hMid);
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy);
      for (var m = 1; m < 4; m++) ctx.lineTo(pts[m].sx, pts[m].sy);
      ctx.closePath();
      ctx.fill();
      var fog = Math.pow(c.z / far, 1.35) * 0.82;
      if (fog > 0.06) {
        ctx.fillStyle = fogColour + fog.toFixed(3) + ')';
        ctx.fill();
      }
    }
    drawRunwayStrips(ctx, cam);
    drawRunwayLights(ctx, cam, mission);
    return cam;
  }

  // Runways get their own projected paintwork over the terrain mesh:
  // asphalt in 60 m segments (so a strip under the camera clips cleanly),
  // edge lines, centreline dashes, threshold piano keys, touchdown marks.
  function drawRunwayStrips(ctx, cam) {
    SW.world.RUNWAYS.forEach(function (rw) {
      var fx = Math.sin(rw.heading), fy = Math.cos(rw.heading);
      var rx = fy, ry = -fx;
      function quad(u0, u1, v0, v1, colour) {
        var pts = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(function (c) {
          return cam.project(rw.x + fx * c[0] + rx * c[1],
                             rw.y + fy * c[0] + ry * c[1], rw.elev + 0.7);
        });
        if (pts.some(function (p) { return !p || p.z > 3600; })) return;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(pts[0].sx, pts[0].sy);
        for (var i = 1; i < 4; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
        ctx.closePath(); ctx.fill();
      }
      var half = rw.len / 2, hw = rw.wid / 2;
      for (var u = -half; u < half; u += 60) {
        quad(u, Math.min(u + 60, half), -hw, hw, SW.PAL.runway);
        quad(u, Math.min(u + 60, half), -hw, -hw + 2.4, SW.PAL.runwayEdge);
        quad(u, Math.min(u + 60, half), hw - 2.4, hw, SW.PAL.runwayEdge);
        if (Math.floor((u + half) / 84) % 2 === 0) {
          quad(u, Math.min(u + 44, half), -1.7, 1.7, SW.PAL.runwayEdge);
        }
      }
      [-1, 1].forEach(function (end) { // threshold piano keys, both ends
        for (var k = 0; k < 6; k++) {
          var v = -hw + 4 + k * (rw.wid - 8) / 6;
          quad(end * (half - 44), end * (half - 8), v, v + (rw.wid - 8) / 12,
               SW.PAL.runwayEdge);
        }
        [-1, 1].forEach(function (side) { // touchdown zone bars
          quad(end * half * 0.62, end * half * 0.62 + end * 34,
               side * 10, side * 16, SW.PAL.runwayEdge);
        });
      });
    });
  }

  var shadeCache = {};
  function shadeColour(colour, shade, cell, time, hMid) {
    // Sun-glitter on the sea, cell by cell.
    if (hMid < 0.5) {
      var glint = SW.hash2(cell.gx * 3 + Math.floor(time * 1.6), cell.gy * 5);
      if (glint > 0.965) return '#6db3c9';
      if (glint > 0.92) return SW.PAL.seaShallow;
    }
    var bucket = Math.round(shade * 20);
    var key = colour + '|' + bucket;
    var hit = shadeCache[key];
    if (hit) return hit;
    var rgb = parseInt(colour.slice(1), 16);
    var r = Math.min(255, Math.round((rgb >> 16) * shade));
    var g = Math.min(255, Math.round(((rgb >> 8) & 255) * shade));
    var b = Math.min(255, Math.round((rgb & 255) * shade));
    return shadeCache[key] = 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawRunwayLights(ctx, cam, mission) {
    var glow = 0.35 + mission.dusk * 0.65;
    SW.world.RUNWAYS.forEach(function (rw) {
      var fx = Math.sin(rw.heading), fy = Math.cos(rw.heading);
      var rx = fy, ry = -fx;
      for (var u = -rw.len / 2; u <= rw.len / 2; u += 82) {
        [-1, 1].forEach(function (side) {
          var p = cam.project(
            rw.x + fx * u + rx * side * (rw.wid / 2 + 4),
            rw.y + fy * u + ry * side * (rw.wid / 2 + 4), rw.elev + 1.2);
          if (!p || p.z > 2600) return;
          var r = SW.clamp(260 / p.z, 1.1, 4.6);
          ctx.fillStyle = 'rgba(255,214,120,' + glow + ')';
          ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Green threshold bar at the approach end.
      for (var v = -rw.wid / 2; v <= rw.wid / 2; v += rw.wid / 6) {
        var q = cam.project(rw.x - fx * rw.len / 2 + rx * v,
                            rw.y - fy * rw.len / 2 + ry * v, rw.elev + 1.2);
        if (!q || q.z > 2600) continue;
        ctx.fillStyle = 'rgba(90,255,150,' + glow + ')';
        ctx.beginPath(); ctx.arc(q.sx, q.sy, SW.clamp(300 / q.z, 1.2, 5), 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  function drawRings(ctx, cam, s, mission, time) {
    for (var i = mission.rings.length - 1; i >= s.ringIndex; i--) {
      var ring = mission.rings[i];
      var p = cam.project(ring.x, ring.y, ring.alt);
      if (!p || p.z > 4200) continue;
      var isNext = i === s.ringIndex;
      var r = (64 / p.z) * SW.FOCAL;
      if (r < 3) continue;
      if (isNext) { // light pillar so the next ring reads from miles out
        var ground = cam.project(ring.x, ring.y, Math.max(0, SW.world.heightAt(ring.x, ring.y)));
        if (ground) {
          var beam = ctx.createLinearGradient(0, p.sy, 0, ground.sy);
          beam.addColorStop(0, 'rgba(255,190,70,0.34)');
          beam.addColorStop(1, 'rgba(255,190,70,0)');
          ctx.fillStyle = beam;
          ctx.fillRect(p.sx - r * 0.16, p.sy, r * 0.32, Math.max(0, ground.sy - p.sy));
        }
      }
      var pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
      ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.strokeStyle = isNext ? 'rgba(255,157,46,0.35)' : 'rgba(255,211,77,0.22)';
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r * pulse * 1.18, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isNext ? SW.PAL.ringNext : SW.PAL.ring;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = Math.max(1.2, r * 0.045);
      ctx.strokeStyle = 'rgba(255,252,240,0.95)';
      ctx.setLineDash([r * 0.34, r * 0.22]);
      ctx.lineDashOffset = -time * r * 0.9;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r * pulse * 0.86, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (isNext && r > 26) {
        ctx.save(); // counter the horizon roll so the label stays level
        var labelY = p.sy - r * pulse - 14;
        if (labelY < 216) labelY = p.sy + r * pulse + 32; // clear of the guide arrow
        ctx.translate(p.sx, labelY);
        ctx.rotate(s.rollVis * 0.52);
        ctx.font = '800 ' + Math.round(SW.clamp(r * 0.34, 13, 30)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 5;
        ctx.fillStyle = '#fff3d0';
        ctx.fillText('MAIL RING ' + (i + 1), 0, 0);
        ctx.restore();
      }
    }
  }

  // The mail plane herself, seen from just behind and above: cream and
  // teal, orange cheatline, glass canopy, blurred prop, lit nav lights.
  function drawAircraft(ctx, s, ctlRoll, time) {
    var cx = W / 2 + Math.sin(time * 31) * s.shake * 3;
    var cy = H * 0.665 - s.pitchVis * 46 + Math.cos(time * 27) * s.shake * 2.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.rollVis * 0.46);
    var ink = '#1d2a38', cream = '#f7ecd2', teal = '#17707c', orange = '#e2703a';
    ctx.lineJoin = 'round';

    // Main wing with ailerons that answer the stick.
    function wing(side) {
      ctx.beginPath();
      ctx.moveTo(side * 26, -6);
      ctx.lineTo(side * 196, 26);
      ctx.quadraticCurveTo(side * 216, 32, side * 208, 48);
      ctx.lineTo(side * 30, 34);
      ctx.closePath();
      ctx.fillStyle = cream; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); // teal tip + orange band
      ctx.moveTo(side * 158, 18); ctx.lineTo(side * 196, 26);
      ctx.quadraticCurveTo(side * 216, 32, side * 208, 48); ctx.lineTo(side * 164, 42);
      ctx.closePath(); ctx.fillStyle = teal; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(side * 138, 14); ctx.lineTo(side * 156, 17);
      ctx.lineTo(side * 162, 42); ctx.lineTo(side * 144, 40);
      ctx.closePath(); ctx.fillStyle = orange; ctx.fill();
      // Aileron, deflected by roll input.
      var defl = ctlRoll * side * 13;
      ctx.beginPath();
      ctx.moveTo(side * 92, 34); ctx.lineTo(side * 150, 40);
      ctx.lineTo(side * 150, 40 + defl + 7); ctx.lineTo(side * 92, 34 + defl + 7);
      ctx.closePath(); ctx.fillStyle = '#e5d3ac'; ctx.fill(); ctx.stroke();
      // Roundel-ish post horn badge.
      ctx.fillStyle = orange;
      ctx.beginPath(); ctx.arc(side * 112, 24, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = cream;
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✉', side * 112, 28);
    }
    wing(-1); wing(1);

    // Fuselage: nose away at top, tail close at the bottom of frame.
    ctx.beginPath();
    ctx.moveTo(0, -118);
    ctx.quadraticCurveTo(27, -104, 30, -58);
    ctx.quadraticCurveTo(31, 6, 20, 62);
    ctx.quadraticCurveTo(13, 96, 0, 104);
    ctx.quadraticCurveTo(-13, 96, -20, 62);
    ctx.quadraticCurveTo(-31, 6, -30, -58);
    ctx.quadraticCurveTo(-27, -104, 0, -118);
    ctx.closePath();
    var bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
    bodyGrad.addColorStop(0, '#d9c49c'); bodyGrad.addColorStop(0.5, cream);
    bodyGrad.addColorStop(1, '#cbb489');
    ctx.fillStyle = bodyGrad; ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke();
    // Cheatlines running the length of her.
    [-1, 1].forEach(function (side) {
      ctx.beginPath();
      ctx.moveTo(side * 24, -72);
      ctx.quadraticCurveTo(side * 27, 0, side * 15, 74);
      ctx.lineWidth = 6; ctx.strokeStyle = orange; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 19, -76);
      ctx.quadraticCurveTo(side * 22, 0, side * 11, 78);
      ctx.lineWidth = 3.4; ctx.strokeStyle = teal; ctx.stroke();
    });
    // Engine cowling + blurred propeller disc at the nose.
    ctx.beginPath(); ctx.ellipse(0, -104, 24, 17, 0, 0, Math.PI * 2);
    ctx.fillStyle = teal; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke();
    var blur = 0.10 + s.throttle * 0.16;
    ctx.beginPath(); ctx.ellipse(0, -116, 66, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,48,60,' + blur + ')'; ctx.fill();
    ctx.save();
    ctx.translate(0, -116); ctx.scale(1, 0.20); ctx.rotate(s.propPhase);
    ctx.fillStyle = 'rgba(35,42,54,0.75)';
    ctx.beginPath(); ctx.ellipse(0, -52, 7, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 52, 7, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, -116, 7, 0, Math.PI * 2);
    ctx.fillStyle = orange; ctx.fill(); ctx.stroke();

    // Glass canopy with the pilot's silhouette and a dawn glint.
    ctx.beginPath();
    ctx.moveTo(0, -84);
    ctx.quadraticCurveTo(19, -78, 18, -44);
    ctx.quadraticCurveTo(17, -16, 0, -12);
    ctx.quadraticCurveTo(-17, -16, -18, -44);
    ctx.quadraticCurveTo(-19, -78, 0, -84);
    ctx.closePath();
    var glass = ctx.createLinearGradient(-18, -84, 18, -12);
    glass.addColorStop(0, '#bfe3ee'); glass.addColorStop(0.55, '#4d7d99');
    glass.addColorStop(1, '#274b63');
    ctx.fillStyle = glass; ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = 'rgba(24,32,44,0.9)';
    ctx.beginPath(); ctx.arc(0, -46, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -28, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-11, -74); ctx.quadraticCurveTo(-4, -52, -9, -30); ctx.stroke();

    // Tailplane, fin with registration, rudder answering the turn.
    [-1, 1].forEach(function (side) {
      ctx.beginPath();
      ctx.moveTo(side * 10, 78); ctx.lineTo(side * 74, 96);
      ctx.quadraticCurveTo(side * 82, 100, side * 76, 108);
      ctx.lineTo(side * 10, 98); ctx.closePath();
      ctx.fillStyle = cream; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 56, 91); ctx.lineTo(side * 74, 96);
      ctx.quadraticCurveTo(side * 82, 100, side * 76, 108); ctx.lineTo(side * 58, 104);
      ctx.closePath(); ctx.fillStyle = teal; ctx.fill();
    });
    ctx.beginPath();
    ctx.moveTo(0, 52); ctx.quadraticCurveTo(4, 84, 3, 112);
    ctx.lineTo(-3, 112); ctx.quadraticCurveTo(-4, 84, 0, 52);
    ctx.closePath(); ctx.fillStyle = orange; ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#fff7e6';
    ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(0, 88); ctx.rotate(Math.PI / 2);
    ctx.fillText('SW-POST', 0, 3.4); ctx.restore();

    // Gear legs when slow, flaps down, or rolling on the strip.
    if (s.flaps || s.onGround || s.speedKt < 78) {
      [-1, 1].forEach(function (side) {
        ctx.strokeStyle = ink; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(side * 34, 30); ctx.lineTo(side * 48, 62); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(side * 50, 68, 8, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#22282f'; ctx.fill();
        ctx.beginPath(); ctx.arc(side * 50, 68, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#c8ccd2'; ctx.fill();
      });
    }
    // Exhaust puffs at high throttle.
    if (s.throttle > 0.55 && s.fuel > 0) {
      for (var e = 0; e < 3; e++) {
        var t = ((time * 2.6 + e / 3) % 1);
        ctx.fillStyle = 'rgba(240,240,245,' + (0.30 * (1 - t)) + ')';
        ctx.beginPath();
        ctx.arc((e % 2 ? 16 : -16) + Math.sin(time * 9 + e) * 3, 96 + t * 46, 4 + t * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Navigation lights: red port, green starboard, white tail strobe.
    var blink = (time % 1.1) < 0.12;
    ctx.fillStyle = '#ff4545';
    ctx.beginPath(); ctx.arc(-208, 42, blink ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3dff7a';
    ctx.beginPath(); ctx.arc(208, 42, blink ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    if (blink) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(0, 110, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, s, mission, ctlRoll, time) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-s.rollVis * 0.52); // the horizon rolls against the bank
    ctx.translate(-W / 2, -H / 2);
    drawSky(ctx, s, mission, time);
    var cam = drawTerrain(ctx, s, mission, time);
    drawRings(ctx, cam, s, mission, time);
    ctx.restore();
    drawAircraft(ctx, s, ctlRoll, time);
    // Gentle vignette to seat the scene.
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(10,14,24,0)');
    vg.addColorStop(1, 'rgba(10,14,24,0.30)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  return { draw: draw, makeCamera: makeCamera };
})();
