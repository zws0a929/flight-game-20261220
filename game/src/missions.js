// The morning's mail round: four sorties of rising difficulty. Each is a
// chain of glowing guide rings ending in a graded landing on a named strip.
// Ring positions are metres (x east, y north) with altitude above sea level.
'use strict';
SW.missions = [
  {
    id: 1, title: 'First Post to Gull Rock',
    brief: 'Thread 3 guide rings north-east, then land on Gull Rock 09.',
    cargo: '12 letters, one birthday cake',
    start: { x: 0, y: -1500, alt: 330, heading: 0.32, speedKt: 112 },
    rings: [
      { x: -150, y: 350, alt: 340 }, { x: 950, y: 1900, alt: 420 },
      { x: 2250, y: 3000, alt: 300 }
    ],
    landAt: 1, fuel: 96, windKt: 4, windFrom: 300, dusk: 0, par: 240
  },
  {
    id: 2, title: 'Tern Holm Medicine Run',
    brief: 'Four rings west over the strait. Mind the Needles, land Tern Holm 18.',
    cargo: 'insulin, bandages, a very calm cat',
    start: { x: 300, y: -900, alt: 380, heading: -0.5, speedKt: 116 },
    rings: [
      { x: -900, y: 300, alt: 430 }, { x: -2100, y: 1150, alt: 520 },
      { x: -2900, y: 2050, alt: 380 }, { x: -3200, y: 3050, alt: 260 }
    ],
    landAt: 3, fuel: 88, windKt: 9, windFrom: 250, dusk: 0.25, par: 320
  },
  {
    id: 3, title: 'Amber Cay at Dusk',
    brief: 'Long haul north as the light fails. Five rings, tight fuel, land Amber Cay 27.',
    cargo: 'wedding rings, harbour charts, rum (medicinal)',
    start: { x: 2600, y: 2400, alt: 420, heading: -0.35, speedKt: 120 },
    rings: [
      { x: 2050, y: 3950, alt: 500 }, { x: 1350, y: 5100, alt: 560 },
      { x: 1750, y: 6050, alt: 430 }, { x: 2450, y: 6650, alt: 300 },
      { x: 2250, y: 6650, alt: 190 }
    ],
    landAt: 2, fuel: 74, windKt: 13, windFrom: 90, dusk: 0.85, par: 420
  },
  {
    id: 4, title: 'Home Before the Squall',
    brief: 'Gusts off the sea and a crosswind at Port Saffron. Bring her home to 36.',
    cargo: 'the whole island\'s post, one soggy umbrella',
    start: { x: 1500, y: 5600, alt: 460, heading: 3.0, speedKt: 122 },
    rings: [
      { x: 900, y: 4200, alt: 520 }, { x: 350, y: 2800, alt: 470 },
      { x: -150, y: 1500, alt: 360 }, { x: 0, y: 750, alt: 210 }
    ],
    landAt: 0, fuel: 82, windKt: 18, windFrom: 270, dusk: 0.45, par: 400
  }
];

// Score a touchdown: sink rate, speed, centreline and heading alignment
// each cost points; the letter grade is what the harbourmaster writes down.
SW.gradeLanding = function (touch) {
  var score = 1000;
  score -= Math.max(0, touch.sinkMs - 0.8) * 190;
  score -= Math.max(0, touch.speedKt - 62) * 14;
  score -= Math.abs(touch.offCentreM) * 7;
  score -= Math.abs(touch.headingErrDeg) * 9;
  if (!touch.onRunway) score -= 420;
  score = Math.max(0, Math.round(score));
  var grade = score >= 880 ? 'S' : score >= 720 ? 'A' : score >= 540 ? 'B'
            : score >= 340 ? 'C' : 'D';
  var verdict = {
    S: 'Feather. The cake never even slid.',
    A: 'A landing to write home about.',
    B: 'Firm, honest, all cargo intact.',
    C: 'The cat has filed a complaint.',
    D: 'Any landing you walk away from…'
  }[grade];
  return { score: score, grade: grade, verdict: verdict };
};
