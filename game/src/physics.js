// Flight model: throttle and pitch trade speed for height, bank turns the
// nose, wind drifts the track, fuel and damage turn a sortie into choices.
// Pure state stepping — rendering and sound only read the result.
'use strict';
SW.physics = (function () {
  var KT = 0.514444; // knots to m/s

  function newFlight(mission) {
    return {
      x: mission.start.x, y: mission.start.y, alt: mission.start.alt,
      heading: mission.start.heading, speedKt: mission.start.speedKt,
      vspeed: 0, throttle: 0.62, fuel: mission.fuel, damage: 0,
      rollVis: 0, pitchVis: 0, flaps: false, onGround: false,
      ringIndex: 0, ringsHit: 0, score: 0, time: 0,
      gust: 0, stalled: false, finished: null, touchdown: null,
      propPhase: 0, shake: 0
    };
  }

  function windVector(mission, t) {
    var from = mission.windFrom * Math.PI / 180;
    var gustKt = Math.sin(t * 0.7) * 0.35 + Math.sin(t * 1.9 + 2) * 0.2;
    var kt = mission.windKt * (1 + Math.max(0, gustKt));
    // Wind blows FROM windFrom, so it pushes the aeroplane the other way.
    return { x: -Math.sin(from) * kt * KT, y: -Math.cos(from) * kt * KT, kt: kt };
  }

  function step(s, mission, ctl, dt) {
    var events = [];
    if (s.finished) return events;
    s.time += dt;
    s.propPhase += dt * (6 + s.throttle * 46);

    // Throttle lever and fuel burn; an empty tank is a glider with opinions.
    s.throttle = SW.clamp(s.throttle + ctl.throttle * dt * 0.55, 0, 1);
    if (ctl.flapPressed && !s.onGround) {
      s.flaps = !s.flaps;
      events.push({ type: 'flaps', down: s.flaps });
    }
    if (s.fuel > 0) s.fuel = Math.max(0, s.fuel - SW.PLANE.fuelBurn * s.throttle * dt);
    var power = s.fuel > 0 ? s.throttle : 0;

    var wind = windVector(mission, s.time);
    s.gust = wind.kt - mission.windKt;
    s.shake = Math.max(0, s.shake - dt * 2.2) + Math.abs(s.gust) * dt * 0.05;

    if (s.onGround) return rollout(s, mission, ctl, dt, events);

    // Bank into the turn; turn rate fades when slow, bites when fast.
    var targetRoll = ctl.roll * 0.85;
    s.rollVis += (targetRoll - s.rollVis) * Math.min(1, dt * 5);
    var authority = SW.clamp(s.speedKt / SW.PLANE.cruiseKt, 0.35, 1.25);
    s.heading = SW.wrapAngle(s.heading + Math.sin(s.rollVis) * SW.PLANE.turnRate * authority * dt);

    // Pitch trades airspeed for climb. Flaps lower the stall, add drag.
    var stallKt = SW.PLANE.stallKt - (s.flaps ? 9 : 0);
    s.stalled = s.speedKt < stallKt;
    var climbWish = ctl.pitch * SW.PLANE.climbMs * (0.35 + power * 0.85);
    var energy = (power - 0.45) * 16 - ctl.pitch * 13 - (s.flaps ? 4.5 : 0)
               - (ctl.brake ? 15 : 0) - Math.abs(s.rollVis) * 3.2;
    s.speedKt = SW.clamp(s.speedKt + energy * dt, 24, SW.PLANE.maxKt + 26);
    var lift = SW.clamp((s.speedKt - stallKt) / 26, 0, 1);
    var sink = SW.PLANE.sinkMs * (1.6 - lift) + (s.flaps ? 0.4 : 0);
    s.vspeed += ((climbWish * lift - sink + (power - 0.5) * 2.4) - s.vspeed) * Math.min(1, dt * 2.6);
    if (s.stalled) { s.vspeed -= dt * 9; s.shake += dt * 0.7; }
    s.pitchVis += ((ctl.pitch * 0.34 + s.vspeed * 0.012) - s.pitchVis) * Math.min(1, dt * 4);
    if (s.speedKt > SW.PLANE.maxKt) { // overspeed shudder hurts the airframe
      s.damage = Math.min(100, s.damage + dt * 2.4);
      s.shake += dt * 0.5;
    }

    var v = s.speedKt * KT;
    s.x += (Math.sin(s.heading) * v + wind.x) * dt;
    s.y += (Math.cos(s.heading) * v + wind.y) * dt;
    s.alt += s.vspeed * dt;
    if (s.alt > 1500) { s.alt = 1500; s.vspeed = Math.min(s.vspeed, 0); }

    checkRings(s, mission, events);
    checkGround(s, mission, events);
    if (s.damage >= 100 && !s.finished) {
      s.finished = 'crash';
      events.push({ type: 'crash', reason: 'The airframe gave up before the post did.' });
    }
    return events;
  }

  function checkRings(s, mission, events) {
    var ring = mission.rings[s.ringIndex];
    if (!ring) return;
    var dx = s.x - ring.x, dy = s.y - ring.y, dz = s.alt - ring.alt;
    if (dx * dx + dy * dy + dz * dz < 95 * 95) {
      s.ringIndex++; s.ringsHit++;
      var bonus = 250 + Math.round(Math.max(0, 95 - Math.sqrt(dx * dx + dy * dy + dz * dz)) * 2);
      s.score += bonus;
      events.push({ type: 'ring', bonus: bonus, left: mission.rings.length - s.ringIndex });
    }
  }

  function checkGround(s, mission, events) {
    var ground = SW.world.heightAt(s.x, s.y);
    if (s.alt > ground + 2.2) return;
    var hit = SW.world.runwayAt(s.x, s.y);
    var sink = -s.vspeed;
    var headingErr = hit ? Math.abs(SW.wrapAngle(s.heading - hit.runway.heading)) * 180 / Math.PI : 90;
    if (headingErr > 90) headingErr = 180 - headingErr; // either direction counts
    var gentle = sink < 5.6 && s.speedKt < 108 && Math.abs(s.rollVis) < 0.42;
    if (hit && gentle) {
      s.onGround = true;
      s.alt = hit.runway.elev + 2.2;
      s.touchdown = {
        sinkMs: Math.max(0, sink), speedKt: s.speedKt,
        offCentreM: hit.v, headingErrDeg: headingErr, onRunway: true,
        runwayName: hit.runway.name
      };
      s.damage = Math.min(100, s.damage + Math.max(0, sink - 2.4) * 7);
      events.push({ type: 'touchdown', touch: s.touchdown });
    } else if (!hit && ground > 1 && sink < 2.2 && s.speedKt < 66 && Math.abs(s.rollVis) < 0.3) {
      s.onGround = true; // a meadow arrival: survivable, expensive
      s.alt = ground + 2.2;
      s.touchdown = {
        sinkMs: Math.max(0, sink), speedKt: s.speedKt, offCentreM: 40,
        headingErrDeg: 25, onRunway: false, runwayName: 'a field, roughly'
      };
      s.damage = Math.min(100, s.damage + 34);
      events.push({ type: 'touchdown', touch: s.touchdown });
    } else {
      s.finished = 'crash';
      s.alt = Math.max(ground + 1, 1);
      var reason = ground <= 1 ? 'Ditched in the strait. The post is soggy.'
        : hit ? 'Came in too hot and too steep for the strip.'
        : 'Flew into the island. The island won.';
      events.push({ type: 'crash', reason: reason });
    }
  }

  function rollout(s, mission, ctl, dt, events) {
    var decel = ctl.brake ? 26 : 7.5;
    s.speedKt = Math.max(0, s.speedKt - decel * dt);
    s.heading = SW.wrapAngle(s.heading + ctl.roll * dt * 0.22 * SW.clamp(s.speedKt / 40, 0, 1));
    s.rollVis *= Math.max(0, 1 - dt * 4);
    s.pitchVis *= Math.max(0, 1 - dt * 4);
    s.vspeed = 0;
    var v = s.speedKt * KT;
    s.x += Math.sin(s.heading) * v * dt;
    s.y += Math.cos(s.heading) * v * dt;
    var hit = SW.world.runwayAt(s.x, s.y);
    s.alt = (hit ? hit.runway.elev : SW.world.heightAt(s.x, s.y)) + 2.2;
    if (s.speedKt < 7 && !s.finished) {
      s.finished = 'landed';
      events.push({ type: 'stopped', touch: s.touchdown });
    }
    return events;
  }

  // Bearing/distance to the current objective, for the HUD guide arrow.
  function objective(s, mission) {
    var ring = mission.rings[s.ringIndex];
    if (ring) return { x: ring.x, y: ring.y, alt: ring.alt, label: 'RING ' + (s.ringIndex + 1) };
    var rw = SW.world.RUNWAYS[mission.landAt];
    return { x: rw.x, y: rw.y, alt: rw.elev, label: rw.name.toUpperCase() };
  }

  return { newFlight: newFlight, step: step, objective: objective, windVector: windVector };
})();
