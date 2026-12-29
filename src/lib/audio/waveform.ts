import type { WaveformPeak } from "@/types/audio";

export interface WaveformStyleOptions {
  backgroundColor?: string;
  centerLineColor?: string;
  activeColor?: string;
  playedColor?: string;
  unplayedColor?: string;
  cursorColor?: string;
}

const DEFAULT_STYLE: Required<WaveformStyleOptions> = {
  backgroundColor: "#0e0e11",
  centerLineColor: "#26262d",
  activeColor: "#e8a838",
  playedColor: "#e8a838",
  unplayedColor: "#3f3f48",
  cursorColor: "#f4f4f5",
};

export function resizeCanvasToDisplaySize(canvas: HTMLCanvasElement): {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
} | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const displayWidth = Math.round(rect.width * dpr);
  const displayHeight = Math.round(rect.height * dpr);

  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

export function drawIdleWaveform(
  canvas: HTMLCanvasElement,
  style: WaveformStyleOptions = {}
): void {
  const sized = resizeCanvasToDisplaySize(canvas);
  if (!sized) return;
  const { ctx, width, height } = sized;
  const colors = { ...DEFAULT_STYLE, ...style };
  const centerY = height / 2;

  ctx.fillStyle = colors.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal grid lines
  ctx.strokeStyle = "#19191f";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.25);
  ctx.lineTo(width, height * 0.25);
  ctx.moveTo(0, height * 0.75);
  ctx.lineTo(width, height * 0.75);
  ctx.stroke();

  // Center baseline
  ctx.strokeStyle = colors.centerLineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();
}

export function drawLiveWaveform(
  canvas: HTMLCanvasElement,
  timeDomainData: Uint8Array,
  isRecording: boolean,
  style: WaveformStyleOptions = {}
): void {
  const sized = resizeCanvasToDisplaySize(canvas);
  if (!sized) return;
  const { ctx, width, height } = sized;
  const colors = { ...DEFAULT_STYLE, ...style };
  const centerY = height / 2;

  ctx.fillStyle = colors.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  // Reference grid
  ctx.strokeStyle = "#19191f";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.25);
  ctx.lineTo(width, height * 0.25);
  ctx.moveTo(0, height * 0.75);
  ctx.lineTo(width, height * 0.75);
  ctx.stroke();

  // Center line
  ctx.strokeStyle = colors.centerLineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();

  const sliceWidth = width / Math.max(1, timeDomainData.length - 1);
  const amplitudeScale = height * 0.44;

  ctx.beginPath();
  for (let i = 0; i < timeDomainData.length; i++) {
    const normalized = (timeDomainData[i] - 128) / 128;
    const x = i * sliceWidth;
    const y = centerY + normalized * amplitudeScale;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.strokeStyle = isRecording ? colors.activeColor : "#71717a";
  ctx.lineWidth = isRecording ? 2 : 1.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

export function drawWaveformOverview(
  canvas: HTMLCanvasElement,
  peaks: WaveformPeak[],
  progressRatio: number,
  style: WaveformStyleOptions = {}
): void {
  const sized = resizeCanvasToDisplaySize(canvas);
  if (!sized) return;
  const { ctx, width, height } = sized;
  const colors = { ...DEFAULT_STYLE, ...style };
  const centerY = height / 2;

  ctx.fillStyle = colors.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = colors.centerLineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();

  if (peaks.length === 0) return;

  const step = width / peaks.length;
  const barWidth = Math.max(1.5, step * 0.62);
  const halfMaxHeight = height * 0.42;
  const clampedProgress = Math.min(1, Math.max(0, progressRatio));
  const playheadX = clampedProgress * width;

  for (let i = 0; i < peaks.length; i++) {
    const peak = peaks[i];
    const x = i * step + (step - barWidth) / 2;
    const barCenterX = x + barWidth / 2;
    const amplitude = Math.max(Math.abs(peak.min), Math.abs(peak.max));
    const barHeight = Math.max(2, amplitude * halfMaxHeight * 2);
    const y = centerY - barHeight / 2;

    ctx.fillStyle = barCenterX <= playheadX ? colors.playedColor : colors.unplayedColor;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, 1);
    ctx.fill();
  }

  if (clampedProgress > 0 && clampedProgress < 1) {
    ctx.strokeStyle = colors.cursorColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(playheadX, 8);
    ctx.lineTo(playheadX, height - 8);
    ctx.stroke();
  }
}
