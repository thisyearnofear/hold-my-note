// The midnight concert programme — original Canvas 2D poster, 720x1280.
import {synthSource, duration} from './music.js';
import {activeMemory, fitCover, fitInside} from './memories.js';

const W = 720, H = 1280;
const INK = '#190f16', CREAM = '#fff1d6', BRASS = '#deb472', VERM = '#ac442c', OX = '#4a1520';
const SERIF = 'Baskerville, "Baskerville Old Face", Georgia, serif';
const SANS = '"Avenir Next", "Gill Sans", system-ui, sans-serif';

function wrap(ctx, text, maxW) {
 const words = String(text).split(/\s+/).filter(Boolean), lines = [];
 let line = '';
 for (const word of words) {
  const chars = [...word];
  while (ctx.measureText(word).width > maxW && chars.length > 1) {
   let part = '';
   while (chars.length && ctx.measureText(part + chars[0] + '…').width <= maxW) part += chars.shift();
   if (!part) part = chars.shift();
   if (line) { lines.push(line); line = ''; }
   lines.push(part);
  }
  const rest = chars.join('');
  if (!rest) continue;
  const cand = line ? line + ' ' + rest : rest;
  if (ctx.measureText(cand).width <= maxW) line = cand;
  else { if (line) lines.push(line); line = rest; }
 }
 if (line) lines.push(line);
 return lines;
}

function musicStand(g, x, y, label, lit) {
 g.save(); g.translate(x, y);
 g.strokeStyle = '#8a6420'; g.fillStyle = BRASS; g.lineWidth = 3; g.lineCap = 'round';
 g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -151); g.stroke();
 g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, 16); g.moveTo(0, 0); g.lineTo(22, 16); g.moveTo(0, 0); g.lineTo(0, 18); g.stroke();
 g.rotate(-.10);
 g.fillStyle = '#3a2410'; g.fillRect(-46, -157, 92, 10);
 g.fillStyle = CREAM;
 g.beginPath(); g.moveTo(-44, -153); g.quadraticCurveTo(0, -145, 44, -153); g.lineTo(44, -187); g.quadraticCurveTo(0, -179, -44, -187); g.closePath(); g.fill();
 g.strokeStyle = 'rgba(122,84,32,.55)'; g.lineWidth = 1;
 for (let s = 0; s < 2; s++) for (let i = 0; i < 5; i++) {
  g.beginPath(); g.moveTo(-38, -183 + s * 18 + i * 2.6); g.lineTo(38, -183 + s * 18 + i * 2.6); g.stroke();
 }
 g.fillStyle = '#3a2410';
 [[-30,-182],[-18,-178],[0,-181],[14,-178],[28,-183]].forEach(([nx, ny]) => {
  g.beginPath(); g.ellipse(nx, ny, 2.4, 1.7, -.3, 0, 7); g.fill();
  g.beginPath(); g.moveTo(nx + 2, ny); g.lineTo(nx + 2, ny - 9); g.stroke();
 });
 g.restore();
 // singer name with its own glow, clearly legible
 const glow = g.createRadialGradient(x, y - 202, 4, x, y - 202, 70);
 glow.addColorStop(0, `rgba(255,220,150,${lit ? .30 : .10})`); glow.addColorStop(1, 'rgba(255,220,150,0)');
 g.fillStyle = glow; g.beginPath(); g.arc(x, y - 202, 70, 0, 7); g.fill();
 g.font = `600 22px ${SANS}`; g.textAlign = 'center';
 g.fillStyle = lit ? CREAM : 'rgba(255,241,214,.5)';
 g.fillText(label, x, y - 202, 210);
}

function cone(g, x, topY, baseY, spread, strength) {
 const grad = g.createLinearGradient(0, topY, 0, baseY);
 grad.addColorStop(0, `rgba(255,205,120,${.34 * strength})`);
 grad.addColorStop(1, `rgba(255,205,120,${.05 * strength})`);
 g.fillStyle = grad;
 g.beginPath(); g.moveTo(360, topY);
 g.lineTo(x - spread, baseY); g.quadraticCurveTo(x, baseY + 18, x + spread, baseY);
 g.closePath(); g.fill();
 const pool = g.createRadialGradient(x, baseY, 6, x, baseY, spread + 34);
 pool.addColorStop(0, `rgba(255,220,150,${.42 * strength})`); pool.addColorStop(1, 'rgba(255,220,150,0)');
 g.fillStyle = pool; g.beginPath(); g.ellipse(x, baseY, spread + 34, 20, 0, 0, 7); g.fill();
}

