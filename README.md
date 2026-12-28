# Hold My Note

[Play the camera-free rehearsal](https://thisyearnofear.github.io/hold-my-note/) · [Watch the verified live demo](docs/hold-my-note-demo.mp4) · The live camera requires the local setup below.

*Who carried you through 2026?* In a choir, when one singer breathes, another
carries the note — [staggered breathing](https://www.choirplace.com/blogs/78/2556/how-to-sing-a-drone-of-staggeri).
This small standalone page turns that into a solo thank-you: pick a photo or
short clip of the two of you, and two synthesized voices sing **Auld Lang Syne**
(traditional melody, public domain; all synthesis is new, no copied recording),
the lead passing between "their" and "your" instrument as the visuals swap.
You make it alone — no call, nobody else needed. At the end you download a
poster PNG, a self-contained musical HTML card, and (where supported) a 9:16
video to send them.

Built by [@thisyearnofear](https://dev.to/thisyearnofear) for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).

## Which mode should I try?

| Mode | What drives the music | What you need |
| --- | --- | --- |
| Watch example | Simulated handovers in a sample film; no exports | A browser |
| Preview without camera | Automatic handovers or **Pass the note** | A name; photos or muted clips are optional |
| Use my breathing | SmartSpectra upper-chest movement | Local Node server, compatible camera, SDK, key and consent |

The recipient never needs to join. Only the third mode uses a camera. A downloaded film replays recorded switch timings, not a live sensor stream.

## Run the rehearsal (no camera, no SDK)

```sh
node server.js
```

Open http://127.0.0.1:4318 (not localhost) in the browser.

Choose **Watch example** for a labelled, non-exportable sample, or enter a name
and press **Preview without camera**. With two memories, put theirs first and
yours second. Choose **Pass the note** to switch instruments, then download the
result yourself. Or serve the eight allowlisted files
(`index.html`, `app.js`, `style.css`, `breath.js`, `music.js`, `poster.js`,
`memories.js`, `example.jpg`) from any static host — the preview works
anywhere; the camera button is disabled off the local origin so no API calls
are possible.

`example.jpg` is a labelled preview-only stock photo by
[_brunovisual on Pexels](https://www.pexels.com/photo/joyful-portrait-of-two-smiling-women-embracing-31744196/)
([license](https://www.pexels.com/license/)) — it is never exported and is
replaced by the concert artwork or your own memories.

## Live mode (camera)

Verified on this project's reference Mac: device readiness returned `ready`, a real chest-trace performance began after about seven seconds of warmup, recorded 12 handovers, and produced the 23.4-second export shown in the demo. Validation framing is required; the recording intentionally shows only application state, never the camera feed.


Use native Node 20+ on compatible hardware and follow the official SDK setup
([quickstart](https://presagetech.com/docs/smartspectra-sdk/nodejs/quickstart))
— multi-platform download, review size/permissions before installing. Use your
own key, never commit it. No key is needed for the preview or example.

```sh
npm install --no-save @smartspectra/node-sdk@3.5.0
printf 'SmartSpectra key: '; read -rs SMARTSPECTRA_API_KEY; printf '\n'; export SMARTSPECTRA_API_KEY
node server.js
```

Restart the server after setting the key. The SDK authenticates over the network
(may use credits). Telemetry is off (`enableTelemetry: false`). Press
**Use my breathing**, read the consent, agree. Live timing only: the trace
decides which part carries the melody in real time; no raw frames are saved and
nothing is sent automatically — you download and share the result yourself.
Valid face/chest framing is required before the musical gate opens; the warmup
notice tells you honestly, and there is no simulated handover in live.

## How it works

- The camera adapter requests `CHEST_BREATHING` + `BREATHING_RATE` and forwards
  only the latest `upperTrace` value, stability flag and timestamp — no raw
  video or audio reaches the browser. The SDK still checks the subscription online.
- `breath.js` classifies **relative chest-trace motion** only (rise → their
  instrument carries, fall → yours). It is not calibrated depth, rate or
  diagnosed breath phase — movement is a proxy, not proven breath direction.
  This is a solo build: the camera watches only you; the named person is never
  present and never filmed.
- Invalid framing, non-numeric input or >1.4 s-stale input pauses audio and
  clears the gate; fresh valid motion resumes. The trace's `stable` flag is
  inherited from breathing-rate confidence rather than measuring the movement
  trace itself, so the interaction treats the trace as an expressive control
  signal after framing validation — not as a stable respiration measurement.
  Stop aborts the stream and releases audio; hiding the page stops the session
  and releases the camera.
- Music: original Web Audio arrangement — warm reed/choir vs bright glass
  chime on two panned gain buses, `setTargetAtTime` crossfades, evolving
  chord bed, gentle delay + synthesized impulse reverb. No audio recording.
- Memories: up to two local photos or muted clips you pick (JPEG/PNG/WebP,
  MP4/WebM/MOV — photos ≤15 MB, clips ≤50 MB and ≤30 s). Decoded locally via
  `<input type=file>` object URLs into a downscaled ≤1280px still (and an
  optional muted looped clip for the preview/video). Clip audio is never in the
  mix — only the synthesized track. Exports embed stills only (posters/cards)
  or the captured poster canvas (video) — your media is never uploaded and
  object URLs are revoked on Remove/replace/leave. One photo alone works.
- Keepsakes: a 720×1280 poster PNG (Canvas 2D) and a standalone HTML card
  embedding the poster image plus a self-contained synth replaying only the
  captured lead-switch timings (`{at, who}`) — never the raw waveform. The
  card replays in any modern desktop browser with Web Audio support — no
  login or server needed. If chat apps block HTML, the PNG is the simple
  share path — it is a picture, not a video and contains no sound.
- The preview/export "film" is driven by the musical clock, not timers:
  `filmCue` times four story captions plus a "Thank you," finale starting at beat 24 of 32
  and `memoryBlend` cross-dissolves the memories only at the actually-recorded
  handovers. Two memories join in a two-up finale; one memory gets a bounded
  push-in/pull-back with a gliding accent. Reduced motion → fixed framing and
  hard cuts, no zoom or clip motion (export still carries motion where you
  explicitly ask for it). Timed captions are legible on mute.
- **Watch example** (idle only): plays the labelled stock-photo demo end to
  end — camera-free, simulated handovers, nothing exportable or saved.
- Optional video export (where MediaRecorder, AudioContext and
  `canvas.captureStream` are supported): clicking "Export video" replays the
  performance for ~22 s plus a ~1.5 s held dedication frame (~23.4 s total)
  while capturing the poster canvas plus the clean audio mix — no camera, no
  microphone, no upload. Stopping early or hiding the tab discards the take.
  Where unsupported, use ordinary screen capture; the PNG and card are
  unaffected either way. Clip audio is never in the mix.
- Exports happen only when you click; nothing uploads or persists. Downloads
  live only in the blob links on this page — revisit Edit or start a new
  performance and they are revoked; delete the files from your device at any
  time to erase them.

## Security and privacy

No account, no storage, no uploads. Inputs are not persisted; waveform samples
live only in memory and are never exported. Live needs SMARTSPECTRA_API_KEY in
the server process environment — it never reaches the browser. Official docs:
[metrics](https://presagetech.com/docs/smartspectra-sdk/nodejs/metrics) ·
[model cards & limitations](https://presagetech.com/docs/smartspectra-sdk/model-cards-and-limitations) ·
[telemetry & privacy](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy).

No clinical claims. Real-camera validation is pending; evidence plan: one
normal take + one step-out/dropout take, logged honestly including failures.

## Test

```sh
env -u SMARTSPECTRA_API_KEY node --test
```

The offline suite uses injected camera events. To verify live mode, expand **signal detail**, compare the moving trace with each musical change, then step out and back in. Check that progress pauses, recovers on fresh stable movement and that **Stop** releases the camera. No simulated run counts as a live measurement.

## Before committing

Install [Gitleaks](https://github.com/gitleaks/gitleaks) 8.30+ (`brew install gitleaks` on macOS). From the repository root, enable the checked-in hook once per clone:

```sh
git config --local core.hooksPath .githooks
git hook run pre-commit
```

The hook checks staged changes, blocks sensitive filenames and fails closed if the scanner is missing. It does not replace reviewing screenshots, binary files or the diff. For a redacted history scan, run `gitleaks git --config .gitleaks.toml --redact=100 --log-opts=--all`.
