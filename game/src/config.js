// Saltwind Post — shared constants, palette and small math helpers.
// Every other module hangs its public surface off the single SW namespace.
'use strict';
var SW = window.SW = window.SW || {};

SW.VIEW_W = 1280;
SW.VIEW_H = 720;
SW.FOCAL = 760;              // pinhole focal length in pixels
SW.NEAR = 26;                // metres; ground nearer than this is clipped
SW.FAR = 3400;               // metres; terrain draw distance
SW.CELL = 72;                // terrain mesh cell size in metres

// Flight model tuning (metres, seconds, knots on the dials).
SW.PLANE = {
  stallKt: 46,               // below this the wing stops holding her up
  cruiseKt: 118,
  maxKt: 172,
  climbMs: 11.5,             // best climb rate at full throttle
  sinkMs: 2.6,               // glide sink at cruise
  turnRate: 0.62,            // rad/s at full bank, scaled by speed
  fuelBurn: 0.55,            // litres/s at full throttle
  tankLitres: 120
};

// Dawn-over-the-isles palette. Mission 3 shifts the sky toward dusk.
SW.PAL = {
  skyTop: '#2c4a7c', skyMid: '#7fa8c9', skyLow: '#f6c177', sun: '#fff3c4',
  duskTop: '#1d2447', duskMid: '#5a4a7a', duskLow: '#e2703a',
  seaDeep: '#17557a', seaShallow: '#2e8aa8', foam: '#cfeef2',
  sand: '#e8cf9a', fieldA: '#7fae4c', fieldB: '#a9bf57', meadow: '#5d9c52',
  forest: '#2f6b3e', scrub: '#8a9a5b', rock: '#8d8578', peak: '#e9e4da',
  runway: '#3c4148', runwayEdge: '#f2ead2', town: '#c96f4a', roof: '#a34a38',
  ring: '#ffd34d', ringNext: '#ff9d2e', ink: '#16202e', paper: '#fdf6e3'
};

SW.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
SW.lerp = function (a, b, t) { return a + (b - a) * t; };
SW.wrapAngle = function (a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
SW.headingDeg = function (rad) {
  var d = Math.round(rad * 180 / Math.PI) % 360;
  return d < 0 ? d + 360 : d;
};
SW.pad3 = function (n) { return ('00' + Math.round(n)).slice(-3); };
// Deterministic 2D hash so fields, trees and rooftops never shimmer.
SW.hash2 = function (x, y) {
  var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
SW.mix = function (hexA, hexB, t) {
  var a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  var r = Math.round(SW.lerp(a >> 16, b >> 16, t));
  var g = Math.round(SW.lerp((a >> 8) & 255, (b >> 8) & 255, t));
  var bl = Math.round(SW.lerp(a & 255, b & 255, t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
};