function curtains(g) {
 for (const side of [0, 1]) {
  const x0 = side ? W : 0, dir = side ? -1 : 1;
  g.save(); g.translate(x0, 0); g.scale(dir, 1);
  for (let i = 0; i < 6; i++) {
   g.fillStyle = i % 2 ? '#3d1120' : OX;
   const edge = 150 - i * 22;
   g.beginPath();
   g.moveTo(0, 120);
   g.quadraticCurveTo(edge + 30, 300, edge - 12, 560);
   g.quadraticCurveTo(edge - 26, 640, edge - 34, 700);
   g.lineTo(0, 760); g.closePath(); g.fill();
   g.fillStyle = 'rgba(0,0,0,.18)';
   g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(edge - 20, 340, edge - 44, 700); g.lineTo(0, 760); g.closePath(); g.fill();
  }
  g.strokeStyle = VERM; g.lineWidth = 4; g.beginPath();
  for (let sx = 0; sx <= 160; sx += 40) g.lineTo(sx, 700 + (sx / 40 % 2) * 26);
  g.stroke();
  g.strokeStyle = BRASS; g.lineWidth = 1.6;
  for (let sx = 8; sx <= 150; sx += 12) {
   const sy = 700 + (sx / 40 % 2) * 26 + 6;
   g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + 14); g.stroke();
  }
  g.restore();
 }
 const pg = g.createLinearGradient(0, 96, 0, 150);
 pg.addColorStop(0, '#e8c98d'); pg.addColorStop(1, '#9a7434');
 g.fillStyle = pg;
 g.beginPath(); g.moveTo(0, 96); g.lineTo(W, 96); g.lineTo(W, 140);
 for (let x = W; x > 0; x -= 60) g.quadraticCurveTo(x - 30, 168, x - 60, 140);
 g.closePath(); g.fill();
 g.strokeStyle = 'rgba(58,36,16,.5)'; g.lineWidth = 1.5;
 for (let x = 30; x < W; x += 60) { g.beginPath(); g.arc(x, 140, 4, 0, 7); g.stroke(); }
}

function sky(g) {
 const grad = g.createLinearGradient(0, 150, 0, 660);
 grad.addColorStop(0, '#1c1024'); grad.addColorStop(1, '#241219');
 g.fillStyle = grad; g.fillRect(0, 150, W, 560);
 const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
 g.fillStyle = 'rgba(255,241,214,.85)';
 for (let i = 0; i < 150; i++) {
  const x = 30 + rnd() * 660, y = 170 + rnd() * 420, r = .5 + rnd() * 1.4;
  g.globalAlpha = .25 + rnd() * .75; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
 }
 g.globalAlpha = 1;
 g.strokeStyle = 'rgba(222,180,114,.4)'; g.lineWidth = .8;
 const cons = [[120,240],[170,220],[205,255],[250,235],[285,265]];
 g.beginPath(); cons.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
 cons.forEach(([x, y]) => { g.fillStyle = CREAM; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); });
 g.fillStyle = '#f4dfae'; g.beginPath(); g.arc(530, 232, 34, 0, 7); g.fill();
 g.fillStyle = '#1c1024'; g.beginPath(); g.arc(544, 224, 30, 0, 7); g.fill();
}

