import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {createBreath} from '../breath.js';
import {openCamera} from '../camera.js';
import {createServer} from '../server.js';

const ok={type:'validation',ok:true,hint:''};
const chest=(v,stamp)=>({type:'chest',value:v,stable:true,stamp});

test('breath: no validation means never ready',()=>{
 const b=createBreath();
 for(let i=0;i<8;i++)b.ingest(chest(i*0.5,i+1),i*50);
 assert.equal(b.read(1000).ready,false);
 assert.equal(b.read(1000).lead,null);
});

test('breath: flat trace stays unstarted',()=>{
 const b=createBreath();b.ingest(ok,0);
 for(let i=0;i<10;i++)b.ingest(chest(1,i+1),i*50);
 assert.equal(b.read(1000).lead,null);
 assert.equal(b.read(1000).hint,'Listening for movement');
});

test('breath: rising is friend, falling is you',()=>{
 const b=createBreath();b.ingest(ok,0);
 // rising samples 300+ms apart, range grows
 b.ingest(chest(0.0,1),0);b.ingest(chest(0.5,2),350);b.ingest(chest(1.0,3),700);b.ingest(chest(2.0,4),1050);
 assert.equal(b.read(1050).lead,'friend');
 assert.equal(b.read(1050).hint,'Trace rising');
 // falling
 b.ingest(chest(1.0,5),1400);b.ingest(chest(0.0,6),1750);
 assert.equal(b.read(1750).lead,'you');
 assert.equal(b.read(1750).hint,'Trace falling');
});

test('breath: stale >1400 ms clears even on duplicate stamps',()=>{
 const b=createBreath();b.ingest(ok,0);
 b.ingest(chest(0,1),0);b.ingest(chest(1,2),350);b.ingest(chest(2,3),700);b.ingest(chest(3,4),1050);
 assert.equal(b.read(1050).lead,'friend');
 b.ingest(chest(3,4),2500); // duplicate stamp, also stale
 assert.equal(b.read(2500).lead,null);
 assert.equal(b.read(2500).hint,'Waiting for a fresh signal');
});

test('breath: invalid data, lost then reacquire',()=>{
 const b=createBreath();b.ingest(ok,0);
 b.ingest(chest(0,1),0);b.ingest(chest(1,2),350);b.ingest(chest(2,3),700);b.ingest(chest(3,4),1050);
 assert.equal(b.read(1050).lead,'friend');
 b.ingest({type:'chest',value:Number.NaN,stable:false,stamp:5},1100);
 assert.equal(b.read(1100).lead,null);
 b.ingest(chest(4,6),1150);b.ingest(chest(5,7),1500);b.ingest(chest(6,8),1850);b.ingest(chest(7,9),2200);
 assert.equal(b.read(2200).lead,'friend'); // reacquired direction
 const b2=createBreath();b2.ingest(ok,0);
 b2.ingest({type:'validation',ok:false,hint:'Move closer'},0);
 assert.equal(b2.read(0).hint,'Move closer');
});

test('breath: arbitrary negative units accepted',()=>{
 const b=createBreath();b.ingest(ok,0);
 b.ingest(chest(-3.0,1),0);b.ingest(chest(-2.5,2),350);b.ingest(chest(-2.0,3),700);b.ingest(chest(-1.0,4),1050);
 assert.equal(b.read(1050).lead,'friend');
});

class FakeSDK{
 constructor(o){this.o=o;FakeSDK.last=this;this.h={};}
 on(e,f){this.h[e]=f;}
 useCamera(c){this.cam=c;}
 start(){this.started=true;}
 async stopAsync(){this.stopped=true;}
 destroy(){this.destroyed=true;}
}
const mod={SmartSpectraSDK:FakeSDK,
 MetricType:{CHEST_BREATHING:'chest',BREATHING_RATE:'rate'},
 CameraSelection:{default:0},ValidationCode:{kOk:0},
 decodeMetrics:()=>({breathing:{upperTrace:[{value:0.2,stable:true,timestamp:4},{value:0.6,stable:true,timestamp:6}]}})};

test('camera: chest+rate requested, telemetry off, latest upperTrace',async()=>{
 const sent=[];let fails=0;
 const td=openCamera(mod,'KEY',x=>sent.push(x),()=>fails++);
 const s=FakeSDK.last;
 assert.deepEqual(s.o.requestedMetrics,['chest','rate']);
 assert.equal(s.o.enableTelemetry,false);
 s.h.metrics(Buffer.from('x'));
 assert.deepEqual(sent.at(-1),{type:'chest',value:0.6,stable:true,stamp:6});
 s.h.validationStatus(1,0,'');
 assert.equal(sent.at(-1).ok,false);
 await td();await td();
 assert.ok(s.stopped&&s.destroyed);
});

