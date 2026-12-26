// Auld Lang Syne — traditional melody, public domain; new Web Audio synthesis.
// Two voices share the tune on complementary gain buses: a warm reed/choir
// (friend, panned left) and a bright glass chime (you, panned right).
export const beat = 60 / 88;
export const tune = [[55,1],[60,1.5],[59,.5],[60,1],[64,1],[62,1.5],[60,.5],[62,1],[64,1],[60,1.5],[60,.5],[64,1],[67,1],[69,3],[69,1],[67,1.5],[64,.5],[64,1],[60,1],[62,1.5],[60,.5],[62,1],[64,1],[60,1.5],[57,.5],[57,1],[55,1],[60,3]];
export const duration = beat * tune.reduce((n, [, b]) => n + b, 0); // 32 beats
const chords = [[48,55,64],[43,55,59],[48,55,64],[41,53,60],[48,55,64],[43,55,59],[41,53,60],[48,55,64]];
const freq = m => 440 * Math.pow(2, (m - 69) / 12);
// diatonic harmony third for the C-major pentatonic melody (0 = unison)
const third = m => [4,0,3,0,3,4,0,4,0,3,0,3][m % 12];

function impulse(ctx) {
 const len = Math.floor(ctx.sampleRate * 1.4);
 const buf = ctx.createBuffer(2, len, ctx.sampleRate);
 for (let c = 0; c < 2; c++) {
  const d = buf.getChannelData(c);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
 }
 return buf;
}

function warmWave(ctx) {
 const real = [0, .9, .5, .3, .16, .09, .05, .02];
 return ctx.createPeriodicWave(new Float32Array(real), new Float32Array(real.length));
}

export function createMusic() {
 const ctx = new AudioContext();
 const mix = ctx.createGain(); mix.gain.value = 1;
 const combined = ctx.createGain(); combined.gain.value = .8; // whole mix incl. fx
 const master = ctx.createGain(); master.gain.value = 1; // speaker mute point
 mix.connect(combined); combined.connect(master); master.connect(ctx.destination);
 const delay = ctx.createDelay(1); delay.delayTime.value = .26;
 const feedback = ctx.createGain(); feedback.gain.value = .22;
 delay.connect(feedback); feedback.connect(delay);
 const wet = ctx.createGain(); wet.gain.value = .15;
 mix.connect(delay); delay.connect(wet); wet.connect(combined);
 const reverb = ctx.createConvolver(); reverb.buffer = impulse(ctx);
 const revOut = ctx.createGain(); revOut.gain.value = .24;
 mix.connect(reverb); reverb.connect(revOut); revOut.connect(combined);

 const reed = warmWave(ctx);
 const bus = {}, pan = {};
 for (const who of ['you', 'friend']) {
  bus[who] = ctx.createGain();
  pan[who] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (pan[who].pan) pan[who].pan.value = who === 'you' ? .35 : -.35;
  bus[who].connect(pan[who]); pan[who].connect(mix);
 }
 bus.you.gain.value = 1; bus.friend.gain.value = .10;
 const harmony = ctx.createGain(); harmony.gain.value = 0; harmony.connect(mix);
 const bed = ctx.createGain(); bed.gain.value = .9; bed.connect(mix);

 let origin = null, muted = false, started = false;

 function voice(busNode, midi, t0, dur, opts) {
  const {wave, level, detune = 0, attack = .05, release = .14} = opts;
  for (const dt of [detune, -detune]) {
   const o = ctx.createOscillator();
   if (wave) o.setPeriodicWave(wave); else o.type = opts.type || 'sine';
   o.frequency.value = freq(midi); o.detune.value = dt;
   const g = ctx.createGain();
   g.gain.setValueAtTime(0.0001, t0);
   g.gain.linearRampToValueAtTime(level, t0 + attack);
   g.gain.setValueAtTime(level, t0 + Math.max(attack, dur - release));
   g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
   o.connect(g); g.connect(busNode);
   o.start(t0); o.stop(t0 + dur + .02);
  }
 }

 function chime(busNode, midi, t0, dur) {
  voice(busNode, midi, t0, dur, {type:'sine', level:.16, detune:5, attack:.02, release:.3});
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq(midi + 12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(.05, t0 + .02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(dur, .8));
  o.connect(g); g.connect(busNode); o.start(t0); o.stop(t0 + dur);
 }

 function pad(midis, t0, dur, level) {
  for (const m of midis) voice(bed, m, t0, dur, {wave:reed, level, detune:6, attack:dur * .3, release:dur * .35});
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq(midis[0] - 12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(.11, t0 + .08);
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(bed); o.start(t0); o.stop(t0 + dur + .02);
 }

 function play() {
  if (started) return origin;
  started = true;
  origin = ctx.currentTime + .12;
  let t = 0;
  for (const [midi, beats] of tune) {
   const d = beats * beat;
   chime(bus.you, midi, origin + t, d);
   voice(bus.friend, midi, origin + t, d, {wave:reed, level:.14, detune:7});
   voice(harmony, midi + third(midi), origin + t + .01, d * .92, {type:'triangle', level:.07, detune:4, attack:.09});
   t += d;
  }
  chords.forEach((chord, i) => { // one pad per 4 beats after the pickup; last 3 beats
   pad(chord, origin + (1 + i * 4) * beat, (i === chords.length - 1 ? 3 : 4) * beat, .045 + i * .008);
  });
  harmony.gain.setValueAtTime(0.0001, origin);
  harmony.gain.linearRampToValueAtTime(.9, origin + 20 * beat);
  return origin;
 }

 function lead(who, offsetSeconds) {
  const when = offsetSeconds == null ? ctx.currentTime : origin + offsetSeconds;
  for (const k of ['you', 'friend'])
   bus[k].gain.setTargetAtTime(k === who ? 1 : .10, when, .08);
 }

 function mute(value) {
  muted = !!value;
  if (!started) master.gain.value = muted ? 0 : 1;
  else master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .05);
  return muted;
 }
 function recordStream() { const d = ctx.createMediaStreamDestination(); combined.connect(d); return d.stream; }
 function close() { try { ctx.close(); } catch {} }

 return {ctx, play, lead, mute, recordStream, close};
}

// Serialized copy of this module's playable parts for standalone keepsakes.
export function synthSource() {
 return [
  `const beat=${beat},tune=${JSON.stringify(tune)},chords=${JSON.stringify(chords)},freq=${freq.toString()},third=${third.toString()};`,
  impulse.toString(),
  warmWave.toString(),
  createMusic.toString(),
 ].join('\n');
}