function stage(g) {
 const floor = g.createLinearGradient(0, 700, 0, 1000);
 floor.addColorStop(0, '#2e1a12'); floor.addColorStop(1, '#54301c');
 g.fillStyle = floor; g.fillRect(0, 700, W, 300);
 g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
 for (let y = 716; y < 1000; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y - 6); g.stroke(); }
 // arched balustrades + footlights
 for (const by of [640, 688]) {
  g.fillStyle = '#12060d'; g.fillRect(0, by, W, 34);
  g.strokeStyle = 'rgba(222,180,114,.30)'; g.lineWidth = 1.4;
  for (let x = 12; x < W; x += 56) { g.beginPath(); g.arc(x + 28, by + 34, 20, Math.PI, 0); g.stroke(); }
  for (let x = 40; x < W; x += 56) {
   g.fillStyle = 'rgba(255,190,110,.9)'; g.beginPath(); g.arc(x, by + 30, 3, 0, 7); g.fill();
   g.fillStyle = 'rgba(255,190,110,.18)'; g.beginPath(); g.arc(x, by + 30, 8, 0, 7); g.fill();
  }
 }
}

function stave(g, lead) {
 g.save(); g.strokeStyle = BRASS; g.lineWidth = 2.4; g.globalAlpha = .9;
 for (let i = 0; i < 5; i++) {
  g.beginPath(); g.moveTo(250, 846 + i * 9);
  g.quadraticCurveTo(360, 806 + i * 9, 470, 846 + i * 9); g.stroke();
 }
 g.globalAlpha = 1; g.fillStyle = lead === 'you' ? VERM : BRASS;
 [[286,838],[330,824],[382,822],[430,838]].forEach(([x, y], i) => {
  g.beginPath(); g.ellipse(x, y, 5.5, 4, -.35, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + 5, y - 22); g.stroke();
  if (i % 2 === 0) { g.beginPath(); g.moveTo(x + 5, y - 22); g.quadraticCurveTo(x + 12, y - 18, x + 13, y - 12); g.stroke(); }
 });
 g.restore();
}


function mediaSrc(item, reduced) {
 const playing = item.clip && !item.clip.paused && !reduced && item.clip.readyState >= 2;
 const src = playing ? item.clip : item.still;
 const w = (src && (src.videoWidth || src.naturalWidth || src.width)) || item.w;
 const h = (src && (src.videoHeight || src.naturalHeight || src.height)) || item.h;
 return {src, w, h};
}

const clamp = x => Math.min(1, Math.max(0, x));
const smooth = x => { const t = clamp(x); return t * t * (3 - 2 * t); };

export function filmCue(seconds, reduced = false) {
 const b = clamp(seconds / duration) * 32;
 const starts = [0, 6, 12, 18, 24];
 const index = starts.findLastIndex(v => b >= v), age = b - starts[index];
 const intro = index === 0 || reduced ? 1 : smooth(age / .65);
 const outro = index === 4 || reduced ? 1 : smooth((starts[index + 1] - b) / .48);
 return {index, age, alpha: intro * outro, lift: reduced ? 0 : 16 * (1 - intro),
  together: reduced ? Number(b >= 24) : smooth((b - 23.4) / 1.45),
  message: index === 4 ? (reduced ? 1 : smooth((age - .48) / .68)) : 0};
}

export function memoryBlend(handovers, seconds, reduced = false) {
 const change = handovers?.findLast(h => h.at <= seconds);
 if (!change) return 0;
 // 0=you, 1=friend; interpolate from the previous actual mix, not necessarily
 // the previous endpoint (rapid manual switches).
 let from = handovers[0].who === 'friend' ? 1 : 0, target = from, at = 0;
 for (const h of handovers) {
  if (h.at > seconds) break;
  from += (target - from) * smooth((h.at - at) / .46);
  at = h.at; target = h.who === 'friend' ? 1 : 0;
 }
 return reduced ? target : from + (target - from) * smooth((seconds - at) / .46);
}

const STORY = [['To the one who got me', 'through 2026.'],
 ['In a choir, nobody holds', 'the whole note.'],
 ['When one voice rests,', 'another carries it.'],
 ['That\u2019s what you did', 'for me.']];

function fitLines(g, text, maxW, px, minPx, maxLines, style = 'italic') {
 let size = px, lines;
 do { g.font = `${style} ${size}px ${SERIF}`; lines = wrap(g, text, maxW); size -= 1; }
 while (lines.length > maxLines && size >= minPx);
 return {size: size + 1, lines};
}