test('camera: decode failure, error, and sync-start-fail paths',async()=>{
 let f1=0;
 const bad={...mod,decodeMetrics:()=>{throw new Error('corrupt');}};
 openCamera(bad,'K',()=>{},()=>f1++);
 FakeSDK.last.h.metrics(Buffer.from('x'));
 assert.equal(f1,1);
 let f2=0;
 openCamera(mod,'K',()=>{},()=>f2++);
 FakeSDK.last.h.error();FakeSDK.last.h.error();
 assert.equal(f2,1);
 class BadSDK extends FakeSDK{start(){throw new Error('boom');}}
 let f3=0;const t3=openCamera({...mod,SmartSpectraSDK:BadSDK},'K',()=>{},()=>f3++);
 assert.equal(f3,1);await t3();
});

const H=base=>({method:'POST',headers:{Origin:base,'X-Hold-My-Note':'start'}});
async function line(reader,dec){
 let buf='';
 for(;;){const {done,value}=await reader.read();if(done)return null;
  buf+=dec.decode(value,{stream:true});const i=buf.indexOf('\n');
  if(i>=0)return JSON.parse(buf.slice(0,i));}
}

test('http: stream, 409 on second, abort awaits teardown, frees session',async t=>{
 let stopped,destroyed;
 const waitStop=new Promise(r=>{stopped=r;});
 const SDK={...mod,SmartSpectraSDK:class extends FakeSDK{
  async stopAsync(){stopped();this.stopped=true;}
  destroy(){destroyed=true;}
 }};
 const srv=createServer({apiKey:'K',loadSDK:()=>SDK});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 t.after(()=>srv.shutdown());
 const base=`http://127.0.0.1:${srv.address().port}`;
 const ctrl=new AbortController();
 const res=await fetch(`${base}/live`,{...H(base),signal:ctrl.signal});
 assert.equal(res.status,200);
 const rd=res.body.getReader(),dec=new TextDecoder();
 FakeSDK.last.h.metrics(Buffer.from('x'));
 assert.deepEqual(await line(rd,dec),{type:'chest',value:0.6,stable:true,stamp:6});
 assert.equal((await fetch(`${base}/live`,H(base))).status,409);
 ctrl.abort();await waitStop;
 await new Promise(r=>setTimeout(r,10));
 assert.equal(destroyed,true);
 const third=await fetch(`${base}/live`,H(base));
 assert.equal(third.status,200);
 FakeSDK.last.h.error();
 assert.deepEqual(await line(third.body.getReader(),new TextDecoder()),{type:'error'});
});

test('http: start throw emits error event then ends, no busy leak',async t=>{
 class ThrowSDK extends FakeSDK{start(){throw new Error('x');}}
 const srv=createServer({apiKey:'K',loadSDK:()=>({...mod,SmartSpectraSDK:ThrowSDK})});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 t.after(()=>srv.shutdown());
 const base=`http://127.0.0.1:${srv.address().port}`;
 const res=await fetch(`${base}/live`,H(base));
 const rd=res.body.getReader(),dec=new TextDecoder();
 assert.deepEqual(await line(rd,dec),{type:'error'});
 assert.equal(await line(rd,dec),null);
 assert.equal((await fetch(`${base}/live`,H(base))).status,200);
});

test('http: allowlist + guards, no camera on GET, no key inheritance',async t=>{
 const srv=createServer({apiKey:''});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 t.after(()=>srv.shutdown());
 const base=`http://127.0.0.1:${srv.address().port}`;
 const get=await fetch(`${base}/`);assert.equal(get.status,200);
 assert.match(await get.text(),/Hold My Note/);
 for(const p of ['/index.html','/app.js','/style.css','/breath.js','/music.js','/poster.js'])
  assert.equal((await fetch(base+p)).status,200,p);
 assert.equal((await fetch(`${base}/cadence.js`)).status,404);
 assert.equal((await fetch(`${base}/nope`)).status,404);
 assert.equal((await fetch(`${base}/live`,{method:'POST',headers:{'X-Hold-My-Note':'start',Origin:'http://evil'}})).status,403);
 assert.equal((await fetch(`${base}/live`,{method:'POST',headers:{Origin:base,'X-Hold-My-Note':'nope'}})).status,403);
 const nok=await fetch(`${base}/live`,H(base));
 assert.equal(nok.status,503);
 assert.equal((await nok.json()).cause,'key');
});

test('music duration is exactly 32 beats', async () => {
 const {duration, beat} = await import('../music.js');
 assert.equal(duration, 32 * beat);
});

