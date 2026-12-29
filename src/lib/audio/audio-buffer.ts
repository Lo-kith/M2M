import type { WaveformPeak } from "@/types/audio";

export function createMonoAudioBuffer(
  audioContext: AudioContext,
  samples: Float32Array,
  sampleRate: number
): AudioBuffer {
  const safeLength = Math.max(1, samples.length);
  const buffer = audioContext.createBuffer(1, safeLength, sampleRate);
  if (samples.length > 0) {
    const channelData = buffer.getChannelData(0);
    channelData.set(samples);
  }
  return buffer;
}

export function extractWaveformPeaks(
  buffer: AudioBuffer,
  barCount: number
): WaveformPeak[] {
  const count = Math.max(1, Math.floor(barCount));
  const data = buffer.getChannelData(0);
  const totalSamples = data.length;
  const blockSize = Math.max(1, Math.floor(totalSamples / count));
  const peaks: WaveformPeak[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const start = i * blockSize;
    const end = i === count - 1 ? totalSamples : Math.min(totalSamples, start + blockSize);
    let min = 1;
    let max = -1;

    if (start >= end) {
      peaks[i] = { min: 0, max: 0 };
      continue;
    }

    for (let j = start; j < end; j++) {
      const sample = data[j];
      if (sample < min) min = sample;
      if (sample > max) max = sample;
    }

    peaks[i] = { min, max };
  }

  return peaks;
}