let layer; // reused scratch canvas for cross-dissolves — never in the frame loop alloc
function overlay(g, alpha, render) {
 if (alpha <= 0) return;
 if (alpha >= 1) { render(g); return; }
 layer ??= document.createElement('canvas');
 if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
 const ctx = layer.getContext('2d');
 ctx.fillStyle = '#120810'; ctx.fillRect(0, 0, W, H);
 render(ctx);
 g.save(); g.globalAlpha = alpha; g.drawImage(layer, 0, 0); g.restore();
 ctx.clearRect(0, 0, W, H);
}

function drawPhoto(g, item, x, y, w, h, zoom, reduced) {
 if (!item) return;
 const m = mediaSrc(item, reduced);
 if (!m.src || !m.w || !m.h) return;
 g.save();
 g.beginPath(); g.rect(x, y, w, h); g.clip();
 const near = (m.w / m.h) / (w / h); // ~1 → just cover, faces already framed
 if (near >= 0.8 && near <= 1.2) {
  const [sx, sy, sw, sh] = fitCover(m.w, m.h, w, h);
  let dw = w, dh = h, dx = x, dy = y;
  if (zoom && zoom !== 1 && !reduced) {
   const cx = dx + dw / 2, cy = dy + dh / 2; dw *= zoom; dh *= zoom; dx = cx - dw / 2; dy = cy - dh / 2;
   const s2 = Math.max(dw / w, dh / h); // keep cover after zoom
   if (s2 > 1) { const [sx2, sy2, sw2, sh2] = fitCover(m.w, m.h, dw, dh); g.drawImage(m.src, sx2, sy2, sw2, sh2, dx, dy, dw, dh); g.restore(); return; }
  }
  g.drawImage(m.src, sx, sy, sw, sh, dx, dy, dw, dh);
 } else {
  const [sx, sy, sw, sh] = fitCover(m.w, m.h, w, h);
  g.globalAlpha = .30; g.drawImage(m.src, sx, sy, sw, sh, x, y, w, h);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(41,18,28,.5)'; g.fillRect(x, y, w, h);
  let [dx, dy, dw, dh] = fitInside(m.w, m.h, w, h);
  if (zoom && zoom !== 1 && !reduced) {
   const cx = dx + dw / 2, cy = dy + dh / 2; dw *= zoom; dh *= zoom; dx = cx - dw / 2; dy = cy - dh / 2;
  }
  g.drawImage(m.src, dx, dy, dw, dh);
 }
 g.restore();
}