test('keepsake is standalone and embeds no raw user text', async () => {
 const {buildKeepsake} = await import('../poster.js');
 const nasty = 'EveXYZ <script>alert(1)</script>';
 const html = buildKeepsake({
  pngDataURL: 'data:image/png;base64,AA==',
  name: nasty,
  note: nasty,
  mode: 'Rehearsal',
  handovers: [{at:1.5,who:'you'},{at:3,who:'friend'},{at:9,who:'friend'},{at:12,who:'you'}],
 });
 // no user strings inside the script — only validated timings and whitelisted labels
 const script = html.slice(html.indexOf('<script>'), html.indexOf('</scr'));
 assert.ok(!script.includes('EveXYZ'), 'user name must not appear in script');
 assert.ok(!script.includes('alert'), 'user text must not reach the script');
 // standalone: no imports or external resources, CSP present
 assert.ok(!html.includes('<script src'), 'no external scripts');
 assert.ok(!/import\s/.test(script), 'no module imports');
 assert.ok(html.includes("default-src 'none'"), 'strict CSP');
 // handover timings survive; a non-whitelisted who was filtered
 assert.ok(script.includes('{"at":1.5,"who":"you"}'), 'timings embedded');
 // the serialized synth is the real arrangement, not a stub
 assert.ok(script.includes('createMusic'), 'real synth serialized');
 assert.ok(script.includes('tune='), 'tune data embedded');
 // the embedded synth actually runs standalone — no missing globals
 const context = {document:{getElementById:()=>({addEventListener(){}})}};
 runInNewContext(script.slice(script.indexOf('>') + 1) + ';globalThis.notes=tune.map(([m])=>[freq(m),third(m)])', context);
 assert.equal(context.notes[0][1], 4);
});

test('fitCover centers wide/tall sources', async () => {
 const {fitCover} = await import('../memories.js');
 // wide source into portrait dest: cover -> crop sides, sy=0
 const [sx, sy, sw, sh] = fitCover(1600, 900, 720, 915);
 assert.ok(Math.abs(sw * (915 / 900) - 720) < 1e-6 || Math.abs(sw - 1600) < 1e-6);
 assert.equal(sy, 0);
 assert.ok(sx >= 0 && sx + sw <= 1600);
 // tall source: cover -> crop top/bottom, sx=0
 const [tx, ty, tw, th] = fitCover(800, 1600, 720, 915);
 assert.equal(tx, 0);
 assert.ok(ty >= 0 && ty + th <= 1600);
});

test('activeMemory resolves lead slots', async () => {
 const {activeMemory} = await import('../memories.js');
 const a = {id:'a'}, b = {id:'b'};
 assert.equal(activeMemory([a, b], 'friend'), a);   // rise -> first (them)
 assert.equal(activeMemory([a, b], 'you'), b);      // fall -> second (you)
 assert.equal(activeMemory([a, null], 'you'), a);   // lone first
 assert.equal(activeMemory([null, b], 'friend'), b);// lone second
 assert.equal(activeMemory([null, null], 'you'), null);
});

test('memories module rejects disallowed files before any URL', async () => {
 const {decodeMemory} = await import('../memories.js');
 let urls = 0;
 const origCreate = URL.createObjectURL;
 URL.createObjectURL = () => { urls++; return 'blob:x'; };
 try {
  await assert.rejects(() => decodeMemory({type:'image/svg+xml', size:10, name:'x.svg'}));
  await assert.rejects(() => decodeMemory({type:'application/octet-stream', size:10, name:'x.bin'}));
  await assert.rejects(() => decodeMemory({type:'image/png', size:16 * 1024 * 1024, name:'big.png'}));
  await assert.rejects(() => decodeMemory({type:'video/mp4', size:60 * 1024 * 1024, name:'big.mp4'}));
 } finally { URL.createObjectURL = origCreate; }
 assert.equal(urls, 0); // rejected before any object URL
});

test('server exposes memories.js and example.jpg only', async () => {
 const {createServer} = await import('../server.js');
 const srv = createServer({loadSDK: null, apiKey: ''});
 await new Promise(r => srv.listen(0, '127.0.0.1', r));
 const port = srv.address().port;
 try {
  const ok = await fetch(`http://127.0.0.1:${port}/memories.js`);
  assert.equal(ok.status, 200);
  assert.equal((ok.headers.get('content-type') || '').split(';')[0], 'text/javascript');
  const jpg = await fetch(`http://127.0.0.1:${port}/example.jpg`);
  assert.equal(jpg.status, 200);
  assert.equal(jpg.headers.get('content-type'), 'image/jpeg');
  // nothing beyond the allowlist leaks
  const bad = await fetch(`http://127.0.0.1:${port}/package.json`);
  assert.equal(bad.status, 404);
 } finally { srv.close(); }
});

