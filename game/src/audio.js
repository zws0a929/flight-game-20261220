// WebAudio engine hum, wind rush and event chimes. Nothing sounds until
// the pilot first touches a key or the mouse (browser autoplay rules),
// and M mutes the lot. All tones are oscillators — no audio files.
'use strict';
SW.audio = (function () {
  var ctx = null, engine = null, engineGain = null, windGain = null;
  var muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engine.start();
    // Filtered noise for slipstream, louder as speed builds.
    var len = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    var band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band); band.connect(windGain); windGain.connect(ctx.destination);
    noise.start();
  }

  function update(state) {
    if (!ctx || muted) return;
    var t = ctx.currentTime;
    engine.frequency.setTargetAtTime(52 + state.throttle * 88 + state.speedKt * 0.12, t, 0.08);
    engineGain.gain.setTargetAtTime(state.fuel > 0 ? 0.028 + state.throttle * 0.05 : 0.004, t, 0.1);
    windGain.gain.setTargetAtTime(SW.clamp((state.speedKt - 55) / 140, 0, 1) * 0.05, t, 0.15);
  }

  function chime(freqs, stepMs, gain) {
    if (!ctx || muted) return;
    freqs.forEach(function (f, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      var t0 = ctx.currentTime + i * stepMs / 1000;
      g.gain.setValueAtTime(gain || 0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.45);
    });
  }

  return {
    ensure: ensure, update: update,
    ring: function () { chime([880, 1318], 90); },
    touchdown: function () { chime([196, 147], 120, 0.12); },
    fanfare: function () { chime([523, 659, 784, 1046], 130, 0.1); },
    crash: function () { chime([110, 82, 55], 160, 0.14); },
    toggleMute: function () {
      muted = !muted;
      if (ctx && muted) { engineGain.gain.value = 0; windGain.gain.value = 0; }
      return muted;
    },
    isMuted: function () { return muted; }
  };
})();
