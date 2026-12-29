# Mouth2Music

Browser-first music-production web application that converts sounds made with your mouth (humming, whistling, singing, beatboxing) into musical performances using pure Digital Signal Processing (DSP), Web Audio API, Tone.js, and MIDI/WAV export—with **zero AI APIs, zero cloud services, and zero paid dependencies**.

## Features Implemented (Phases 1–8)

### Phase 1 — Recording Studio
- On-demand microphone capture (`getUserMedia`) with error classification (`denied`, `unavailable`, `unsupported`, device busy) and multi-mic selector.
- Mono PCM recording via `AudioWorklet` (inline revocable Blob URL with `ScriptProcessorNode` fallback), supporting Start, Stop, Pause, and Resume.
- Automatic microphone track release on recording stop and route unmount.
- Smooth `requestAnimationFrame` live waveform visualization, dB/RMS input level meter, recording timer, and recorded peak overview waveform with click-to-seek.
- Web Audio playback (`AudioBufferSourceNode` + `GainNode`) with play/pause, restart, seek, volume, and mute controls.
- Standard RIFF PCM WAV export (16-bit and 24-bit) preserving native sample rate.

### Phase 2 — Instrument Library
- 10 instruments across two categories:
  - **Melody**: Piano, Acoustic Guitar, Bansuri, Nadhaswaram, Violin, Saxophone
  - **Percussion**: Thavil, Tabla, Mridangam, Drum Kit
- Search, category filtering, active instrument selection synced globally with Studio.
- Strict asset transparency: every instrument displays its exact source, license, attribution, local folder (`public/instruments/<id>/`), and availability status.
- In-browser local sample importer (`Load Sample`) allowing users to attach their own licensed WAV/MP3/OGG recordings per instrument immediately.
- Optional, explicitly labeled **DSP Ref** fallback preview so users can audition melodies/rhythms before loading real instrument samples.

### Phase 3 — Melody Detection Engine
- **YIN** fundamental frequency detector (difference function, CMNDF, absolute threshold search, parabolic interpolation).
- **Normalized Autocorrelation** alternative algorithm selectable in Studio.
- **Radix-2 Cooley-Tukey FFT** and spectral feature extraction (centroid, band energy ratios, flatness, flux, zero-crossing rate).
- Silence gating, confidence filtering, and median pitch smoothing to suppress octave errors and jitter.
- Real-time live pitch meter (`Note`, `Hz`, `cents`, `confidence`) while recording.

### Phase 4 — Music Conversion & Piano Roll Editor
- Equal-temperament conversion (`midi = 69 + 12 * log2(f / 440)` and inverse).
- Note segmentation merging consecutive frames of sustained notes, bridging brief glitches, and rejecting short micro-blips.
- Instrument-independent `MusicEvent` representation (`midiNote`, `noteName`, `frequency`, `startTime`, `duration`, `velocity`, `confidence`).
- Interactive **Piano Roll** editor: click to select/audition, drag to move pitch/timing, raise/lower pitch, adjust duration, delete notes, double-click grid to add notes.
- Transpose (`-24` to `+24` semitones), quantization, tempo scaling (`0.5×`–`2.0×`), Undo/Redo, and Reset.

### Phase 5 — Instrument Playback Engine
- Tone.js context unlock + Web Audio multi-sample scheduler with `AudioBuffer` caching and pitch-shifting (`playbackRate = 2^((target - root)/12)`).
- Instant instrument switching without re-recording.
- Loop playback and live synchronized playhead.

### Phase 6 — Beatbox & Percussion Engine
- Spectral-flux + short-time energy onset detector with adaptive local thresholding and refractory gating.
- Approximate DSP sound classification: `kick`, `bass`, `snare`, `hihat`, `other`.
- Inter-onset interval (IOI) histogram tempo estimator (BPM + confidence).
- Interactive multi-lane **Rhythm Timeline** with playable drum pads mapped to **Thavil**, **Tabla**, **Mridangam**, and **Drum Kit**, hit creation/deletion, and category reassignment.

### Phase 7 — Complete Studio, Exports & Local Persistence
- Unified Recording + Analysis + Editing + Playback + Export workflow.
- **Standard MIDI File (SMF Format 0)** binary export (`.mid`) for both melody (Channel 1) and percussion (GM Channel 10).
- **Converted WAV Export** rendered offline via `OfflineAudioContext`.
- **IndexedDB** local project storage to save, list, reopen, and delete full projects (audio blob + events + instrument + settings) in **My Library**.

### Phase 8 — Workers, Testing & Architecture
- Off-main-thread Web Worker (`src/workers/audio-analysis.worker.ts`) for melody and percussion analysis, with graceful main-thread fallback.
- Vitest unit test suite covering frequency/MIDI conversion, YIN/autocorrelation pitch detection, silence rejection, note segmentation, SMF MIDI encoding, onset detection, percussion classification, and tempo estimation.

## Instrument Asset Sources & Licenses

No unverified proprietary audio files are bundled in this repository. To enable authentic multi-sampled playback, place properly licensed assets in the corresponding `public/instruments/<id>/` folder (or load them live in the **Instruments** page):

| Instrument | Recommended Source | License |
| --- | --- | --- |
| Piano | Salamander Grand Piano / FluidR3_GM | CC-BY 3.0 / MIT |
| Acoustic Guitar | FluidR3_GM (`acoustic_guitar_steel`) | MIT |
| Violin | VCSL / VSCO 2 CE / FluidR3_GM | CC0 / MIT |
| Saxophone | FluidR3_GM (`alto_sax`) | MIT |
| Drum Kit | FluidR3_GM Standard Kit / VCSL | MIT / CC0 |
| Bansuri | Verified CC0/CC-BY recordings (e.g. Freesound) | CC0 / CC-BY |
| Nadhaswaram | Licensed authentic Nadhaswaram recordings | TBD |
| Thavil | Licensed authentic Thavil stroke recordings | TBD |
| Tabla | Verified CC0/CC-BY tabla bol datasets | CC0 / CC-BY |
| Mridangam | CompMusic Mridangam Dataset / CC0 strokes | Verify license |

## Known Limitations

- Authentic sample packs for Indian classical instruments (Nadhaswaram, Thavil, Tabla, Mridangam, Bansuri) and GM instruments are **not bundled** in the repo; they are honestly shown as unavailable until local licensed samples are supplied.
- DSP Reference Tone fallback uses pure oscillators/filtered noise strictly for previewing note sequences and rhythms—it is never labeled as a real instrument sample.
- Beatbox classification is heuristic DSP-based (band energy ratios, centroid, ZCR), not guaranteed recognition of every vocal articulation.
- Live pitch and recording workflows require a real microphone in a secure browser context (`localhost` or `https://`).
- Playwright end-to-end browser tests are not bundled yet.

## Development & Verification

```bash
npm install
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Browser Support

Modern Chromium (Chrome, Edge), Firefox, and Safari versions supporting Web Audio API, `getUserMedia`, `IndexedDB`, and Web Workers (`AudioWorklet` falls back gracefully to `ScriptProcessorNode` if unavailable).
