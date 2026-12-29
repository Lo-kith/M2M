import * as Tone from "tone";
import type { MusicEvent, PercussionCategory, PercussionEvent } from "@/types/music";
import { midiToFrequency } from "@/lib/music/note-to-frequency";
import {
  findNearestMelodySample,
  findPercussionSample,
} from "@/lib/instruments/sample-cache";

export type PlaybackEngineMode = "samples" | "reference-dsp";

interface ActivePlaybackHandle {
  stop: () => void;
}

function scheduleReferenceMelodyNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  midiNote: number,
  startTime: number,
  duration: number,
  velocity: number,
  instrumentHint: string
): AudioNode[] {
  const freq = midiToFrequency(midiNote);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  // Gentle timbral differentiation purely for reference auditioning — NOT claiming real instrument samples.
  if (instrumentHint === "bansuri" || instrumentHint === "flute") {
    osc.type = "sine";
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(4000, freq * 4), startTime);
  } else if (instrumentHint === "violin" || instrumentHint === "saxophone" || instrumentHint === "nadaswaram") {
    osc.type = "sawtooth";
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(2800, freq * 3.2), startTime);
  } else {
    osc.type = "triangle";
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(3500, freq * 5), startTime);
  }

  osc.frequency.setValueAtTime(freq, startTime);

  const safeDur = Math.max(0.06, duration);
  const peakGain = Math.min(0.45, Math.max(0.06, velocity * 0.35));
  const attack = Math.min(0.025, safeDur * 0.25);
  const release = Math.min(0.08, safeDur * 0.35);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
  gain.gain.setValueAtTime(peakGain * 0.82, Math.max(startTime + attack, startTime + safeDur - release));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDur);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + safeDur + 0.02);

  return [osc, filter, gain];
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSeconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSeconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleReferencePercussionHit(
  ctx: BaseAudioContext,
  destination: AudioNode,
  category: PercussionCategory,
  startTime: number,
  intensity: number
): AudioNode[] {
  const nodes: AudioNode[] = [];
  const level = Math.min(0.65, Math.max(0.12, intensity * 0.55));

  if (category === "kick" || category === "bass") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    const startFreq = category === "kick" ? 150 : 105;
    const endFreq = category === "kick" ? 42 : 55;
    const dur = category === "kick" ? 0.18 : 0.26;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + dur * 0.7);
    gain.gain.setValueAtTime(level, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
    nodes.push(osc, gain);
  } else if (category === "hihat") {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.09);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(6500, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * 0.5, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.08);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(startTime);
    noise.stop(startTime + 0.09);
    nodes.push(noise, filter, gain);
  } else {
    // snare / other
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.15);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(category === "snare" ? 2100 : 1400, startTime);
    filter.Q.setValueAtTime(1.2, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * 0.7, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(startTime);
    noise.stop(startTime + 0.15);
    nodes.push(noise, filter, gain);
  }

  return nodes;
}

export function scheduleMelodySequence(
  ctx: BaseAudioContext,
  destination: AudioNode,
  events: MusicEvent[],
  options: {
    instrumentId: string;
    startOffset: number;
    tempoRatio: number;
    transposeSemitones: number;
    volume: number;
    useReferenceDsp: boolean;
  }
): { duration: number; engineUsed: PlaybackEngineMode; nodes: AudioNode[] } {
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, options.volume));
  master.connect(destination);

  const tempoRatio = Math.max(0.25, Math.min(3, options.tempoRatio || 1));
  let usedSamples = false;
  let maxEnd = 0;
  const nodes: AudioNode[] = [master];

  for (const event of events) {
    const startTime = options.startOffset + event.startTime / tempoRatio;
    const duration = Math.max(0.05, event.duration / tempoRatio);
    const targetMidi = Math.min(108, Math.max(12, event.midiNote + options.transposeSemitones));

    const sample = findNearestMelodySample(options.instrumentId, targetMidi);
    if (sample) {
      usedSamples = true;
      const src = ctx.createBufferSource();
      src.buffer = sample.buffer;
      const rootMidi = sample.midiNote ?? 60;
      src.playbackRate.value = Math.pow(2, (targetMidi - rootMidi) / 12);

      const noteGain = ctx.createGain();
      const peak = Math.min(1, Math.max(0.1, event.velocity));
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(peak, startTime + 0.01);
      noteGain.gain.setValueAtTime(peak, startTime + Math.max(0.02, duration - 0.06));
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.05);

      src.connect(noteGain);
      noteGain.connect(master);
      src.start(startTime);
      src.stop(startTime + duration + 0.07);
      nodes.push(src, noteGain);
      maxEnd = Math.max(maxEnd, event.startTime / tempoRatio + duration + 0.08);
    } else if (options.useReferenceDsp) {
      const refNodes = scheduleReferenceMelodyNote(
        ctx,
        master,
        targetMidi,
        startTime,
        duration,
        event.velocity,
        options.instrumentId
      );
      nodes.push(...refNodes);
      maxEnd = Math.max(maxEnd, event.startTime / tempoRatio + duration + 0.05);
    }
  }

  return {
    duration: maxEnd,
    engineUsed: usedSamples ? "samples" : "reference-dsp",
    nodes,
  };
}

