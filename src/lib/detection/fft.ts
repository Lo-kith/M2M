/**
 * Pure TypeScript Radix-2 Cooley-Tukey FFT and spectral feature helpers.
 * Zero external dependencies — usable in both main thread and Web Workers.
 */

export function nextPowerOfTwo(value: number): number {
  let n = 1;
  while (n < value) {
    n <<= 1;
  }
  return n;
}

export function applyHannWindow(frame: Float32Array): Float32Array {
  const n = frame.length;
  const out = new Float32Array(n);
  if (n <= 1) {
    if (n === 1) out[0] = frame[0];
    return out;
  }
  const factor = (2 * Math.PI) / (n - 1);
  for (let i = 0; i < n; i++) {
    out[i] = frame[i] * (0.5 - 0.5 * Math.cos(factor * i));
  }
  return out;
}

/**
 * Computes in-place radix-2 Cooley-Tukey FFT.
 * Arrays `real` and `imag` must have identical power-of-two length.
 */
export function computeFftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  if (n === 0 || (n & (n - 1)) !== 0) {
    throw new Error("FFT length must be a power of 2.");
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  // Butterfly stages
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    const wStepReal = Math.cos(angleStep);
    const wStepImag = Math.sin(angleStep);

    for (let start = 0; start < n; start += size) {
      let wReal = 1;
      let wImag = 0;
      for (let k = 0; k < half; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const tReal = wReal * real[oddIdx] - wImag * imag[oddIdx];
        const tImag = wReal * imag[oddIdx] + wImag * real[oddIdx];

        real[oddIdx] = real[evenIdx] - tReal;
        imag[oddIdx] = imag[evenIdx] - tImag;
        real[evenIdx] += tReal;
        imag[evenIdx] += tImag;

        const nextWReal = wReal * wStepReal - wImag * wStepImag;
        wImag = wReal * wStepImag + wImag * wStepReal;
        wReal = nextWReal;
      }
    }
  }
}

export function computeMagnitudeSpectrum(
  frame: Float32Array,
  applyWindow = true
): Float32Array {
  const fftSize = nextPowerOfTwo(frame.length);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);

  const source = applyWindow ? applyHannWindow(frame) : frame;
  real.set(source);

  computeFftInPlace(real, imag);

  const bins = fftSize >> 1;
  const magnitudes = new Float32Array(bins);
  for (let i = 0; i < bins; i++) {
    magnitudes[i] = Math.hypot(real[i], imag[i]);
  }
  return magnitudes;
}

export interface SpectralFeatures {
  centroidHz: number;
  lowEnergyRatio: number; // 20 - 250 Hz
  midEnergyRatio: number; // 250 - 2500 Hz
  highEnergyRatio: number; // 2500+ Hz
  totalEnergy: number;
  spectralFlatness: number;
}

export function extractSpectralFeatures(
  magnitudes: Float32Array,
  sampleRate: number
): SpectralFeatures {
  const bins = magnitudes.length;
  const binHz = sampleRate / (bins * 2);

  let weightedFreqSum = 0;
  let magSum = 0;
  let lowEnergy = 0;
  let midEnergy = 0;
  let highEnergy = 0;
  let totalEnergy = 0;
  let logSum = 0;
  let nonZeroCount = 0;

  for (let i = 1; i < bins; i++) {
    const freq = i * binHz;
    const mag = magnitudes[i];
    const energy = mag * mag;

    weightedFreqSum += freq * mag;
    magSum += mag;
    totalEnergy += energy;

    if (freq < 250) {
      lowEnergy += energy;
    } else if (freq < 2500) {
      midEnergy += energy;
    } else {
      highEnergy += energy;
    }

    if (mag > 1e-12) {
      logSum += Math.log(mag);
      nonZeroCount++;
    }
  }

  const centroidHz = magSum > 1e-9 ? weightedFreqSum / magSum : 0;
  const lowEnergyRatio = totalEnergy > 1e-12 ? lowEnergy / totalEnergy : 0;
  const midEnergyRatio = totalEnergy > 1e-12 ? midEnergy / totalEnergy : 0;
  const highEnergyRatio = totalEnergy > 1e-12 ? highEnergy / totalEnergy : 0;

  const arithmeticMean = nonZeroCount > 0 ? magSum / nonZeroCount : 0;
  const geometricMean =
    nonZeroCount > 0 ? Math.exp(logSum / nonZeroCount) : 0;
  const spectralFlatness =
    arithmeticMean > 1e-12 ? geometricMean / arithmeticMean : 0;

  return {
    centroidHz,
    lowEnergyRatio,
    midEnergyRatio,
    highEnergyRatio,
    totalEnergy,
    spectralFlatness,
  };
}

export function computeZeroCrossingRate(frame: Float32Array): number {
  if (frame.length < 2) return 0;
  let crossings = 0;
  for (let i = 1; i < frame.length; i++) {
    const prev = frame[i - 1];
    const curr = frame[i];
    if ((prev >= 0 && curr < 0) || (prev < 0 && curr >= 0)) {
      crossings++;
    }
  }
  return crossings / (frame.length - 1);
}

export function computeSpectralFlux(
  prevMagnitudes: Float32Array,
  currMagnitudes: Float32Array
): number {
  const len = Math.min(prevMagnitudes.length, currMagnitudes.length);
  let flux = 0;
  for (let i = 1; i < len; i++) {
    const diff = currMagnitudes[i] - prevMagnitudes[i];
    if (diff > 0) flux += diff;
  }
  return len > 0 ? flux / len : 0;
}
