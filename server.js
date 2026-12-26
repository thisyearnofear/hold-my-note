import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, extname, join, resolve} from 'node:path';
import {openCamera} from './camera.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const FILES = {'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/breath.js':'breath.js','/music.js':'music.js','/poster.js':'poster.js','/memories.js':'memories.js','/example.jpg':'example.jpg'};
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg'};
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const require = createRequire(import.meta.url);

export function createServer({
 host = '127.0.0.1',
 port = 4318,
 loadSDK = () => require('@smartspectra/node-sdk'),
 apiKey = process.env.SMARTSPECTRA_API_KEY,
} = {}) {
 let session = null;
 const server = http.createServer(async (req, res) => {
  const expected = `${host}:${server.address()?.port ?? port}`;
  const safe = (code, body, type='application/json; charset=utf-8') => {
   res.writeHead(code, {'content-type':type,'cache-control':'no-store','content-security-policy':CSP});
   res.end(body);
  };
  if (req.headers.host !== expected) return safe(403, 'forbidden', 'text/plain');
  const url = req.url.split('?')[0];
  if (req.method === 'GET') {
   if (!Object.hasOwn(FILES, url)) return safe(404, 'not found', 'text/plain');
   try {
    const body = await readFile(join(ROOT, FILES[url]));
    res.writeHead(200, {'content-type':TYPES[extname(FILES[url])],'cache-control':'no-store','content-security-policy':CSP});
    res.end(body);
   } catch { safe(404, 'not found', 'text/plain'); }
   return;
  }
  if (req.method !== 'POST' || url !== '/live') return safe(404, 'not found', 'text/plain');
  if (req.headers.origin !== `http://${expected}` || req.headers['x-hold-my-note'] !== 'start')
   return safe(403, 'forbidden', 'text/plain');
  if (session) return safe(409, '{"cause":"busy"}');
  if (!apiKey) return safe(503, '{"cause":"key"}');
  let sdkModule;
  try { sdkModule = loadSDK(); }
  catch { return safe(503, '{"cause":"sdk"}'); }

  res.writeHead(200, {'content-type':'application/x-ndjson','cache-control':'no-store','content-security-policy':CSP});
  let closing, teardown;
  const send = event => { if (!closing && !res.destroyed) res.write(JSON.stringify(event)+'\n'); };
  const finish = () => closing ??= Promise.resolve().then(async () => {
   clearTimeout(timer);
   try { await teardown?.(); } finally { if (!res.destroyed) res.end(); session = null; }
  });
  const fail = () => { send({type:'error'}); void finish(); };
  session = {finish};
  const timer = setTimeout(finish, 120000);
  res.once('close', finish);
  res.flushHeaders();
  try { teardown = openCamera(sdkModule, apiKey, send, fail); } catch { fail(); }
 });
 server.shutdown = async () => { try { await session?.finish?.(); } catch {} server.close(); };
 return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
 const server = createServer();
 server.listen(4318, '127.0.0.1', () => console.log('Hold My Note on http://127.0.0.1:4318'));
 for (const sig of ['SIGINT','SIGTERM']) process.on(sig, async () => { await server.shutdown(); process.exit(0); });
}