export function schedulePercussionSequence(
  ctx: BaseAudioContext,
  destination: AudioNode,
  events: PercussionEvent[],
  options: {
    instrumentId: string;
    startOffset: number;
    tempoRatio: number;
    volume: number;
    useReferenceDsp: boolean;
  }
): { duration: number; engineUsed: PlaybackEngineMode; nodes: AudioNode[] } {
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, options.volume));
  master.connect(destination);

  const tempoRatio = Math.max(0.25, Math.min(3, options.tempoRatio || 1));
  let usedSamples = false;
  let maxEnd = 0;
  const nodes: AudioNode[] = [master];

  for (const event of events) {
    const startTime = options.startOffset + event.startTime / tempoRatio;
    const sample = findPercussionSample(options.instrumentId, event.category);

    if (sample) {
      usedSamples = true;
      const src = ctx.createBufferSource();
      src.buffer = sample.buffer;
      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, Math.max(0.15, event.intensity));
      src.connect(gain);
      gain.connect(master);
      src.start(startTime);
      nodes.push(src, gain);
      maxEnd = Math.max(
        maxEnd,
        event.startTime / tempoRatio + Math.min(sample.buffer.duration, 1.5)
      );
    } else if (options.useReferenceDsp) {
      const refNodes = scheduleReferencePercussionHit(
        ctx,
        master,
        event.category,
        startTime,
        event.intensity
      );
      nodes.push(...refNodes);
      maxEnd = Math.max(maxEnd, event.startTime / tempoRatio + 0.3);
    }
  }

  return {
    duration: maxEnd,
    engineUsed: usedSamples ? "samples" : "reference-dsp",
    nodes,
  };
}

/**
 * Ensures Tone.js audio context is unlocked on user interaction.
 */
export async function ensurePlaybackContext(): Promise<AudioContext> {
  await Tone.start();
  return Tone.getContext().rawContext as AudioContext;
}

export async function previewSingleMelodyNote(
  instrumentId: string,
  midiNote: number,
  volume = 0.8,
  useReferenceDsp = true
): Promise<PlaybackEngineMode> {
  const ctx = await ensurePlaybackContext();
  const scheduled = scheduleMelodySequence(
    ctx,
    ctx.destination,
    [
      {
        id: "preview",
        midiNote,
        noteName: "",
        frequency: midiToFrequency(midiNote),
        startTime: 0,
        duration: 0.45,
        velocity: 0.8,
        confidence: 1,
      },
    ],
    {
      instrumentId,
      startOffset: ctx.currentTime + 0.01,
      tempoRatio: 1,
      transposeSemitones: 0,
      volume,
      useReferenceDsp,
    }
  );
  return scheduled.engineUsed;
}

export async function previewSinglePercussionHit(
  instrumentId: string,
  category: PercussionCategory,
  volume = 0.8,
  useReferenceDsp = true
): Promise<PlaybackEngineMode> {
  const ctx = await ensurePlaybackContext();
  const scheduled = schedulePercussionSequence(
    ctx,
    ctx.destination,
    [
      {
        id: "preview-hit",
        category,
        startTime: 0,
        duration: 0.2,
        intensity: 0.9,
        confidence: 1,
        features: {
          centroidHz: 0,
          lowEnergyRatio: 0,
          midEnergyRatio: 0,
          highEnergyRatio: 0,
          zeroCrossingRate: 0,
        },
      },
    ],
    {
      instrumentId,
      startOffset: ctx.currentTime + 0.01,
      tempoRatio: 1,
      volume,
      useReferenceDsp,
    }
  );
  return scheduled.engineUsed;
}

export async function playInstrumentSequence(options: {
  mode: "melody" | "percussion";
  instrumentId: string;
  melodyEvents: MusicEvent[];
  percussionEvents: PercussionEvent[];
  tempoRatio: number;
  transposeSemitones: number;
  volume: number;
  useReferenceDsp: boolean;
  onProgress?: (currentSeconds: number, totalSeconds: number) => void;
  onComplete?: () => void;
}): Promise<{ handle: ActivePlaybackHandle; duration: number; engineUsed: PlaybackEngineMode }> {
  const ctx = await ensurePlaybackContext();
  const startOffset = ctx.currentTime + 0.03;

  const result =
    options.mode === "melody"
      ? scheduleMelodySequence(ctx, ctx.destination, options.melodyEvents, {
          instrumentId: options.instrumentId,
          startOffset,
          tempoRatio: options.tempoRatio,
          transposeSemitones: options.transposeSemitones,
          volume: options.volume,
          useReferenceDsp: options.useReferenceDsp,
        })
      : schedulePercussionSequence(ctx, ctx.destination, options.percussionEvents, {
          instrumentId: options.instrumentId,
          startOffset,
          tempoRatio: options.tempoRatio,
          volume: options.volume,
          useReferenceDsp: options.useReferenceDsp,
        });

  let stopped = false;
  let rafId = 0;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    for (const node of result.nodes) {
      if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
        try {
          (node as AudioScheduledSourceNode).stop();
        } catch {
          // Already stopped
        }
      }
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
  };

  if (result.duration > 0) {
    const tick = () => {
      if (stopped) return;
      const elapsed = Math.max(0, ctx.currentTime - startOffset);
      options.onProgress?.(Math.min(result.duration, elapsed), result.duration);
      if (elapsed >= result.duration) {
        stop();
        options.onComplete?.();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  } else {
    options.onComplete?.();
  }

  return {
    handle: { stop },
    duration: result.duration,
    engineUsed: result.engineUsed,
  };
}
