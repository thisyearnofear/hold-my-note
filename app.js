import {createBreath} from './breath.js';
import {createMusic, beat, duration} from './music.js';
import {drawPoster, exportPNG, buildKeepsake} from './poster.js';
import {memories, decodeMemory, setMemory, clearMemory, clearAllMemories, disposeEntry, playClips, pauseClips, resumeClips, stopClips, fitInside} from './memories.js';

const $ = s => document.querySelector(s);
const canvas = $('#poster'), statusEl = $('#status'), wave = $('#wave');
const LIVE_OK = location.origin === 'http://127.0.0.1:4318';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAIL = .6; // let the last chord ring out before teardown

const state = {lead:null, name:'', note:'', mode:'New Year 2026', progress:0, performing:false};
let muted = false, last = null, session = null, raf = 0, lastDraw = 0, doneText = '', vidUrl = null;
let urls = [];
let showExample = true, exampleReady = false, memToken = 0, loading = false;
const exampleImg = new Image();
exampleImg.onload = () => { exampleReady = true; if (!session) paint(); };
exampleImg.onerror = () => { exampleReady = false; };
exampleImg.src = 'example.jpg';

const mediaPresent = () => !!(memories[0] || memories[1]);

function paint() {
 const show = showExample && !session && !last && !memories[0] && !memories[1]
  && !name() && !$('#note').value.trim() && exampleReady;
 const ua = $('#useArt'); if (ua) ua.hidden = !show;
 const we = $('#watchExample'); if (we) we.hidden = !show;
 const isExample = session && session.kind === 'example';
 const elapsed = session && session.origin != null
  ? Math.max(0, session.music.ctx.currentTime - session.origin) : 0;
 const hs = session ? session.handovers.filter(h => h.at <= elapsed)
  : (last ? last.handovers : []);
 const st = {...state, handovers: hs,
  example: show || isExample,
  reduced: reduced() && (!session || session.kind !== 'video')};
 const media = isExample ? [{still: exampleImg}] : (show ? [{still: exampleImg}] : memories);
 drawPoster(canvas, st, media);
 const lbl = isExample ? 'Example film preview' : show ? 'Example keepsake preview — use your own photo'
  : mediaPresent() ? 'Memory card preview' : 'Concert poster preview';
 if (canvas.getAttribute('aria-label') !== lbl) canvas.setAttribute('aria-label', lbl);
}
function setStatus(t) { if (statusEl.textContent !== t) statusEl.textContent = t; }
const name = () => $('#name').value.trim().slice(0, 24);
const note = () => $('#note').value.trim().slice(0, 100) || 'Thank you for carrying me through 2026.';
const now = () => performance.now();

function revoke() { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; for (const a of [$('#pngdl'), $('#htmldl'), $('#viddl')]) { a.removeAttribute('href'); a.hidden = true; } }

function setMode(mode) {
 document.body.dataset.mode = mode;
 $('#modebadge').textContent = mode === 'live' ? 'Camera on · SmartSpectra'
  : mode === 'example' ? 'Example · simulated · no camera'
  : mode === 'rehearsal' ? 'Rehearsal · simulated handovers'
  : mode === 'replay' ? 'Replay · no camera'
  : mode === 'video' ? 'Recording a video · no camera'
  : mode === 'done' ? 'Performance complete' : '';
 state.mode = mode === 'live' ? 'Camera performance' : mode === 'rehearsal' ? 'Rehearsal'
  : mode === 'idle' ? 'New Year 2026' : mode === 'live-warm' ? 'Waiting for signal' : state.mode;
}

function drawWave(points) {
 const g = wave.getContext('2d');
 g.clearRect(0, 0, wave.width, wave.height);
 if (points.length < 2) return;
 const min = Math.min(...points), span = (Math.max(...points) - min) || 1;
 g.strokeStyle = '#deb472'; g.lineWidth = 1.5; g.beginPath();
 points.forEach((v, i) => {
  const x = i / (points.length - 1) * wave.width;
  const y = wave.height - 8 - (v - min) / span * (wave.height - 16);
  i ? g.lineTo(x, y) : g.moveTo(x, y);
 });
 g.stroke();
}

