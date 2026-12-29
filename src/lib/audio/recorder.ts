import type { AudioCaptureSettings } from "@/types/audio";
import { WORKLET_BUFFER_SIZE } from "@/config/audio-settings";
import { mergeFloat32Chunks } from "@/lib/utils/audio-math";
import { createMonoAudioBuffer } from "@/lib/audio/audio-buffer";
import { encodeAudioBufferToWav } from "@/lib/audio/audio-export";
import { ensureAudioContextRunning, getOrCreateAudioContext } from "@/lib/audio/audio-context";

/**
 * Self-contained AudioWorkletProcessor code that forwards mono Float32 PCM frames
 * back to the main thread without blocking UI rendering.
 * Loaded via a revocable Blob URL to work reliably across Next.js bundlers.
 */
const RECORDER_WORKLET_SOURCE = `
class Mouth2MusicCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._active = true;
    this.port.onmessage = (event) => {
      if (event.data === "stop") {
        this._active = false;
      }
    };
  }

  process(inputs) {
    if (!this._active) return false;
    const input = inputs[0];
    if (input && input.length > 0 && input[0] && input[0].length > 0) {
      const channelData = input[0];
      const copy = new Float32Array(channelData.length);
      copy.set(channelData);
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}

registerProcessor("mouth2music-capture-processor", Mouth2MusicCaptureProcessor);
`;

export interface CompletedRecording {
  audioBuffer: AudioBuffer;
  wavBlob: Blob;
  duration: number;
  sampleRate: number;
  channels: number;
}

export class PcmAudioRecorder {
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private captureNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private silentGainNode: GainNode | null = null;
  private workletUrl: string | null = null;
  private chunks: Float32Array[] = [];
  private totalSamples = 0;
  private isCapturing = false;
  private isPaused = false;
  private sampleRate = 48000;

  getAnalyserNode(): AnalyserNode | null {
    return this.analyserNode;
  }

  getSampleRate(): number {
    return this.sampleRate;
  }

  getRecordedDuration(): number {
    return this.sampleRate > 0 ? this.totalSamples / this.sampleRate : 0;
  }

  async start(stream: MediaStream, settings: AudioCaptureSettings): Promise<void> {
    this.disposeGraph();

    const ctx = await ensureAudioContextRunning(getOrCreateAudioContext());
    this.audioContext = ctx;
    this.sampleRate = ctx.sampleRate;
    this.chunks = [];
    this.totalSamples = 0;
    this.isCapturing = true;
    this.isPaused = false;

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = settings.fftSize;
    analyser.smoothingTimeConstant = 0.72;

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    source.connect(analyser);

    let capturedWithWorklet = false;
    if (typeof AudioWorkletNode !== "undefined" && ctx.audioWorklet) {
      try {
        const blob = new Blob([RECORDER_WORKLET_SOURCE], { type: "application/javascript" });
        this.workletUrl = URL.createObjectURL(blob);
        await ctx.audioWorklet.addModule(this.workletUrl);
        const workletNode = new AudioWorkletNode(ctx, "mouth2music-capture-processor", {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 1,
        });

        workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
          if (!this.isCapturing || this.isPaused) return;
          const chunk = event.data;
          if (chunk instanceof Float32Array && chunk.length > 0) {
            this.chunks.push(chunk);
            this.totalSamples += chunk.length;
          }
        };

        source.connect(workletNode);
        workletNode.connect(silentGain);
        silentGain.connect(ctx.destination);
        this.captureNode = workletNode;
        capturedWithWorklet = true;
      } catch {
        // Gracefully fall back to ScriptProcessorNode below.
        if (this.workletUrl) {
          URL.revokeObjectURL(this.workletUrl);
          this.workletUrl = null;
        }
      }
    }

    if (!capturedWithWorklet) {
      const scriptNode = ctx.createScriptProcessor(WORKLET_BUFFER_SIZE, 1, 1);
      scriptNode.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.isCapturing || this.isPaused) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(inputData.length);
        copy.set(inputData);
        this.chunks.push(copy);
        this.totalSamples += copy.length;
      };
      source.connect(scriptNode);
      scriptNode.connect(silentGain);
      silentGain.connect(ctx.destination);
      this.captureNode = scriptNode;
    }

    this.sourceNode = source;
    this.analyserNode = analyser;
    this.silentGainNode = silentGain;
  }

  pause(): void {
    if (!this.isCapturing) return;
    this.isPaused = true;
  }

  resume(): void {
    if (!this.isCapturing) return;
    this.isPaused = false;
  }

  stop(settings: AudioCaptureSettings): CompletedRecording | null {
    if (!this.isCapturing) return null;

    this.isCapturing = false;
    this.isPaused = false;

    const ctx = this.audioContext;
    const sampleRate = this.sampleRate;
    const capturedChunks = this.chunks;
    const totalSamples = this.totalSamples;

    this.chunks = [];
    this.totalSamples = 0;

    this.disposeGraph();

    if (!ctx || totalSamples === 0) {
      return null;
    }

    const merged = mergeFloat32Chunks(capturedChunks, totalSamples);
    const audioBuffer = createMonoAudioBuffer(ctx, merged, sampleRate);
    const wavBlob = encodeAudioBufferToWav(audioBuffer, settings.wavBitDepth);

    return {
      audioBuffer,
      wavBlob,
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: audioBuffer.numberOfChannels,
    };
  }

  cancel(): void {
    this.isCapturing = false;
    this.isPaused = false;
    this.chunks = [];
    this.totalSamples = 0;
    this.disposeGraph();
  }

  private disposeGraph(): void {
    if (this.captureNode) {
      if ("port" in this.captureNode) {
        try {
          this.captureNode.port.postMessage("stop");
        } catch {
          // Node may already be closed
        }
        this.captureNode.port.onmessage = null;
      } else {
        this.captureNode.onaudioprocess = null;
      }
      try {
        this.captureNode.disconnect();
      } catch {
        // Ignore already disconnected node
      }
      this.captureNode = null;
    }

    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // Ignore
      }
      this.analyserNode = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }

    if (this.silentGainNode) {
      try {
        this.silentGainNode.disconnect();
      } catch {
        // Ignore
      }
      this.silentGainNode = null;
    }

    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl);
      this.workletUrl = null;
    }
  }
}
