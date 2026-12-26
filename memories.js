// Local user media slots — photos/clips chosen by the user, never uploaded.
// memories[0] = "Them", memories[1] = "You" when both are present.
export const memories = [null, null];

const IMG_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VID_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const IMG_EXT = /\.(jpe?g|png|webp)$/i;
const VID_EXT = /\.(mp4|webm|mov)$/i;
const IMG_MAX = 15 * 1024 * 1024;
const VID_MAX = 50 * 1024 * 1024;
const VID_MAX_SEC = 30;
const IMG_MAX_PX = 48e6;
const VID_EDGE_MAX = 4096;
const EDGE_MAX = 1280;
const LOAD_TIMEOUT = 10000;

export function activeMemory(items, lead) {
 return lead === 'you' && items[1] ? items[1] : items[0] || items[1] || null;
}

// cover-fit: src rect of (w,h) that fills (dw,dh); returns [sx,sy,sw,sh]
export function fitCover(w, h, dw, dh) {
 const s = Math.max(dw / w, dh / h);
 return [(w - dw / s) / 2, (h - dh / s) / 2, dw / s, dh / s];
}

// fit-inside: whole source visible inside (dw,dh), centered; returns [dx,dy,w,h]
export function fitInside(w, h, dw, dh) {
 const s = Math.min(dw / w, dh / h);
 return [(dw - w * s) / 2, (dh - h * s) / 2, w * s, h * s];
}

function stillOf(src, w, h) {
 const k = Math.min(1, EDGE_MAX / Math.max(w, h));
 const c = document.createElement('canvas');
 c.width = Math.max(1, Math.round(w * k));
 c.height = Math.max(1, Math.round(h * k));
 c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
 return c;
}

export function disposeEntry(e) {
 if (!e) return;
 try { if (e.clip) { e.clip.pause(); e.clip.removeAttribute('src'); e.clip.load(); } } catch {}
 try { URL.revokeObjectURL(e.url); } catch {}
 e.url = null; e.clip = null;
}

export function clearMemory(i) { disposeEntry(memories[i]); memories[i] = null; }
export function clearAllMemories() { for (let i = 0; i < 2; i++) clearMemory(i); }

function classify(file) {
 const t = (file.type || '').toLowerCase();
 if (IMG_TYPES.has(t)) return 'img';
 if (VID_TYPES.has(t)) return 'vid';
 if (!t) { // type empty -> extension fallback only
  if (IMG_EXT.test(file.name || '')) return 'img';
  if (VID_EXT.test(file.name || '')) return 'vid';
 }
 return null;
}

async function decodeImage(url) {
 const img = new Image();
 const p = new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('decode timeout')), LOAD_TIMEOUT);
  img.onload = () => { clearTimeout(to); res(); };
  img.onerror = () => { clearTimeout(to); rej(new Error('decode failed')); };
 });
 img.src = url;
 await p;
 const w = img.naturalWidth, h = img.naturalHeight;
 if (!Number.isFinite(w) || !Number.isFinite(h) || w < 8 || h < 8) throw new Error('bad dimensions');
 if (w * h > IMG_MAX_PX) throw new Error('photo is too large');
 const still = stillOf(img, w, h);
 img.src = '';
 return {url, still, clip: null, w, h};
}

async function decodeVideo(url) {
 const v = document.createElement('video');
 v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
 try {
  const p = new Promise((res, rej) => {
   const to = setTimeout(() => rej(new Error('decode timeout')), LOAD_TIMEOUT);
   v.onloadeddata = () => { clearTimeout(to); res(); };
   v.onerror = () => { clearTimeout(to); rej(new Error('decode failed')); };
  });
  v.src = url;
  await p;
  const w = v.videoWidth, h = v.videoHeight, dur = v.duration;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 8 || h < 8) throw new Error('bad dimensions');
  if (w > VID_EDGE_MAX || h > VID_EDGE_MAX) throw new Error('clip is too large');
  if (!Number.isFinite(dur) || dur <= 0 || dur > VID_MAX_SEC) throw new Error('clip must be 30 s or shorter');
  const still = stillOf(v, w, h);
  return {url, still, clip: v, w, h};
 } catch (e) {
  try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
  throw e;
 }
}

export async function decodeMemory(file) {
 const kind = classify(file);
 if (!kind) throw new Error('JPEG, PNG, WebP, MP4, WebM or MOV only');
 if (!file.size) throw new Error('empty file');
 const max = kind === 'img' ? IMG_MAX : VID_MAX;
 if (file.size > max) throw new Error(kind === 'img' ? 'photo must be under 15 MB' : 'clip must be under 50 MB');
 const url = URL.createObjectURL(file);
 try {
  return kind === 'img' ? await decodeImage(url) : await decodeVideo(url);
 } catch (e) {
  try { URL.revokeObjectURL(url); } catch {}
  throw e;
 }
}

// Swap a decoded entry into a slot; disposes the previous entry.
export function setMemory(i, entry) {
 disposeEntry(memories[i]);
 memories[i] = entry;
}

export function stopClips() {
 for (const m of memories) {
  if (m && m.clip) { try { m.clip.pause(); m.clip.currentTime = 0; } catch {} }
 }
}
export function pauseClips() {
 for (const m of memories) if (m && m.clip) { try { m.clip.pause(); } catch {} }
}
export function playClips(onFail) {
 for (const m of memories) {
  if (m && m.clip) {
   try { m.clip.currentTime = 0; m.clip.play().catch(() => onFail && onFail()); } catch { if (onFail) onFail(); }
  }
 }
}
export function resumeClips(onFail) {
 for (const m of memories) {
  if (m && m.clip) { try { m.clip.play().catch(() => onFail && onFail()); } catch { if (onFail) onFail(); } }
 }
}