function drawFilm(g, canvas, state, media) {
 const {lead = 'you', name = '', note = '', mode = '', progress = 0,
        example = false, reduced = false, handovers = []} = state;
 const seconds = progress * duration;
 const cue = filmCue(seconds, reduced);
 const cue2 = filmCue(seconds - .24, reduced);
 const hs = handovers && handovers.length ? handovers : [{at:0, who: lead || 'you'}];
 const blend = memoryBlend(hs, seconds, reduced);
 const items = (media || []).filter(Boolean);
 const A = items[0] || null, B = items[1] || null; // A = their memory, B = yours
 g.fillStyle = '#120810'; g.fillRect(0, 0, W, H);
 const ZONE = 1050;
 const p = clamp(progress);
 const soloItem = A || B;
 const drift = reduced ? 0 : 12 * smooth(Math.min(1, p * 1.8));
 if (items.length === 1) {
  const z = 1 + .065 * (p < .55 ? smooth(p / .55) : p < .8 ? 1 : 1 - smooth((p - .8) / .2));
  drawPhoto(g, soloItem, 0, 0, W, ZONE, z, reduced);
 } else if (A && B) { // two opaque layers — overlay the incoming one, no black dip
  if (blend < 1) drawPhoto(g, B, -drift, 0, W + drift, ZONE, 1, reduced);
  overlay(g, blend, ctx => drawPhoto(ctx, A, 0, 0, W + drift, ZONE, 1, reduced));
 }
 const t = cue.together;
 if (A && B && t > 0) overlay(g, t, ctx => { // finale two-up fades in as one layer
  const portraitPair = A.w < A.h && B.w < B.h;
  ctx.fillStyle = '#120810'; ctx.fillRect(0, 0, W, ZONE);
  if (portraitPair) {
   drawPhoto(ctx, A, 0, 95, 358, 625, 1, true);
   ctx.fillStyle = CREAM; ctx.fillRect(359, 95, 2, 625);
   drawPhoto(ctx, B, 361, 95, 359, 625, 1, true);
  } else {
   drawPhoto(ctx, A, 0, 0, W, 378, 1, true);
   ctx.fillStyle = CREAM; ctx.fillRect(0, 378, W, 3);
   drawPhoto(ctx, B, 0, 381, W, 379, 1, true);
  }
 });
 // deep wine bottom fade through y1280
 const ov = g.createLinearGradient(0, 600, 0, 1100);
 ov.addColorStop(0, 'rgba(25,15,22,0)'); ov.addColorStop(.5, 'rgba(25,15,22,.62)'); ov.addColorStop(1, 'rgba(25,15,22,.97)');
 g.fillStyle = ov; g.fillRect(0, 600, W, H - 600);
 // luminous underline marking the active part — drawn on top of the fade
 const twoUp = A && B && t > .5;
 const ux = twoUp ? (blend > .5 ? 179 : 539) : 200 + 320 * blend;
 g.save();
 const gr = g.createRadialGradient(ux, 1042, 4, ux, 1042, 120);
 gr.addColorStop(0, 'rgba(244,207,138,.8)'); gr.addColorStop(1, 'rgba(244,207,138,0)');
 g.fillStyle = gr; g.beginPath(); g.ellipse(ux, 1042, 120, 9, 0, 0, 7); g.fill();
 g.fillStyle = '#f4cf8a'; g.fillRect(ux - 46, 1039, 92, 3);
 g.restore();
 // top vignette + source line
 const tv = g.createLinearGradient(0, 0, 0, 140);
 tv.addColorStop(0, 'rgba(12,5,10,.7)'); tv.addColorStop(1, 'rgba(12,5,10,0)');
 g.fillStyle = tv; g.fillRect(0, 0, W, 140);
 g.font = `600 16px ${SANS}`; g.fillStyle = 'rgba(222,180,114,.9)'; g.textAlign = 'left';
 g.fillText(example ? 'EXAMPLE  /  NO CAMERA'
  : `AULD LANG SYNE    /    ${mode === 'Camera performance' ? 'CAMERA' : 'REHEARSAL'}`, 56, 66);
 g.strokeStyle = 'rgba(222,180,114,.7)'; g.lineWidth = 1.2;
 g.beginPath(); g.moveTo(56, 82); g.lineTo(138, 82); g.stroke();
 g.textAlign = 'center';
 // finale layout computed early so the thread can avoid it
 const named = cue.index === 4 ? fitLines(g, name || 'someone dear', 560, 70, 30, 2) : null;
 const noted = cue.index === 4 ? fitLines(g, note, 560, 36, 20, 5) : null;
 const total = named ? 60 + (named.size + 3) * named.lines.length + 10 + (noted.size + 3) * noted.lines.length : 0;
 const top = named ? Math.min(777, 1030 - total) : 0;
 // golden thread — two points drifting toward one another above the text
 g.save();
 const tt = reduced ? .5 : blend;
 const threadY = Math.min(top ? top - 20 : 725, 725);
 const x1 = 92 + 108 * tt, x2 = 628 - 108 * tt;
 g.strokeStyle = 'rgba(222,180,114,.85)'; g.lineWidth = 1.6;
 g.beginPath(); g.moveTo(x1, threadY);
 g.quadraticCurveTo(360, threadY - 24 * Math.sin(Math.PI * tt), x2, threadY); g.stroke();
 g.fillStyle = BRASS;
 g.beginPath(); g.arc(x1, threadY, 3.2, 0, 7); g.fill();
 g.beginPath(); g.arc(x2, threadY, 3.2, 0, 7); g.fill();
 g.restore();
 // captions
 g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 16;
 if (cue.index < 4) {
  const [l1, l2] = STORY[cue.index];
  g.globalAlpha = cue.alpha;
  g.font = `58px ${SERIF}`; g.fillStyle = CREAM;
  g.fillText(l1, 360, 890 + cue.lift, 560);
  g.globalAlpha = cue2.index === cue.index ? cue2.alpha : 0;
  g.font = `italic 52px ${SERIF}`; g.fillStyle = '#f0cf92';
  g.fillText(l2, 360, 950 + cue2.lift, 560);
 } else {
  g.globalAlpha = cue.alpha;
  g.font = `56px ${SERIF}`; g.fillStyle = CREAM;
  g.fillText('Thank you,', 360, top + 48, 560);
  g.globalAlpha = cue.message;
  let y = top + 60;
  const nh = named.size + 3, mh = noted.size + 3;
  for (const ln of named.lines) {
   g.font = `italic ${named.size}px ${SERIF}`; g.fillStyle = '#f0cf92';
   g.fillText(ln, 360, y + nh - 6, 560); y += nh;
  }
  y += 10;
  g.font = `italic ${noted.size}px ${SERIF}`; g.fillStyle = 'rgba(255,241,214,.95)';
  for (const ln of noted.lines) { g.fillText(ln, 360, y + mh - 5, 560); y += mh; }
 }
 g.restore();
 return canvas;
}

