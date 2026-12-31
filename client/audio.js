// Every sound is made here with WebAudio. Nothing is downloaded.
import { settings } from './settings.js';
import { height, CAMPFIRE } from '../shared/map.js';
import { dayPhase, isRaining } from '../shared/clock.js';

const hz = (semi) => 261.63 * 2 ** (semi / 12);
// three octaves of a major pentatonic: any notes played together agree
const PENTA = [0, 2, 4, 7, 9];
const scale = (n) => hz(PENTA[n % 5] + 12 * Math.floor(n / 5) - 12);

export function createAudio() {
  let ac, sfx, music, amb, noiseBuffer, loops, nextMusic = 0, nextChirp = 0;
  const strings = new Map();

  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    sfx = ac.createGain(); music = ac.createGain(); amb = ac.createGain();
    for (const g of [sfx, music, amb]) g.connect(ac.destination);
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loops = {
      sea: loop('lowpass', 420, 0.5),
      rain: loop('highpass', 1800, 0.3),
      fire: loop('bandpass', 900, 0.8),
    };
    volumes();
  }
  function volumes() {
    if (!ac) return;
    sfx.gain.value = settings.sfx;
    amb.gain.value = settings.sfx * 0.6;
    music.gain.value = settings.music * 0.5;
  }
  settings.onChange(volumes);
  for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, unlock, { capture: true });

  const env = (bus, t, dur, vol, attack = 0.004) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus);
    return g;
  };
  function tone(f, { at = 0, dur = 0.15, vol = 0.2, type = 'triangle', slide, bus = sfx, attack } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    o.connect(env(bus, t, dur, vol, attack));
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise({ at = 0, dur = 0.08, vol = 0.2, filter = 'lowpass', f = 2000, q = 1, bus = sfx } = {}) {
    const t = ac.currentTime + at, src = ac.createBufferSource(), flt = ac.createBiquadFilter();
    src.buffer = noiseBuffer;
    flt.type = filter;
    flt.frequency.value = f;
    flt.Q.value = q;
    src.connect(flt).connect(env(bus, t, dur, vol));
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }
  function loop(filter, f, q) {
    const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuffer;
    src.loop = true;
    flt.type = filter;
    flt.frequency.value = f;
    flt.Q.value = q;
    g.gain.value = 0;
    src.connect(flt).connect(g).connect(amb);
    src.start(0, Math.random());
    return g.gain;
  }
  // Karplus-Strong: a burst of noise going round a short delay line sounds like a plucked string.
  function string(f) {
    if (strings.has(f)) return strings.get(f);
    const rate = ac.sampleRate, buf = ac.createBuffer(1, rate * 1.6, rate), d = buf.getChannelData(0);
    const n = Math.round(rate / f);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      if (i < n) { last = (Math.random() * 2 - 1 + last) / 2; d[i] = last; }
      else d[i] = 0.4985 * (d[i - n] + d[i - n + 1]);
    }
    strings.set(f, buf);
    return buf;
  }
  function pluck(f, vol, bus, at = 0) {
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + at;
    src.buffer = string(f);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
    src.connect(g).connect(bus);
    src.start(t);
  }
  const run = (notes, step, opts) => notes.forEach((n, i) => tone(hz(n), { at: i * step, ...opts }));

  const SOUNDS = {
    tap: () => tone(620, { dur: 0.06, vol: 0.12 }),
    open: () => { noise({ dur: 0.12, f: 1400, vol: 0.12 }); tone(330, { dur: 0.1, vol: 0.08, slide: 440 }); },
    close: () => { noise({ dur: 0.09, f: 900, vol: 0.1 }); tone(440, { dur: 0.09, vol: 0.06, slide: 300 }); },
    buy: () => run([7, 12, 16], 0.07, { dur: 0.2, vol: 0.16 }),
    coin: () => run([19, 24], 0.06, { dur: 0.16, vol: 0.1, type: 'square' }),
    page: () => noise({ dur: 0.18, filter: 'bandpass', f: 3200, q: 0.6, vol: 0.12 }),
    piece: () => { tone(180, { dur: 0.07, vol: 0.3, slide: 110 }); noise({ dur: 0.03, f: 1200, vol: 0.14 }); },
    capture: () => { tone(150, { dur: 0.1, vol: 0.35, slide: 70 }); noise({ dur: 0.09, f: 2600, vol: 0.2 }); },
    check: () => run([12, 18], 0.08, { dur: 0.18, vol: 0.16, type: 'square' }),
    good: () => run([12, 19], 0.06, { dur: 0.14, vol: 0.14 }),
    bad: () => run([-5, -10], 0.1, { dur: 0.2, vol: 0.14, type: 'sine' }),
    catch: () => run([0, 4, 7, 12], 0.075, { dur: 0.3, vol: 0.18 }),
    rare: () => run([0, 4, 7, 12, 16, 19], 0.07, { dur: 0.4, vol: 0.17 }),
    legendary: () => { run([0, 7, 12, 16, 19, 24, 28], 0.09, { dur: 0.8, vol: 0.15 }); run([-12, -5, 0], 0.001, { dur: 1.6, vol: 0.1, type: 'sine' }); },
    splash: () => { noise({ dur: 0.35, f: 1100, vol: 0.22 }); noise({ at: 0.05, dur: 0.2, filter: 'highpass', f: 2500, vol: 0.08 }); },
    cast: () => { noise({ dur: 0.25, filter: 'bandpass', f: 1800, q: 2, vol: 0.14 }); tone(260, { at: 0.22, dur: 0.12, vol: 0.14, slide: 120 }); },
    bite: () => { tone(500, { dur: 0.09, vol: 0.3, slide: 900, type: 'sine' }); tone(500, { at: 0.11, dur: 0.12, vol: 0.3, slide: 1100, type: 'sine' }); noise({ dur: 0.2, f: 900, vol: 0.14 }); },
    key: () => { noise({ dur: 0.045, f: 750, vol: 0.2 }); tone(190, { dur: 0.04, vol: 0.07, type: 'sine' }); },
    'key-clicky': () => { noise({ dur: 0.02, filter: 'highpass', f: 3800, vol: 0.16 }); noise({ at: 0.022, dur: 0.03, filter: 'bandpass', f: 2400, q: 3, vol: 0.18 }); },
    'key-thock': () => { tone(120 + Math.random() * 20, { dur: 0.07, vol: 0.32, type: 'sine', slide: 80 }); noise({ dur: 0.03, f: 1500, vol: 0.12 }); },
    star: () => tone(hz(24 + PENTA[Math.floor(Math.random() * 5)]), { dur: 0.35, vol: 0.09, type: 'sine' }),
    stamp: () => { tone(130, { dur: 0.14, vol: 0.45, slide: 60 }); noise({ dur: 0.08, f: 700, vol: 0.25 }); },
    levelup: () => run([0, 7, 12, 19, 24], 0.1, { dur: 0.45, vol: 0.16 }),
  };

  const NEAR_SHORE = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [12, 12], [-12, -12], [12, -12], [-12, 12]];

  return {
    unlock,
    play(name) { if (ac?.state === 'running') SOUNDS[name]?.(); },
    // n is 0 to 14, distance in metres
    lute(n, distance = 0) {
      if (ac?.state !== 'running') return;
      const vol = 0.55 / (1 + (distance / 9) ** 2);
      if (vol > 0.02) pluck(scale(n), vol, sfx);
    },
    // Called a few times a second with where you stand and what time it is.
    update(x, z, now) {
      if (ac?.state !== 'running') return;
      const phase = dayPhase(now), night = phase >= 0.6, rain = isRaining(now), t = ac.currentTime;
      const shore = NEAR_SHORE.filter(([dx, dz]) => height(x + dx, z + dz) < 0.1).length / 5;
      const fire = Math.max(0, 1 - Math.hypot(x - CAMPFIRE.x, z - CAMPFIRE.z) / 12);
      loops.sea.setTargetAtTime(Math.min(1, shore) * (0.11 + 0.07 * Math.sin(t * 0.8)), t, 0.6);
      loops.rain.setTargetAtTime(rain ? 0.1 : 0, t, 1.5);
      loops.fire.setTargetAtTime(fire * 0.03, t, 0.4);
      if (fire > 0.15 && Math.random() < fire * 0.7) noise({ at: Math.random() * 0.25, dur: 0.02, filter: 'highpass', f: 1500 + Math.random() * 2000, vol: fire * 0.14, bus: amb });
      if (t > nextChirp) {
        nextChirp = t + (night ? 0.9 : 2 + Math.random() * 6);
        if (rain) return;
        if (night) for (let i = 0; i < 4; i++) tone(4300, { at: i * 0.055, dur: 0.035, vol: 0.018, type: 'sine', bus: amb });
        else {
          const f = 2200 + Math.random() * 1400;
          for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f, { at: i * 0.11, dur: 0.09, vol: 0.03, type: 'sine', slide: f * (1.15 + Math.random() * 0.3), bus: amb });
        }
      }
      if (t > nextMusic && settings.music > 0) {
        nextMusic = t + 2.4 + Math.random() * 3.2;
        // brighter by day, lower and sparser at night
        const base = night ? 0 : phase < 0.15 || phase > 0.48 ? 3 : 5;
        const count = 1 + Math.floor(Math.random() * 3);
        let n = base + Math.floor(Math.random() * 5);
        for (let i = 0; i < count; i++, n += Math.random() < 0.5 ? 1 : 2) pluck(scale(Math.min(14, n)), 0.16, music, i * 0.45);
        if (Math.random() < 0.4) for (const k of [0, 3]) tone(scale((base % 5) + k), { dur: 6, attack: 2, vol: 0.05, type: 'sine', bus: music });
      }
    },
  };
}
