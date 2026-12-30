let ac, out, amb, noise;
export function unlock() {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); if (out) return;
    out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {}
}
const ok = () => ac && ac.state === 'running';
function tone(f0, f1, dur, type = 'sine', vol = .3, at = 0) { if (!ok()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.03, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05); }
function hiss(f, q, dur, vol, at = 0, f1 = f) { if (!ok()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .05); }
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
export function ambience(on) {
  if (!on) { if (amb) { amb.o.forEach(o => { try { o.stop(); } catch {} }); clearInterval(amb.t); amb = null; } return; } if (amb || !ok()) return;
  const g = ac.createGain(); g.gain.value = .06; g.connect(out); const o = [41, 41.6, 61.5].map(f => { const x = ac.createOscillator(); x.type = 'sawtooth'; x.frequency.value = f; const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 170; x.connect(l).connect(g); x.start(); return x; });
  amb = { o, t: setInterval(() => { const r = Math.random(); if (r < .3) hiss(500, 9, 1.6, .16, 0, 1100); else if (r < .5) tone(300 + Math.random() * 60, 210, .5, 'sawtooth', .035); else if (r < .62) { hiss(2600, 14, .5, .13); hiss(3100, 14, .4, .1, .55); hiss(2400, 14, .6, .13, 1); } }, 6500) };
}
export const sfx = {
  step() { hiss(240, 2, .07, .16); }, beat(v) { tone(62, 40, .13, 'sine', .7 * v); tone(56, 36, .16, 'sine', .55 * v, .2); if (v > .7) buzz(30); },
  rummage() { hiss(900 + Math.random() * 900, 3, .13, .22); }, none() { tone(180, 130, .16, 'triangle', .22); }, key() { [880, 1175, 1568].forEach((f, i) => tone(f, f, .3, 'triangle', .3, i * .09)); buzz(40); }, salt() { hiss(5200, 1, .4, .4, 0, 2600); }, place() { tone(520, 300, .07, 'square', .22); tone(220, 160, .25, 'triangle', .45, .08); }, open() { hiss(160, 2, 2.2, .6, 0, 70); [262, 330, 392, 523].forEach((f, i) => tone(f, f, .7, 'triangle', .25, .3 + i * .16)); },
  dark() { tone(420, 40, 1.1, 'sawtooth', .22); hiss(1800, 1, .5, .25, 0, 200); }, lock() { [0, .12, .24].forEach(a => { tone(110, 60, .16, 'square', .3, a); hiss(420, 2, .1, .35, a); }); }, hunt(v = 1) { tone(58, 190, 1.1, 'sawtooth', .4 * v); hiss(700, 3, 1.2, .5 * v, 0, 2600); buzz([60, 40, 120]); }, scream(v = 1) { tone(900, 260, .9, 'sawtooth', .22 * v); tone(1240, 380, .8, 'square', .1 * v); hiss(1900, 2, .8, .4 * v, 0, 600); buzz([200, 60, 300]); },
  bell() { [0, .5, 1].forEach(a => { tone(660, 655, 1.3, 'triangle', .35, a); tone(1320, 1310, .8, 'sine', .15, a); }); buzz([80, 60, 80]); }, vote() { tone(420, 520, .09, 'triangle', .3); }, chat() { tone(760, 860, .06, 'sine', .14); }, role(j) { j ? this.hunt(.8) : [220, 262, 330].forEach((f, i) => tone(f, f, .8, 'triangle', .22, i * .2)); }, win(g) { (g ? [392, 494, 587, 784] : [220, 208, 165, 110]).forEach((f, i) => tone(f, f, .6, g ? 'triangle' : 'sawtooth', g ? .35 : .2, i * .22)); }
};