function drawMemory(g, canvas, state, media) {
 const {lead = null, name = '', note = '', mode = 'New Year 2026',
        progress = 0, performing = false, example = false, reduced = false} = state;
 const items = (media || []).filter(Boolean);

 const bg = g.createLinearGradient(0, 0, 0, H);
 bg.addColorStop(0, '#241019'); bg.addColorStop(1, '#120810');
 g.fillStyle = bg; g.fillRect(0, 0, W, H);

 const ZONE_H = 915;
 if (!performing && items.length === 2) {
  const portraitPair = items.every(it => it.w < it.h);
  if (portraitPair) { // side-by-side so both faces read
   drawPhoto(g, items[0], 0, 0, 358, ZONE_H, 1, reduced);
   g.fillStyle = BRASS; g.fillRect(358, 0, 4, ZONE_H);
   drawPhoto(g, items[1], 362, 0, 358, ZONE_H, 1, reduced);
  } else { // stacked filmstrip
   drawPhoto(g, items[0], 0, 0, W, 452, 1, reduced);
   g.fillStyle = BRASS; g.fillRect(0, 452, W, 3);
   drawPhoto(g, items[1], 0, 458, W, 457, 1, reduced);
  }
 } else {
  drawPhoto(g, activeMemory(media || [], lead), 0, 0, W, ZONE_H, 1, reduced);
 }
 // bottom burgundy gradient for legibility
 const ov = g.createLinearGradient(0, 665, 0, 940);
 ov.addColorStop(0, 'rgba(25,15,22,0)');
 ov.addColorStop(.62, 'rgba(25,15,22,.82)');
 ov.addColorStop(1, 'rgba(25,15,22,1)');
 g.fillStyle = ov; g.fillRect(0, 665, W, H - 665);

 g.textAlign = 'center';
 if (example) { // labelled stock preview
  g.fillStyle = 'rgba(12,5,10,.78)'; g.fillRect(30, 34, 190, 46);
  g.strokeStyle = BRASS; g.lineWidth = 1.4; g.strokeRect(30, 34, 190, 46);
  g.font = `600 20px ${SANS}`; g.fillStyle = BRASS;
  g.fillText('EXAMPLE   /   01', 125, 64);
 }

 if (example && !performing) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 14;
  g.font = `italic 58px ${SERIF}`; g.fillStyle = CREAM;
  g.fillText('For my best friend', 360, 1000, 660);
  g.font = `italic 35px ${SERIF}`; g.fillStyle = 'rgba(255,241,214,.9)';
  g.fillText('You always picked up. Even at 2 a.m.', 360, 1054, 660);
  g.restore();
 } else if (!performing) { // warmup (performing, no lead yet): media + source only
  const displayName = name || 'someone dear';
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12;
  g.font = `italic ${displayName.length > 16 ? 44 : 52}px ${SERIF}`; g.fillStyle = CREAM;
  g.fillText(`For ${displayName}`, 360, 990, 660);
  g.fillStyle = 'rgba(255,241,214,.92)';
  let nsize = 29, lines;
  do { g.font = `italic ${nsize}px ${SERIF}`; lines = wrap(g, note, 640); nsize -= 1; }
  while (lines.length > 5 && nsize >= 14);
  const lh = Math.min(33, nsize + 5);
  lines.forEach((ln, i) => g.fillText(ln, 360, 1034 + i * lh));
  g.restore();
 }

 g.font = `18px ${SANS}`; g.fillStyle = 'rgba(222,180,114,.8)';
 if (!example) g.fillText(`Auld Lang Syne · ${mode}`, 360, 1236);

 g.strokeStyle = BRASS;
 g.lineWidth = 2.2; g.strokeRect(16, 16, W - 32, H - 32);
 g.lineWidth = .9; g.strokeRect(26, 26, W - 52, H - 52);
 g.fillStyle = BRASS;
 for (const [cx, cy] of [[16,16],[W-16,16],[16,H-16],[W-16,H-16]]) {
  g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy); g.closePath(); g.fill();
 }
}

