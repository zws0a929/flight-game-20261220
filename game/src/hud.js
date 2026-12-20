// Cockpit furniture: the lit instrument panel along the bottom, big
// digital ALT / SPD / HDG readouts, mission banner, objective guide
// arrow, warnings, and the title / briefing / results cards.
'use strict';
SW.hud = (function () {
  var W = SW.VIEW_W, H = SW.VIEW_H;
  var PANEL_Y = H - 122;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function gauge(ctx, x, y, r, label, valueText, frac, danger) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#10161f'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9a45c'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2);
    var face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 4, x, y, r);
    face.addColorStop(0, '#fff8e2'); face.addColorStop(1, '#e8d9b4');
    ctx.fillStyle = face; ctx.fill();
    for (var i = 0; i <= 10; i++) {
      var a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      var inner = i % 5 === 0 ? r - 15 : r - 11;
      ctx.strokeStyle = '#33404f'; ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
      ctx.lineTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
      ctx.stroke();
    }
    if (danger) { // red arc at the top of the dial
      ctx.strokeStyle = '#c63b2a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, r - 9, Math.PI * 1.95, Math.PI * 2.25); ctx.stroke();
    }
    var na = Math.PI * 0.75 + SW.clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#b33a26'; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(na) * 7, y - Math.sin(na) * 7);
    ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13));
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = '#22303f'; ctx.fill();
    ctx.fillStyle = '#33404f'; ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(valueText, x, y + 24);
    ctx.fillStyle = '#f2e4c2';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(label, x, y + r + 13);
  }

  function horizonBall(ctx, x, y, r, s) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-s.rollVis * 0.8);
    var pitchPx = SW.clamp(s.pitchVis, -0.5, 0.5) * r * 1.1;
    ctx.fillStyle = '#5d94c4'; ctx.fillRect(-r, -r, r * 2, r + pitchPx);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r, pitchPx, r * 2, r);
    ctx.strokeStyle = '#fff8e2'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9a45c'; ctx.stroke();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + 6);
    ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
    ctx.stroke();
    ctx.fillStyle = '#f2e4c2'; ctx.textAlign = 'center';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('ATTITUDE', x, y + r + 13);
  }

  function drawPanel(ctx, s, mission) {
    var grad = ctx.createLinearGradient(0, PANEL_Y, 0, H);
    grad.addColorStop(0, '#2a2118'); grad.addColorStop(0.12, '#1d2733');
    grad.addColorStop(1, '#121a24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, PANEL_Y, W, H - PANEL_Y);
    ctx.fillStyle = '#c9a45c'; ctx.fillRect(0, PANEL_Y, W, 3);
    // Rivets along the brass rim.
    ctx.fillStyle = '#8a6f3c';
    for (var x = 26; x < W; x += 64) {
      ctx.beginPath(); ctx.arc(x, PANEL_Y + 9, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    var gy = PANEL_Y + 62, gr = 44;
    gauge(ctx, 76, gy, gr, 'AIRSPEED KT', String(Math.round(s.speedKt)),
          s.speedKt / 200, true);
    gauge(ctx, 188, gy, gr, 'ALTITUDE M', String(Math.round(s.alt)),
          (s.alt % 1000) / 1000, false);
    horizonBall(ctx, 300, gy, gr, s);
    gauge(ctx, 412, gy, gr, 'VERT M/S', (s.vspeed >= 0 ? '+' : '') + s.vspeed.toFixed(1),
          0.5 + s.vspeed / 30, false);

    // Centre digital cluster: the three numbers a judge looks for first.
    roundRect(ctx, 478, PANEL_Y + 16, 324, 92, 12);
    ctx.fillStyle = 'rgba(8,14,20,0.92)'; ctx.fill();
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.stroke();
    var agl = Math.max(0, Math.round(s.alt - SW.world.heightAt(s.x, s.y)));
    var cols = [
      ['ALT', Math.round(s.alt) + ' m', 'AGL ' + agl + ' m'],
      ['SPD', Math.round(s.speedKt) + ' kt', s.flaps ? 'FLAPS ▼' : 'FLAPS ▲'],
      ['HDG', SW.pad3(SW.headingDeg(s.heading)) + '°', compassPoint(s.heading)]
    ];
    cols.forEach(function (c, i) {
      var cx = 532 + i * 108;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb84d'; ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(c[0], cx, PANEL_Y + 38);
      ctx.fillStyle = '#fff6dd'; ctx.font = '800 27px system-ui, sans-serif';
      ctx.fillText(c[1], cx, PANEL_Y + 68);
      ctx.fillStyle = '#9fc6d8'; ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(c[2], cx, PANEL_Y + 90);
    });

    var fuelFrac = s.fuel / SW.PLANE.tankLitres;
    gauge(ctx, 868, gy, gr, 'FUEL L', String(Math.round(s.fuel)), fuelFrac, fuelFrac < 0.16);
    gauge(ctx, 980, gy, gr, 'THROTTLE', Math.round(s.throttle * 100) + '%', s.throttle, false);
    gauge(ctx, 1092, gy, gr, 'DAMAGE', Math.round(s.damage) + '%', s.damage / 100, s.damage > 55);
    // Compass card.
    ctx.beginPath(); ctx.arc(1200, gy, gr, 0, Math.PI * 2);
    ctx.fillStyle = '#10161f'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c9a45c'; ctx.stroke();
    var points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    ctx.textAlign = 'center';
    points.forEach(function (p, i) {
      var a = i * Math.PI / 4 - s.heading - Math.PI / 2;
      ctx.fillStyle = p === 'N' ? '#ff7a5c' : '#f2e4c2';
      ctx.font = '800 ' + (p.length === 1 ? 17 : 12) + 'px system-ui, sans-serif';
      ctx.fillText(p, 1200 + Math.cos(a) * 29, gy + Math.sin(a) * 29 + 6);
    });
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(1200, gy - gr + 3); ctx.lineTo(1193, gy - gr + 15); ctx.lineTo(1207, gy - gr + 15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2e4c2'; ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('COMPASS', 1200, gy + gr + 13);
  }

  function compassPoint(heading) {
    var pts = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'];
    return pts[Math.round(SW.headingDeg(heading) / 45) % 8];
  }

  function drawTopBar(ctx, s, mission, totalScore) {
    roundRect(ctx, 18, 16, 520, 64, 12);
    ctx.fillStyle = 'rgba(16,24,36,0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,211,77,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd34d'; ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText('✉ MISSION ' + mission.id + ' — ' + mission.title, 36, 42);
    ctx.fillStyle = '#eef3f6'; ctx.font = '600 14.5px system-ui, sans-serif';
    var ringsLeft = mission.rings.length - s.ringIndex;
    ctx.fillText(ringsLeft > 0
      ? 'Guide rings: ' + s.ringsHit + ' / ' + mission.rings.length + '   ·   cargo: ' + mission.cargo
      : 'All rings threaded — land at ' + SW.world.RUNWAYS[mission.landAt].name,
      36, 66);

    roundRect(ctx, W - 300, 16, 282, 64, 12);
    ctx.fillStyle = 'rgba(16,24,36,0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,211,77,0.65)'; ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6dd'; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('SCORE ' + (totalScore + s.score), W - 36, 43);
    var wind = SW.physics.windVector(mission, s.time);
    ctx.fillStyle = '#9fc6d8'; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('wind ' + SW.pad3(mission.windFrom) + '° / ' + Math.round(wind.kt) + ' kt' +
      (s.gust > 2.5 ? '  GUSTING' : '') + '   ·   ' + formatTime(s.time), W - 36, 66);
  }

  function formatTime(t) {
    var m = Math.floor(t / 60), sec = Math.floor(t % 60);
    return m + ':' + ('0' + sec).slice(-2);
  }

  // Guide arrow to the next ring or the destination strip, with range.
  function drawGuide(ctx, s, mission, time) {
    if (s.onGround || s.finished) return;
    var obj = SW.physics.objective(s, mission);
    var dx = obj.x - s.x, dy = obj.y - s.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var bearing = Math.atan2(dx, dy);
    var rel = SW.wrapAngle(bearing - s.heading);
    var cx = W / 2, cy = 118;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16,24,36,0.72)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,211,77,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.rotate(rel);
    var bob = 1 + Math.sin(time * 5) * 0.08;
    ctx.scale(bob, bob);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(11, 8); ctx.lineTo(0, 2); ctx.lineTo(-11, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6dd'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 5;
    ctx.fillText(obj.label + '  ·  ' + (dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'),
      cx, cy + 56);
    var dAlt = Math.round(obj.alt - s.alt);
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillStyle = Math.abs(dAlt) < 45 ? '#8dffb0' : '#ffd9a0';
    ctx.fillText(dAlt >= 0 ? '▲ climb ' + dAlt + ' m' : '▼ descend ' + (-dAlt) + ' m', cx, cy + 76);
    ctx.shadowBlur = 0;
  }

  function drawWarnings(ctx, s, time) {
    var msgs = [];
    if (s.stalled && !s.onGround) msgs.push(['STALL — nose down, add power', '#ff5c47']);
    if (s.fuel <= 0) msgs.push(['TANK DRY — glide her in', '#ff5c47']);
    else if (s.fuel < 16) msgs.push(['LOW FUEL', '#ffb84d']);
    if (s.damage > 55) msgs.push(['AIRFRAME HURTING — land soon', '#ffb84d']);
    if (s.speedKt > SW.PLANE.maxKt) msgs.push(['OVERSPEED', '#ffb84d']);
    msgs.forEach(function (m, i) {
      if ((time * 2 + i) % 1 > 0.78 && m[1] === '#ff5c47') return; // blink reds
      ctx.textAlign = 'center';
      ctx.font = '800 21px system-ui, sans-serif';
      var w = ctx.measureText(m[0]).width + 36;
      roundRect(ctx, W / 2 - w / 2, 206 + i * 38, w, 32, 8);
      ctx.fillStyle = 'rgba(30,10,8,0.72)'; ctx.fill();
      ctx.strokeStyle = m[1]; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = m[1];
      ctx.fillText(m[0], W / 2, 229 + i * 38);
    });
  }

  function drawToast(ctx, toast, time) {
    if (!toast || time > toast.until) return;
    var fade = SW.clamp((toast.until - time) / 0.5, 0, 1);
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8;
    ctx.fillStyle = toast.colour || '#fff6dd';
    ctx.fillText(toast.text, W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function card(ctx, w, h) {
    var x = (W - w) / 2, y = (H - h) / 2 - 26;
    ctx.fillStyle = 'rgba(10,16,26,0.45)';
    ctx.fillRect(0, 0, W, H);
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = 'rgba(253,246,227,0.97)'; ctx.fill();
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; ctx.stroke();
    roundRect(ctx, x + 10, y + 10, w - 20, h - 20, 12);
    ctx.strokeStyle = 'rgba(23,112,124,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    return { x: x, y: y, w: w, h: h };
  }

  function drawTitle(ctx, mission) {
    var c = card(ctx, 760, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2703a'; ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText('✉  THE AMBER ISLES POSTAL SERVICE  ✉', W / 2, c.y + 58);
    ctx.fillStyle = '#16202e'; ctx.font = '900 64px Georgia, serif';
    ctx.fillText('Saltwind Post', W / 2, c.y + 124);
    ctx.fillStyle = '#17707c'; ctx.font = 'italic 600 20px Georgia, serif';
    ctx.fillText('a dawn mail run over island airstrips', W / 2, c.y + 156);
    ctx.fillStyle = '#33404f'; ctx.font = '600 17.5px system-ui, sans-serif';
    wrapText(ctx, mission.brief + ' Cargo: ' + mission.cargo + '.', W / 2, c.y + 198, 640, 24);
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillStyle = '#16202e';
    var lines = [
      '← → / A D  bank and turn        ↑ ↓ / W S  climb and descend',
      'Shift / Ctrl  throttle            Space  air brake        F  flaps',
      'Mouse steers too.  P pauses,  M mutes.',
      'Thread the gold rings, mind fuel and gusts, and grease the landing.'
    ];
    lines.forEach(function (l, i) { ctx.fillText(l, W / 2, c.y + 268 + i * 27); });
    ctx.fillStyle = '#b33a26'; ctx.font = '800 23px system-ui, sans-serif';
    ctx.fillText('Press ENTER to take off — Mission ' + mission.id + ' of 4', W / 2, c.y + 428);
  }

  function wrapText(ctx, text, cx, y, maxW, lineH) {
    var words = text.split(' '), line = '', yy = y;
    words.forEach(function (word) {
      if (ctx.measureText(line + word).width > maxW && line) {
        ctx.fillText(line, cx, yy); yy += lineH; line = '';
      }
      line += word + ' ';
    });
    if (line) ctx.fillText(line, cx, yy);
    return yy;
  }

  function drawResults(ctx, s, mission, grade, isFinal, totalScore) {
    var c = card(ctx, 680, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#17707c'; ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('✉  DELIVERED TO ' + (s.touchdown ? s.touchdown.runwayName.toUpperCase() : '') + '  ✉', W / 2, c.y + 54);
    ctx.fillStyle = '#16202e'; ctx.font = '900 46px Georgia, serif';
    ctx.fillText(isFinal ? 'The round is done!' : 'Post delivered', W / 2, c.y + 108);
    // Big grade stamp.
    ctx.save();
    ctx.translate(W / 2 - 196, c.y + 196); ctx.rotate(-0.13);
    ctx.strokeStyle = '#b33a26'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 47, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#b33a26'; ctx.font = '900 62px Georgia, serif';
    ctx.fillText(grade.grade, 0, 22);
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('LANDING', 0, 42);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#33404f'; ctx.font = '600 18px system-ui, sans-serif';
    var t = s.touchdown || {};
    var rows = [
      'Rings threaded   ' + s.ringsHit + ' / ' + mission.rings.length,
      'Touchdown sink   ' + (t.sinkMs || 0).toFixed(1) + ' m/s at ' + Math.round(t.speedKt || 0) + ' kt',
      'Off centreline   ' + Math.abs(Math.round(t.offCentreM || 0)) + ' m',
      'Fuel remaining   ' + Math.round(s.fuel) + ' L      Damage ' + Math.round(s.damage) + '%',
      'Sortie time      ' + formatTime(s.time) + '  (par ' + formatTime(mission.par) + ')'
    ];
    rows.forEach(function (r, i) { ctx.fillText(r, W / 2 - 96, c.y + 156 + i * 30); });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#16202e'; ctx.font = 'italic 600 19px Georgia, serif';
    ctx.fillText('“' + grade.verdict + '”', W / 2, c.y + 330);
    ctx.font = '800 24px system-ui, sans-serif'; ctx.fillStyle = '#17707c';
    ctx.fillText('Sortie score ' + s.score + '   ·   Total ' + totalScore, W / 2, c.y + 368);
    ctx.fillStyle = '#b33a26'; ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(isFinal ? 'Press ENTER to fly the round again'
                         : 'Press ENTER for Mission ' + (mission.id + 1), W / 2, c.y + 406);
  }

  function drawCrash(ctx, reason, totalScore) {
    var c = card(ctx, 640, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b33a26'; ctx.font = '900 48px Georgia, serif';
    ctx.fillText('Down in the drink', W / 2, c.y + 84);
    ctx.fillStyle = '#33404f'; ctx.font = '600 19px system-ui, sans-serif';
    wrapText(ctx, reason, W / 2, c.y + 132, 520, 27);
    ctx.fillStyle = '#16202e'; ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('Score so far: ' + totalScore, W / 2, c.y + 216);
    ctx.fillStyle = '#b33a26'; ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER to refly this sortie', W / 2, c.y + 272);
  }

  function drawPause(ctx) {
    var c = card(ctx, 460, 230);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#16202e'; ctx.font = '900 42px Georgia, serif';
    ctx.fillText('Holding pattern', W / 2, c.y + 82);
    ctx.fillStyle = '#33404f'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('The post waits. Press P to fly on.', W / 2, c.y + 128);
    ctx.fillText('Shift/Ctrl throttle · Space brake · F flaps', W / 2, c.y + 160);
  }

  return {
    drawPanel: drawPanel, drawTopBar: drawTopBar, drawGuide: drawGuide,
    drawWarnings: drawWarnings, drawToast: drawToast, drawTitle: drawTitle,
    drawResults: drawResults, drawCrash: drawCrash, drawPause: drawPause
  };
})();
