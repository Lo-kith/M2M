let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return ctor ?? null;
}

export function getOrCreateAudioContext(): AudioContext {
  if (sharedAudioContext && sharedAudioContext.state !== "closed") {
    return sharedAudioContext;
  }

  const AudioContextCtor = getAudioContextConstructor();
  if (!AudioContextCtor) {
    throw new Error("Web Audio API is not supported in this browser.");
  }

  sharedAudioContext = new AudioContextCtor({
    latencyHint: "interactive",
  });
  return sharedAudioContext;
}

export async function ensureAudioContextRunning(ctx: AudioContext): Promise<AudioContext> {
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
  return ctx;
}

export async function closeSharedAudioContext(): Promise<void> {
  if (!sharedAudioContext) return;
  const ctx = sharedAudioContext;
  sharedAudioContext = null;
  if (ctx.state !== "closed") {
    await ctx.close();
  }
}