export function drawPoster(canvas, state, media) {
 const {lead = null, name = '', note = '', mode = 'New Year 2026', progress = 0, performing = false, reduced = false} = state;
 const g = canvas.getContext('2d');
 if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
 if (media && media.length && media.some(Boolean)) { if (performing && lead) return drawFilm(g, canvas, state, media); return drawMemory(g, canvas, state, media); }
 const bg = g.createRadialGradient(360, 520, 80, 360, 640, 900);
 bg.addColorStop(0, '#2a1420'); bg.addColorStop(1, INK);
 g.fillStyle = bg; g.fillRect(0, 0, W, H);
 sky(g); stage(g); curtains(g);
 const litL = performing ? (lead ? (lead === 'friend' ? 1 : .4) : .25) : .85;
 const litR = performing ? (lead ? (lead === 'you' ? 1 : .4) : .25) : .85;
 cone(g, 235, 150, 950, 95, litL);
 cone(g, 485, 150, 950, 95, litR);
 for (let i = 0; i < 10; i++) {
  const lit = progress * 10 > i;
  g.fillStyle = lit ? 'rgba(255,180,90,.75)' : 'rgba(255,180,90,.16)';
  g.beginPath(); g.arc(52 + i * 68, 662, lit ? 4 : 2.5, 0, 7); g.fill();
 }
 g.textAlign = 'center';
 // masthead + song title in the sky
 g.font = `600 24px ${SANS}`; g.fillStyle = BRASS;
 g.fillText('H O L D   M Y   N O T E', 360, 68);
 g.save(); g.shadowColor = 'rgba(255,214,140,.55)'; g.shadowBlur = 18;
 g.font = `italic 62px ${SERIF}`; g.fillStyle = CREAM;
 g.fillText('Auld Lang Syne', 360, 346); g.restore();
 g.font = `15px ${SANS}`; g.fillStyle = BRASS;
 g.fillText('N E W   Y E A R   E D I T I O N', 360, 390);
 // the story in the empty space — timed captions while playing
 g.font = `italic 36px ${SERIF}`;
 const fc = filmCue((progress || 0) * duration, reduced);
 if (performing && lead && fc.index < 4) {
  const fc2 = filmCue((progress || 0) * duration - .24, reduced);
  g.globalAlpha = fc.alpha; g.fillStyle = 'rgba(255,241,214,.92)';
  g.fillText(STORY[fc.index][0], 360, 500 + fc.lift, 560);
  g.globalAlpha = fc2.index === fc.index ? fc2.alpha : 0; g.fillStyle = '#f0cf92';
  g.fillText(STORY[fc.index][1], 360, 552 + fc2.lift, 560);
  g.globalAlpha = 1;
 } else if (performing && lead) {
  g.fillStyle = 'rgba(255,241,214,.92)';
  g.fillText('Thank you,', 360, 540, 560);
 } else if (!performing) {
  g.fillStyle = 'rgba(255,241,214,.85)';
  g.fillText('When I needed to breathe,', 360, 510, 560);
  g.fillText('you carried the song.', 360, 558, 560);
 }
 musicStand(g, 235, 965, name || 'Them', lead === 'friend');
 musicStand(g, 485, 965, 'You', lead === 'you');
 stave(g, lead);
 // dedication — withheld until the finale while performing
 const hideDedication = performing && (!lead || fc.index < 4);
 const displayName = hideDedication ? 'a note for someone who stayed.' : (name || 'someone dear');
 g.font = `italic ${displayName.length > 16 ? 44 : 52}px ${SERIF}`;
 g.fillStyle = CREAM; g.textAlign = 'center';
 g.fillText(hideDedication ? displayName : `For ${displayName}`, 360, 1050, 620);
 let size = 27, lines = hideDedication ? [] : null;
 do { g.font = `italic ${size}px ${SERIF}`; lines = hideDedication ? [] : wrap(g, note, 560); size -= 1; }
 while (lines.length > 4 && size >= 12);
 const lh = Math.min(31, size + 5);
 g.fillStyle = 'rgba(255,241,214,.88)';
 lines.forEach((ln, i) => g.fillText(ln, 360, 1104 + i * lh));
 g.font = `19px ${SANS}`; g.fillStyle = 'rgba(222,180,114,.8)';
 g.fillText(`hold my note  ·  ${mode}`, 360, 1236);
 g.strokeStyle = BRASS;
 g.lineWidth = 2.2; g.strokeRect(16, 16, W - 32, H - 32);
 g.lineWidth = .9; g.strokeRect(26, 26, W - 52, H - 52);
 g.fillStyle = BRASS;
 for (const [cx, cy] of [[16,16],[W-16,16],[16,H-16],[W-16,H-16]]) {
  g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy); g.closePath(); g.fill();
 }
 return canvas;
}