const leadText = who => who === 'you' ? 'Your part · glass' : `${state.name || 'They'}’s part · reed`;
function setLeadline(t) { const el = $('#leadline'); if (el.textContent !== t) el.textContent = t; }

function setLead(who) {
 const s = session;
 if (!s || s.lead === who) return;
 s.lead = who;
 s.music.lead(who);
 if (s.kind !== 'replay' && s.kind !== 'video' && s.origin != null)
  s.handovers.push({at: +Math.max(0, s.music.ctx.currentTime - s.origin).toFixed(2), who});
 state.lead = who;
 setLeadline(leadText(who));
 paint();
}

const ser = s => s.chain = (s.chain || Promise.resolve());
const clipsOn = s => s.kind === 'video' || !reduced();
const clipFail = s => () => { if (session === s && !s.paused) $('#clipNotice').hidden = false; };
function pauseAudio(s) { if (s.paused) return; s.paused = true; pauseClips(); s.chain = ser(s).then(() => s.music.ctx.suspend()).catch(() => {}); }
function resumeAudio(s) { if (!s.paused) return; s.paused = false; if (clipsOn(s)) resumeClips(clipFail(s)); s.chain = ser(s).then(() => s.music.ctx.resume()).catch(() => {}); }

function tick() {
 const s = session;
 if (!s) return;
 const n = now();
 const elapsed = s.origin != null ? Math.max(0, s.music.ctx.currentTime - s.origin) : 0;
 const over = s.origin != null && elapsed >= duration; // tail only — no more lead mapping
 if (s.kind === 'live' && !over) {
  if (n - lastDraw > 50) { // <=20fps signal detail + waveform
   lastDraw = n;
   const r = s.breath.read(n);
   $('#vdetail').textContent = `${r.hint} · lead: ${r.lead ?? '—'}`;
   drawWave(r.points);
   if (!s.started) {
    $('#warmupTime').textContent = `${Math.round((n - s.warmupStart) / 1000)}s`;
    if (r.ready) {
     s.lead = r.lead; state.lead = r.lead;
     s.handovers = [{at:0, who:r.lead}];
     s.origin = s.music.play(); s.music.lead(r.lead, 0); s.started = true;
     if (clipsOn(s)) playClips(clipFail(s));
     state.mode = 'Camera performance';
     setLeadline(leadText(r.lead));
     $('#warmup').hidden = true;
     paint();
     setStatus('Live — the stage follows the trace.');
    }
   } else if (r.ready && r.lead) {
    resumeAudio(s); setStatus(r.hint);
    if (r.lead !== s.lead) setLead(r.lead);
    else setLeadline(leadText(r.lead));
   } else {
    pauseAudio(s); setStatus(`Paused — ${r.hint.toLowerCase()}`);
    setLeadline('Waiting for movement…');
   }
  }
 }
 if (s.origin != null) {
  state.progress = Math.min(1, elapsed / duration);
  const bucket = Math.floor(elapsed / (4 * beat));
  if ((s.kind === 'rehearsal' || s.kind === 'example') && bucket > s.bucket && elapsed < duration) {
   s.bucket = bucket;
   setLead(s.lead === 'you' ? 'friend' : 'you');
  }
  if (s.kind === 'replay' || s.kind === 'video') {
   const h = [...s.handovers].reverse().find(h => h.at <= elapsed);
   const who = h ? h.who : 'you';
   if (who !== s.lead) { // visual only — never records
    s.lead = who; state.lead = who; paint();
    setLeadline(leadText(who));
   }
  }
  $('#position').value = state.progress;
  if (!s.paused && !over && n - (s.lastPaint || 0) >= 1000 / 24) { s.lastPaint = n; paint(); }
  if (s.kind === 'video' && over && !s.held) { // final dedication frame drawn once, then held
   s.held = true; state.progress = 1; paint();
   s.stream?.getVideoTracks()[0]?.requestFrame?.();
  }
  const limit = s.kind === 'video' ? duration + 1.5 : duration + TAIL; // video holds the final frame ~1.5 s
  if (elapsed >= limit) return end(s.kind === 'video' ? 'video-done' : 'done');
 }
 raf = requestAnimationFrame(tick);
}

