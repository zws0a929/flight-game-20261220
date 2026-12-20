// Keyboard + mouse steering. Exposes a smoothed control state the
// physics step reads: pitch, roll, throttleDelta, brake, flap toggle.
'use strict';
SW.input = (function () {
  var keys = {};
  var mouse = { x: 0, y: 0, active: false };
  var pressed = {};   // one-shot keys, cleared by the main loop each frame

  var GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight',
    'ControlLeft', 'ControlRight', 'KeyF', 'KeyP', 'KeyM', 'Enter'];

  window.addEventListener('keydown', function (e) {
    if (GAME_KEYS.indexOf(e.code) >= 0) e.preventDefault();
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true;
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; mouse.active = false; });

  function bindMouse(canvas) {
    canvas.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      mouse.active = true;
    });
    canvas.addEventListener('mouseleave', function () { mouse.active = false; });
    canvas.addEventListener('mousedown', function () { pressed.MouseDown = true; });
  }

  function axis(neg, pos) { return (keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0); }

  // Returns this frame's pilot intent; keyboard wins, mouse fills the gaps.
  function read() {
    var roll = axis('ArrowLeft', 'ArrowRight') + axis('KeyA', 'KeyD');
    var pitch = axis('ArrowDown', 'ArrowUp') + axis('KeyS', 'KeyW');
    // Note: ArrowUp/W push the nose down like a real stick pulled toward
    // you is climb — we use the friendly arcade mapping: Up = climb.
    if (roll === 0 && mouse.active) roll = SW.clamp(mouse.x * 1.6, -1, 1);
    if (pitch === 0 && mouse.active) pitch = SW.clamp(-mouse.y * 1.4, -1, 1);
    var throttle = 0;
    if (keys.ShiftLeft || keys.ShiftRight || keys.Equal) throttle += 1;
    if (keys.ControlLeft || keys.ControlRight || keys.Minus) throttle -= 1;
    return {
      roll: SW.clamp(roll, -1, 1),
      pitch: SW.clamp(pitch, -1, 1),
      throttle: throttle,
      brake: !!keys.Space,
      flapPressed: !!pressed.KeyF,
      pausePressed: !!pressed.KeyP || !!pressed.Escape,
      mutePressed: !!pressed.KeyM,
      confirmPressed: !!pressed.Enter || !!pressed.Space || !!pressed.MouseDown
    };
  }

  function endFrame() { pressed = {}; }
  return { bindMouse: bindMouse, read: read, endFrame: endFrame };
})();
