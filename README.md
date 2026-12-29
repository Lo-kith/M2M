# Mouth2Music

Browser-first web application that converts mouth sounds (humming, whistling, singing, beatboxing) into musical performances using traditional Digital Signal Processing (DSP), Web Audio API, and instrument playback—without AI APIs or cloud services.

## Current Status: Phase 1 — Recording Studio

Implemented in Phase 1:
- Next.js + TypeScript + Tailwind CSS dark studio layout (`Home`, `Studio`, `Instruments`, `My Creations`, `Settings`).
- On-demand microphone permission handling with error classification (`denied`, `unavailable`, `unsupported`, device busy).
- Automatic microphone track cleanup when recording ends or when leaving the Studio.
- Real-time mono PCM recording via `AudioWorklet` (with `ScriptProcessorNode` fallback), supporting Start, Stop, Pause, and Resume.
- Smooth `requestAnimationFrame` live waveform visualization and RMS level meter with zero React re-renders per frame.
- Recorded waveform overview with click-to-seek playback cursor.
- Web Audio playback engine (`AudioBufferSourceNode` + `GainNode`) with play/pause, restart, seek, volume, and mute controls.
- Uncompressed RIFF PCM WAV export (16-bit and 24-bit) preserving native sample rate.
- Session takes management (switch, rename, export, delete).
- Honest instrument status cards marking Piano, Acoustic Guitar, Flute, Nadhaswaram, Thavil, and Drums as coming soon until licensed assets are configured.

## Upcoming Phases

- **Phase 2**: YIN pitch detection engine, confidence gating, live pitch display.
- **Phase 3**: Frequency-to-MIDI conversion, note segmentation, MIDI export.
- **Phase 4**: Tone.js integration, Piano SoundFont, Flute, Guitar, and licensed Nadhaswaram samples.
- **Phase 5**: Beatbox/transient onset detection, rhythm estimation, Thavil and drum playback.
- **Phase 6**: Integrated studio with note editor (piano roll), recording history, and instrument switching.
- **Phase 7**: Performance optimization, audio accuracy testing, mobile polish, and documentation.

## Development

```bash
npm install
npm run dev
```

Verification commands:

```bash
npm run typecheck
npm run lint
npm run build
```