function newMusic(muteState) {
 const m = createMusic();
 m.mute(muteState);
 m.ctx.resume?.().catch(() => {});
 return m;
}

function begin(kind) {
 if (loading) return;
 if (kind !== 'example' && !requireName()) return;
 stopSession(true);
 revoke(); $('#downloads').hidden = true; $('#clipNotice').hidden = true;
 if (kind === 'example') { state.name = 'my best friend'; state.note = 'You always picked up. Even at 2 a.m.'; }
 else { state.name = name(); state.note = note(); }
 state.lead = 'you'; state.progress = 0; state.performing = true;
 setMode(kind);
 paint();
 setLeadline(kind === 'example' ? 'Example · simulated' : 'Your part · glass');
 $('#position').value = 0;
 const s = {kind, music:null, breath:createBreath(), handovers:[{at:0, who:'you'}], origin:null,
  lead:'you', bucket:0, paused:false, started:false, abort:new AbortController(),
  warmupStart:now(), chain:Promise.resolve()};
 session = s;
 try { s.music = newMusic(muted); }
 catch { stopSession(); setStatus('Audio could not start in this browser.'); return; }
 $('#warmup').hidden = kind !== 'live';
 if (kind === 'live') { state.mode = 'Waiting for signal'; state.lead = null; } paint();
 setStatus(kind === 'live' ? 'Requesting camera…'
  : kind === 'example' ? 'Example — simulated handovers, no camera.' : 'Rehearsal — simulated handovers.');
 setLeadline(kind === 'live' ? 'Finding your rhythm…' : 'Your part · glass');
 raf = requestAnimationFrame(tick);
 $('#stop').focus({preventScroll:true}); window.scrollTo(0, 0);
 if (kind === 'rehearsal' || kind === 'example') { s.origin = s.music.play(); s.started = true; if (clipsOn(s)) playClips(clipFail(s)); }
}

function end(outcome) {
 const s = session;
 if (!s) return;
 stopClips();
 if (s.kind === 'replay') { stopSession(); return; }
 if (s.kind === 'example') { stopSession(); return; }
 if (outcome === 'video-done') {
  s.completed = true;
  try { s.recorder?.stop(); } catch { s.discarded = true; setStatus('Video export failed. Your poster and musical card are still available.'); }
  s.stream?.getTracks().forEach(t => t.stop());
  s.music.close();
  session = null; cancelAnimationFrame(raf);
  state.progress = 1; state.lead = null; state.performing = false; paint();
  setMode('done');
  setLeadline(`Made for ${last?.name || 'someone dear'}.`);
  wave.getContext('2d').clearRect(0, 0, wave.width, wave.height);
  $('#vdetail').textContent = '—';
  if (!s.discarded) setStatus('Rendering the video…');
  return;
 }
 last = {mode: state.mode, name: state.name, note: state.note,
  handovers: s.handovers.map(h => ({at: h.at, who: h.who}))};
 s.abort.abort(); s.music.close();
 session = null; cancelAnimationFrame(raf);
 state.progress = 1; state.lead = null; state.performing = false; paint();
 setMode('done');
 setLeadline(`Made for ${last.name || 'someone dear'}.`);
 wave.getContext('2d').clearRect(0, 0, wave.width, wave.height);
 $('#vdetail').textContent = '—';
 const n = Math.max(0, last.handovers.length - 1);
 doneText = `${n} handover${n === 1 ? '' : 's'} · download and send it yourself — nothing has been sent.`;
 setStatus(doneText);
 $('#downloads').hidden = false;
 $('#stop').focus();
 buildLinks(last).catch(() => setStatus('Could not build downloads — the poster PNG is still available.'));
}

