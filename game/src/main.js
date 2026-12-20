// Saltwind Post — game flow. Owns the mission sequence, the frame loop,
// event toasts and scoring; delegates flying to physics, drawing to
// render + hud, and noise to audio. ?shot=1..4 freezes four staged
// scenes so the entry screenshots are real renders of this same code.
'use strict';
(function () {
  var canvas = document.getElementById('sky');
  var ctx = canvas.getContext('2d');
  SW.input.bindMouse(canvas);

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / SW.VIEW_W, window.innerHeight / SW.VIEW_H);
    canvas.style.width = Math.floor(SW.VIEW_W * scale) + 'px';
    canvas.style.height = Math.floor(SW.VIEW_H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  var game = {
    mode: 'title',            // title | flying | paused | results | crash
    missionIndex: 0,
    totalScore: 0,
    scoreAtMissionStart: 0,
    state: null,
    grade: null,
    crashReason: '',
    toast: null,
    clock: 0
  };

  function mission() { return SW.missions[game.missionIndex]; }

  function startMission(index) {
    game.missionIndex = index;
    game.scoreAtMissionStart = game.totalScore;
    game.state = SW.physics.newFlight(mission());
    game.grade = null;
    game.mode = 'flying';
    toast('Mission ' + mission().id + ': ' + mission().title, '#fff6dd', 3.2);
  }

  function toast(text, colour, seconds) {
    game.toast = { text: text, colour: colour, until: game.clock + (seconds || 2.4) };
  }

  function handleEvents(events) {
    events.forEach(function (ev) {
      var s = game.state;
      if (ev.type === 'ring') {
        SW.audio.ring();
        toast(ev.left > 0
          ? '✉ Ring threaded! +' + ev.bonus + ' — ' + ev.left + ' to go'
          : '✉ Last ring! +' + ev.bonus + ' — now land her', '#ffd34d');
      } else if (ev.type === 'flaps') {
        toast(ev.down ? 'Flaps down — slower, draggier, kinder' : 'Flaps up', '#cfe8f2', 1.6);
      } else if (ev.type === 'touchdown') {
        SW.audio.touchdown();
        toast(ev.touch.onRunway ? 'Touchdown on ' + ev.touch.runwayName + ' — brake with Space'
                                : 'Down in a field. The farmer waves, slowly.', '#fff6dd', 3);
      } else if (ev.type === 'stopped') {
        game.grade = SW.gradeLanding(ev.touch);
        var fuelBonus = Math.round(s.fuel) * 3;
        var timeBonus = Math.max(0, Math.round((mission().par - s.time) * 2));
        s.score += game.grade.score + fuelBonus + timeBonus;
        game.totalScore = game.scoreAtMissionStart + s.score;
        game.mode = 'results';
        SW.audio.fanfare();
      } else if (ev.type === 'crash') {
        game.crashReason = ev.reason;
        game.totalScore = game.scoreAtMissionStart + s.score;
        game.mode = 'crash';
        SW.audio.crash();
      }
    });
  }

  function update(dt) {
    var ctl = SW.input.read();
    if (ctl.mutePressed) toast(SW.audio.toggleMute() ? 'Sound off' : 'Sound on', '#cfe8f2', 1.4);
    if (game.mode === 'title') {
      if (ctl.confirmPressed) { SW.audio.ensure(); startMission(0); }
      return;
    }
    if (game.mode === 'results') {
      if (ctl.confirmPressed) {
        if (game.missionIndex >= SW.missions.length - 1) {
          game.totalScore = 0; startMission(0);
        } else startMission(game.missionIndex + 1);
      }
      return;
    }
    if (game.mode === 'crash') {
      if (ctl.confirmPressed) {
        game.totalScore = game.scoreAtMissionStart;
        startMission(game.missionIndex);
      }
      return;
    }
    if (ctl.pausePressed) {
      game.mode = game.mode === 'paused' ? 'flying' : 'paused';
      return;
    }
    if (game.mode === 'paused') return;
    SW.audio.ensure();
    var events = SW.physics.step(game.state, mission(), ctl, dt);
    handleEvents(events);
    SW.audio.update(game.state);
    game.lastRoll = ctl.roll;
  }

  function draw() {
    var s = game.state, m = mission();
    SW.render.draw(ctx, s, m, game.lastRoll || 0, game.clock);
    SW.hud.drawTopBar(ctx, s, m, game.scoreAtMissionStart);
    SW.hud.drawGuide(ctx, s, m, game.clock);
    SW.hud.drawWarnings(ctx, s, game.clock);
    SW.hud.drawToast(ctx, game.toast, game.clock);
    SW.hud.drawPanel(ctx, s, m);
    if (game.mode === 'title') SW.hud.drawTitle(ctx, m);
    else if (game.mode === 'paused') SW.hud.drawPause(ctx);
    else if (game.mode === 'results') {
      SW.hud.drawResults(ctx, s, m, game.grade,
        game.missionIndex >= SW.missions.length - 1, game.totalScore);
    } else if (game.mode === 'crash') SW.hud.drawCrash(ctx, game.crashReason, game.totalScore);
  }

  // ---- staged scenes for screenshots (deterministic, physics frozen) ----
  function stageShot(n) {
    game.totalScore = 0; game.scoreAtMissionStart = 0; game.mode = 'flying';
    if (n === 1) { // dawn chase view, first mail ring over the coast
      game.missionIndex = 0;
      var s1 = game.state = SW.physics.newFlight(mission());
      var ring = mission().rings[0];
      s1.x = ring.x - 170; s1.y = ring.y - 470; s1.alt = ring.alt - 72;
      s1.heading = Math.atan2(ring.x - s1.x, ring.y - s1.y);
      s1.speedKt = 119; s1.throttle = 0.78; s1.rollVis = 0.14; s1.fuel = 91;
      s1.pitchVis = -0.11; s1.vspeed = 3.1;
      s1.time = 52; game.clock = 52.2;
    } else if (n === 2) { // low final approach, runway and threshold ahead
      game.missionIndex = 0;
      var s2 = game.state = SW.physics.newFlight(mission());
      var rw = SW.world.RUNWAYS[1];
      s2.x = rw.x - rw.len / 2 - 470; s2.y = rw.y - 150;
      s2.alt = rw.elev + 72; s2.heading = rw.heading - 0.10;
      s2.rollVis = 0.18;
      s2.speedKt = 76; s2.throttle = 0.34; s2.flaps = true;
      s2.ringIndex = 3; s2.ringsHit = 3; s2.score = 845; s2.fuel = 63;
      s2.vspeed = -2.1; s2.pitchVis = -0.05;
      s2.time = 181; game.clock = 181.5;
      toast('Final — Gull Rock 09, flaps down', '#fff6dd', 99);
    } else if (n === 3) { // dusk bank toward a ring, panel lit, gusts up
      game.missionIndex = 2;
      var s3 = game.state = SW.physics.newFlight(mission());
      var r3 = mission().rings[2];
      s3.x = r3.x - 520; s3.y = r3.y - 880; s3.alt = r3.alt + 34;
      s3.heading = Math.atan2(r3.x - s3.x, r3.y - s3.y) - 0.22;
      s3.speedKt = 126; s3.throttle = 0.8; s3.rollVis = -0.52;
      s3.ringIndex = 2; s3.ringsHit = 2; s3.score = 690; s3.fuel = 41;
      game.scoreAtMissionStart = 2875;
      s3.time = 264; game.clock = 264.7;
      toast('✉ Ring threaded! +318 — 3 to go', '#ffd34d', 99);
    } else { // results card over the strip she just greased onto
      game.missionIndex = 0;
      var s4 = game.state = SW.physics.newFlight(mission());
      var rw4 = SW.world.RUNWAYS[1];
      s4.x = rw4.x - 240; s4.y = rw4.y; s4.alt = rw4.elev + 2.2;
      s4.heading = rw4.heading; s4.speedKt = 0; s4.throttle = 0;
      s4.onGround = true; s4.flaps = true;
      s4.ringIndex = 3; s4.ringsHit = 3; s4.fuel = 58; s4.time = 196;
      s4.touchdown = { sinkMs: 1.1, speedKt: 64, offCentreM: 4,
                       headingErrDeg: 2, onRunway: true, runwayName: rw4.name };
      game.grade = SW.gradeLanding(s4.touchdown);
      s4.score = 845 + game.grade.score + 174 + 88;
      game.totalScore = s4.score;
      game.mode = 'results';
      game.clock = 196.4;
    }
  }

  var shotParam = /[?&]shot=([1-4])/.exec(window.location.search);
  if (shotParam) {
    stageShot(parseInt(shotParam[1], 10));
  } else {
    game.state = SW.physics.newFlight(mission());
    var r0 = mission().rings[0];
    game.state.x = r0.x - 900; game.state.y = r0.y - 1250;
    game.state.alt = r0.alt + 40;
    game.state.heading = Math.atan2(r0.x - game.state.x, r0.y - game.state.y);
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shotParam) {
      game.clock += dt;
      update(dt);
    }
    draw();
    SW.input.endFrame();
    window.__saltwindReady = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