export function exportPNG(state, media) {
 const canvas = document.createElement('canvas');
 drawPoster(canvas, state, media);
 return new Promise((resolve, reject) =>
  canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encode failed')), 'image/png'));
}

// Standalone musical card: poster image + serialized synth + switch timings only.
export function buildKeepsake({pngDataURL, name, note, mode, handovers}) {
 const safe = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const moves = JSON.stringify((handovers || [])
  .filter(h => Number.isFinite(h.at) && (h.who === 'you' || h.who === 'friend'))
  .map(h => ({at:+h.at.toFixed(2), who:h.who})));
 return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Hold My Note</title>
<style>body{margin:0;background:#190f16;color:#fff1d6;font-family:Georgia,serif;display:flex;flex-direction:column;align-items:center;gap:14px;padding:24px}
img{width:min(92vw,42svh,420px);height:auto}
button{font:inherit;padding:.7rem 1.4rem;border:1.5px solid #deb472;background:transparent;color:#deb472;cursor:pointer}
p{font-size:.8rem;color:#deb472;max-width:44ch;text-align:center}</style></head><body>
<img src="${pngDataURL}" alt="An engraved concert poster keepsake">
<button id="play">&#9654; Replay our performance</button><button id="stop" hidden>Stop</button>
<p>${safe(mode)} · Handovers: ${Math.max(0, JSON.parse(moves).length - 1)} — timings only, no camera signal. Nothing is uploaded.</p>
<script>
var HANDOVERS=${moves};
${synthSource()}
var music=null,done=null;
document.getElementById('play').addEventListener('click',function(){
 try{music=createMusic();}catch(e){return;}
 var stopBtn=document.getElementById('stop'),playBtn=this;
 music.play();
 HANDOVERS.forEach(function(h){music.lead(h.who,h.at);});
 stopBtn.hidden=false;playBtn.disabled=true;
 done=setTimeout(function(){finish()},${Math.ceil(duration * 1000)}+800);
 function finish(){clearTimeout(done);if(music){music.close();music=null;}playBtn.disabled=false;stopBtn.hidden=true;}
 stopBtn.onclick=finish;
});
</scr` + `ipt></body></html>`;
}