async function buildLinks(take) {
 const pngState = {lead: take.handovers.at(-1)?.who ?? 'you', name: take.name, note: take.note,
  mode: take.mode, progress: 1, performing: false, reduced: true};
 const stills = memories.map(m => m ? {still: m.still, w: m.w, h: m.h} : null);
 const blob = await exportPNG(pngState, stills);
 if (last !== take) return;
 const pngUrl = URL.createObjectURL(blob); urls.push(pngUrl);
 const a1 = $('#pngdl'); a1.href = pngUrl; a1.hidden = false;
 const dataURL = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
 if (last !== take) return;
 const html = buildKeepsake({pngDataURL: dataURL, name: take.name, note: take.note, mode: take.mode, handovers: take.handovers});
 const cardUrl = URL.createObjectURL(new Blob([html], {type:'text/html'})); urls.push(cardUrl);
 const a2 = $('#htmldl'); a2.href = cardUrl; a2.hidden = false;
 if (videoSupported()) $('#vidbtn').hidden = false;
 else $('#dlnote').textContent = 'Video export is unavailable in this browser. Share the poster or musical card.';
}

function stopSession(silent) {
 const s = session;
 session = null; lastDraw = 0;
 cancelAnimationFrame(raf);
 if (s) {
  s.abort.abort();
  s.recorder?.state === 'recording' && s.discard?.();
  try { s.recorder?.stop(); } catch {}
  s.stream?.getTracks().forEach(t => t.stop());
  s.music?.close();
 }
 stopClips();
 wave.getContext('2d').clearRect(0, 0, wave.width, wave.height);
 $('#vdetail').textContent = '—';
 $('#warmup').hidden = true;
 if (s && s.kind === 'example') {
  state.name = name(); state.note = note();
  state.performing = false; state.lead = null; state.progress = 0;
  setMode('idle'); paint(); setStatus('');
  return;
 }
 if (!silent) {
  if (last) { // Replay stop returns to the completed card
   state.performing = false; state.lead = null; state.progress = 1;
   setMode('done'); paint(); $('#downloads').hidden = false;
   setLeadline(`Made for ${last.name || 'someone dear'}.`);
   setStatus(doneText || 'Ready — your keepsakes are below.');
  } else {
   state.performing = false; state.lead = null; state.progress = 0;
   setMode('idle'); paint(); setStatus('');
  }
 }
}

async function startLive() {
 if (loading) return;
 if (!LIVE_OK) { setStatus('Camera mode needs the local Node server — see README.'); return; }
 begin('live');
 const s = session;
 if (!s) return;
 try {
  const res = await fetch('live', {method:'POST', headers:{'X-Hold-My-Note':'start'}, signal:s.abort.signal});
  if (!res.ok) {
   const b = await res.json().catch(() => ({}));
   throw Object.assign(new Error('live'), {code:res.status, cause:b.cause});
  }
  const rd = res.body.getReader(), dec = new TextDecoder();
  let buf = '';
  for (;;) {
   const {done, value} = await rd.read();
   if (done) break;
   buf += dec.decode(value, {stream:true});
   let i;
   while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const e = JSON.parse(line);
    if (e.type === 'error') throw new Error('camera');
    if (session === s) s.breath.ingest(e, now());
   }
  }
  if (session === s) { stopSession(); setStatus('Camera stream ended — the performance stopped.'); }
 } catch (e) {
  if (!session || session !== s || e.name === 'AbortError') return;
  stopSession(true); setMode('idle'); state.performing = false; state.lead = null; paint();
  setStatus(e.code === 503
   ? `Live unavailable — ${e.cause === 'key' ? 'SMARTSPECTRA_API_KEY is not set' : 'the SmartSpectra SDK is not installed'} (see README). Rehearsal still works.`
   : e.code === 409 ? 'A camera session is already running.'
   : 'Camera failed — live signal unavailable. Rehearsal still works.');
 }
}