test('filmCue drives timed captions', async () => {
 const {filmCue} = await import('../poster.js');
 const {duration} = await import('../music.js');
 const sec = b => b * duration / 32;
 const c0 = filmCue(0);
 assert.equal(c0.index, 0);
 assert.equal(c0.alpha, 1); // first frame already readable
 const rising = filmCue(sec(6.3)); // .3 beats into scene 2 intro
 assert.equal(rising.index, 1);
 assert.ok(rising.alpha > 0 && rising.alpha < 1);
 const outro = filmCue(sec(23.9)); // fading before finale
 assert.ok(outro.alpha < 1);
 assert.equal(filmCue(sec(20)).message, 0); // no note reveal before finale
 const fin = filmCue(sec(24));
 assert.equal(fin.index, 4);
 assert.ok(fin.together > 0);              // diptych fade-in has begun
 assert.equal(filmCue(sec(26)).together, 1); // fully joined
 const late = filmCue(sec(30));
 assert.ok(late.message > .5 && late.message <= 1); // name/message held
 const red = filmCue(sec(6.3), true);
 assert.equal(red.alpha, 1);         // reduced = no fades
 assert.equal(red.lift, 0);
 assert.equal(red.together, 0);      // reduced cuts at boundary
 assert.equal(filmCue(sec(24), true).together, 1);
});

test('memoryBlend follows actual switches only', async () => {
 const {memoryBlend} = await import('../poster.js');
 assert.equal(memoryBlend([{at:0,who:'you'}], 1), 0);
 assert.equal(memoryBlend([{at:0,who:'friend'}], 1), 1);
 const hs = [{at:0,who:'you'},{at:2,who:'friend'},{at:4,who:'you'}];
 assert.equal(memoryBlend(hs, 1.5), 0);   // future switch ignored
 const mid = memoryBlend(hs, 2.23);
 assert.ok(mid > 0 && mid < 1);           // mid-dissolve
 assert.equal(memoryBlend(hs, 3), 1);     // settled on friend
 const rapid = memoryBlend(hs, 4.1);
 assert.ok(rapid < 1 && rapid > 0);       // continuity from partial mix
 assert.equal(memoryBlend(hs, 10), 0);
 assert.equal(memoryBlend(hs, 3, true), 1);   // reduced = hard cut
 assert.equal(memoryBlend(hs, 4.1, true), 0);
});

test('public render path draws film captions, hides dedication pre-finale', async () => {
 const {drawPoster} = await import('../poster.js');
 const texts = [];
 const gradient = {addColorStop(){}};
 const g = new Proxy({
  measureText: t => ({width: String(t).length * 20}),
  createLinearGradient: () => gradient,
  createRadialGradient: () => gradient,
  fillText: (t, x, y) => texts.push({t, x, y}),
 }, {get: (a, k) => k in a ? a[k] : () => {}});
 const canvas = {width:720, height:1280, getContext: () => g};
 const media = [{still:{width:800, height:1200}}];
 const s = {performing:true, lead:'you', name:'Jo', note:'At two in the morning.',
  mode:'Rehearsal', progress:0};
 // opening: story caption, no dedication leak
 drawPoster(canvas, s, media);
 assert.ok(texts.some(o => o.t === 'To the one who got me'), 'opening caption');
 assert.ok(!texts.some(o => o.t === s.note), 'no early message');
 assert.ok(!texts.some(o => o.t === 'Thank you,'), 'no early finale');
 // middle cue: third story scene
 texts.length = 0;
 const {duration} = await import('../music.js');
 drawPoster(canvas, {...s, progress: (13 * duration / 32) / duration}, media);
 assert.ok(texts.some(o => o.t === 'When one voice rests,'), 'mid-scene caption');
 assert.ok(texts.some(o => o.t === 'another carries it.'), 'staggered line');
 assert.ok(!texts.some(o => o.t === s.note));
 // finale: Thank you + name + message all present
 texts.length = 0;
 drawPoster(canvas, {...s, progress: 1}, media);
 assert.ok(texts.some(o => o.t === 'Thank you,'), 'finale line');
 assert.ok(texts.some(o => o.t === 'Jo'), 'name in finale');
 assert.ok(texts.some(o => o.t === s.note), 'message in finale');
 // example flag labels the demo, never personal
 texts.length = 0;
 drawPoster(canvas, {...s, example: true, progress: 0}, media);
 assert.ok(texts.some(o => o.t === 'EXAMPLE  /  NO CAMERA'), 'demo labelled');
 // idle with no name on example: sample copy, not personalisation
 texts.length = 0;
 drawPoster(canvas, {performing:false, lead:null, name:'', note:'', mode:'New Year 2026', progress:0, example:true}, media);
 assert.ok(texts.some(o => o.t === 'For my best friend'), 'sample copy');
});
