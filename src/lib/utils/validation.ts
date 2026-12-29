export function isBrowserAudioSupported(): boolean {
  if (typeof window === "undefined") return false;
  const hasAudioContext =
    typeof window.AudioContext !== "undefined" ||
    typeof (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext !==
      "undefined";
  return hasAudioContext;
}

export function isMicrophoneApiSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");
}

export function isSecureAudioContext(): boolean {
  if (typeof window === "undefined") return false;
  return window.isSecureContext;
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "mouth2music-recording";
}