function startReplay(recordVideo) {
 if (!last) return;
 const take = last;
 stopSession(true);
 const first = last.handovers[0]?.who || 'you';
 state.name = last.name; state.note = last.note; state.lead = first;
 state.progress = 0; state.performing = true;
 setMode(recordVideo ? 'video' : 'replay'); paint();
 setLeadline(leadText(first));
 $('#position').value = 0;
 const s = {kind:recordVideo ? 'video' : 'replay', music:null, breath:null,
  handovers:last.handovers.map(h => ({at:h.at, who:h.who})), origin:null, lead:first,
  bucket:0, paused:false, started:true, abort:new AbortController(), chain:Promise.resolve()};
 session = s;
 try { s.music = newMusic(muted); } catch { session = null; setMode('done'); setStatus('Audio could not start.'); return; }
 s.origin = s.music.play();
 for (const h of s.handovers) s.music.lead(h.who, h.at);
 paint(); // correct opening frame before any capture
 if (clipsOn(s)) playClips(clipFail(s));
 if (recordVideo) {
  try {
   const vs = canvas.captureStream(24);
   const as = s.music.recordStream();
   s.stream = new MediaStream([...vs.getVideoTracks(), ...as.getAudioTracks()]);
   s.recorder = new MediaRecorder(s.stream, {mimeType: pickMime()});
   s.chunks = []; s.completed = false; s.discarded = false;
   s.recorder.ondataavailable = e => { if (e.data.size) s.chunks.push(e.data); };
   s.recorder.onerror = () => {
    s.discarded = true;
    if (session === s) { stopSession(); setStatus('Video export failed. Your poster and musical card are still available.'); }
   };
   s.recorder.onstop = () => {
    if (last !== take || !s.completed || s.discarded || !s.chunks.length) {
     if (last === take && s.completed && !s.discarded) setStatus('Video export failed. Your poster and musical card are still available.');
     return;
    }
    const type = s.recorder.mimeType || 'video/webm';
    const blob = new Blob(s.chunks, {type});
    if (vidUrl) URL.revokeObjectURL(vidUrl);
    vidUrl = URL.createObjectURL(blob); urls.push(vidUrl);
    const a = $('#viddl'); a.href = vidUrl;
    a.download = type.includes('mp4') ? 'hold-my-note.mp4' : 'hold-my-note.webm';
    a.hidden = false;
    setStatus('Video ready to download.');
   };
   s.discard = () => { s.discarded = true; s.chunks = []; };
   s.recorder.start(250);
   s.stream.getVideoTracks()[0]?.requestFrame?.();
  } catch { stopSession(); setStatus('Video capture failed here — PNG and card still work.'); return; }
 }
 raf = requestAnimationFrame(tick);
}

function videoSupported() {
 try {
  return typeof MediaRecorder !== 'undefined' && typeof AudioContext !== 'undefined'
   && typeof canvas.captureStream === 'function' && !!pickMime();
 } catch { return false; }
}
function pickMime() {
 for (const t of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'])
  if (MediaRecorder.isTypeSupported?.(t)) return t;
 return '';
}

function requireName() {
 if (name()) return true;
 setStatus('Add their name in “Their name”.');
 $('#name').focus();
 return false;
}

$('#rehearse').addEventListener('click', () => begin('rehearsal'));
$('#live').addEventListener('click', () => {
 if (!LIVE_OK) { setStatus('Camera mode needs the local Node server — see README.'); return; }
 if (requireName()) $('#consent').showModal();
});
$('#agree').addEventListener('click', e => { e.preventDefault(); $('#consent').close(); startLive(); });
$('#cancel').addEventListener('click', () => $('#consent').close());
$('#stop').addEventListener('click', () => { stopSession(); if (!last) setStatus('Stopped early — nothing was saved.'); });
$('#pass').addEventListener('click', () => { if (session?.kind === 'rehearsal') setLead(session.lead === 'you' ? 'friend' : 'you'); });
$('#edit').addEventListener('click', () => { revoke(); last = null; stopSession(); $('#name').focus(); });
$('#again').addEventListener('click', () => startReplay(false));
$('#vidbtn').addEventListener('click', () => startReplay(true));
$('#sound').addEventListener('click', () => {
 muted = !muted;
 session?.music?.mute(muted);
 $('#soundText').textContent = muted ? 'Sound off' : 'Sound on';
 $('#sound').setAttribute('aria-pressed', String(muted));
});
$('#how').addEventListener('click', () => $('#about').showModal());
$('#closeAbout').addEventListener('click', () => $('#about').close());
let deb;
for (const el of [$('#name'), $('#note')])
 el.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { if (!session) { state.name = name(); state.note = note(); paint(); } }, 180); });
