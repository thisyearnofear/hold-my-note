// Live SmartSpectra camera adapter. SDK is injected so tests run without it.
// Requests chest breathing only — no raw video, no other metrics, no mic.
export function openCamera({SmartSpectraSDK, MetricType, CameraSelection, ValidationCode, decodeMetrics}, apiKey, send, fail) {
 const sdk = new SmartSpectraSDK({
  apiKey,
  requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE],
  enableTelemetry: false,
  enableAccumulatedOutput: false,
 });
 let cleanup, failed = false;
 const teardown = () => cleanup ??= Promise.resolve().then(async () => {
  try { await sdk.stopAsync(); } catch {}
  try { await sdk.destroy(); } catch {}
 });
 const failOnce = () => { if (!failed) { failed = true; fail(); } };
 try {
  sdk.on('validationStatus', (code, ts, hint) => send({
   type: 'validation',
   ok: code === ValidationCode.kOk,
   hint: code === ValidationCode.kOk ? '' : String(hint || 'Centre your face and chest'),
  }));
  sdk.on('metrics', buf => {
   try {
    const r = decodeMetrics(buf)?.breathing?.upperTrace?.at(-1);
    if (r) send({type:'chest', value:r.value, stable:r.stable===true, stamp:Number(r.timestamp)});
   } catch { failOnce(); }
  });
  sdk.on('error', () => { teardown(); failOnce(); });
  sdk.useCamera(CameraSelection.default);
  const started = sdk.start();
  if (started && typeof started.catch === 'function')
   started.catch(() => { teardown(); failOnce(); });
 } catch {
  teardown();
  failOnce();
 }
 return teardown;
}