document.addEventListener('visibilitychange', () => { if (document.hidden && session) stopSession(); });

// --- media slots ----------------------------------------------------------
function setMediaBusy(b) {
 loading = b;
 $('#rehearse').disabled = b;
 $('#live').disabled = b || !LIVE_OK;
 for (const id of ['#addMedia','#swap0','#swap1','#addMedia2','#watchExample']) { const el = $(id); if (el) el.disabled = b; }
 if (b) $('#watchExample').hidden = true;
 else if (!session && !last) paint();
}
function mediaErr(t) { const el = $('#mediaErr'); if (!el) return; el.hidden = !t; el.textContent = t || ''; }

async function pickMemory(i, inp) {
 if (loading || session || last) return;
 const f = inp.files && inp.files[0];
 inp.value = '';
 if (!f) return;
 const tok = ++memToken;
 setMediaBusy(true); mediaErr('Opening your memory…');
 try {
  const e = await decodeMemory(f);
  if (tok !== memToken || session || last) { disposeEntry(e); return; }
  setMemory(i, e);
  showExample = false;
  updateMediaUI(); paint(); mediaErr('');
 } catch (err) {
  if (tok === memToken) mediaErr(`Could not read that file — ${err.message}`);
 } finally {
  if (tok === memToken) setMediaBusy(false);
 }
}

function updateMediaUI() {
 const m0 = memories[0], m1 = memories[1];
 const has = !!(m0 || m1);
 $('#slots').hidden = !has;
 $('#addMedia').hidden = has;
 $('#slot0').hidden = !m0;
 $('#slot1').hidden = !m1;
 $('#addMedia2').hidden = !(!!m0 !== !!m1);
 $('#addMedia2').textContent = m1 ? 'Add a memory of them' : 'Add a memory of you';
 $('#pairhint').hidden = !(m0 && m1);
 $('#label0').textContent = m1 ? 'Them' : 'Your memory';
 $('#label1').textContent = m0 ? 'You' : 'Your memory';
 for (const [i, m] of [[0, m0], [1, m1]]) {
  const c = $('#thumb' + i);
  if (!c) continue;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  if (m) {
   const [dx, dy, dw, dh] = fitInside(m.still.width, m.still.height, c.width, c.height);
   g.drawImage(m.still, dx, dy, dw, dh);
  }
 }
}

$('#addMedia').addEventListener('click', () => $('#memory0').click());
$('#addMedia2').addEventListener('click', () => $(memories[0] ? '#memory1' : '#memory0').click());
$('#swap0').addEventListener('click', () => $('#memory0').click());
$('#swap1').addEventListener('click', () => $('#memory1').click());
$('#del0').addEventListener('click', () => { ++memToken; setMediaBusy(false); clearMemory(0); updateMediaUI(); paint(); });
$('#del1').addEventListener('click', () => { ++memToken; setMediaBusy(false); clearMemory(1); updateMediaUI(); paint(); });
$('#memory0').addEventListener('change', ev => pickMemory(0, ev.target));
$('#memory1').addEventListener('change', ev => pickMemory(1, ev.target));
$('#useArt').addEventListener('click', () => { showExample = false; updateMediaUI(); paint(); });
$('#watchExample').addEventListener('click', () => { if (!session) begin('example'); });
window.addEventListener('pagehide', () => {
 if (session) stopSession();
 ++memToken; setMediaBusy(false);
 clearAllMemories(); revoke();
});
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

if (!LIVE_OK) { $('#live').disabled = true; $('#live').title = 'Camera mode needs the local Node server — see README.'; }
$('#vidbtn').hidden = true;
updateMediaUI();
paint(); setMode('idle'); setStatus('');
