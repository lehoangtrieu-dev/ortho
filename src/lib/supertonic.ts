export const SUPERTONIC_VOICE_PREFIX = "supertonic:";

export const SUPERTONIC_VOICES = [
  { id: "F1", label: "F1 · Female" },
  { id: "F2", label: "F2 · Female" },
  { id: "F3", label: "F3 · Female" },
  { id: "F4", label: "F4 · Female" },
  { id: "F5", label: "F5 · Female" },
  { id: "M1", label: "M1 · Male" },
  { id: "M2", label: "M2 · Male" },
  { id: "M3", label: "M3 · Male" },
  { id: "M4", label: "M4 · Male" },
  { id: "M5", label: "M5 · Male" },
] as const;

export function isSupertonicVoice(voiceURI?: string): boolean {
  return Boolean(voiceURI && voiceURI.startsWith(SUPERTONIC_VOICE_PREFIX));
}

export function getSupertonicVoiceURI(voiceId: string): string {
  return `${SUPERTONIC_VOICE_PREFIX}${voiceId}`;
}

export function parseSupertonicVoiceId(voiceURI?: string): string {
  if (!voiceURI || !isSupertonicVoice(voiceURI)) return "F1";
  return voiceURI.slice(SUPERTONIC_VOICE_PREFIX.length) || "F1";
}

export interface SupertonicStatus {
  state: "idle" | "loading" | "ready" | "synthesizing" | "error";
  progress: number | null;
  message: string;
}

type StatusListener = (status: SupertonicStatus) => void;

let currentStatus: SupertonicStatus = {
  state: "idle",
  progress: null,
  message: "",
};

const listeners = new Set<StatusListener>();

function updateStatus(next: SupertonicStatus) {
  currentStatus = next;
  listeners.forEach((fn) => fn(next));
}

export function getSupertonicStatus(): SupertonicStatus {
  return currentStatus;
}

export function subscribeSupertonicStatus(
  listener: StatusListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

interface PendingRequest<T> {
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

let worker: Worker | null = null;
let isWorkerReady = false;
let activeBackendLabel = "WASM";
let initPromise: Promise<void> | null = null;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest<unknown>>();

function readyMessage(): string {
  return `Ready · ${activeBackendLabel}`;
}

let activeRequestId: number | null = null;
let activeAbortController: AbortController | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudioUrl: string | null = null;
let sharedAudioCtx: AudioContext | null = null;
let sharedAnalyser: AnalyserNode | null = null;

// Track in-flight background prefetch so speakWithSupertonic can reuse it instead of duplicating/colliding
let inflightPrefetch: {
  cacheKey: string;
  controller: AbortController;
  promise: Promise<{ audio: Float32Array; sampleRate: number } | null>;
} | null = null;

// Small in-memory audio cache so replaying vocab words is instant
const AUDIO_CACHE_LIMIT = 40;
const audioCache = new Map<string, { audio: Float32Array; sampleRate: number }>();

function unlockAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
    sharedAnalyser = sharedAudioCtx.createAnalyser();
    sharedAnalyser.fftSize = 256;
    sharedAnalyser.connect(sharedAudioCtx.destination);
  }

  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }

  try {
    const silent = sharedAudioCtx.createBuffer(1, 1, 22050);
    const src = sharedAudioCtx.createBufferSource();
    src.buffer = silent;
    src.connect(sharedAudioCtx.destination);
    src.start(0);
  } catch {
    // ignore
  }

  return sharedAudioCtx;
}

/**
 * Ensures the shared Web Audio context + analyser exist and returns the
 * AnalyserNode wired to Supertonic's playback output.
 */
export function prepareSupertonicAnalyser(): AnalyserNode | null {
  const ctx = unlockAudioContext();
  if (!ctx || !sharedAnalyser) return null;
  return sharedAnalyser;
}

export function getSupertonicAnalyser(): AnalyserNode | null {
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") return null;
  return sharedAnalyser;
}

if (typeof window !== "undefined") {
  const onFirstGesture = () => {
    unlockAudioContext();
    window.removeEventListener("pointerdown", onFirstGesture);
    window.removeEventListener("keydown", onFirstGesture);
  };
  window.addEventListener("pointerdown", onFirstGesture, { passive: true });
  window.addEventListener("keydown", onFirstGesture, { passive: true });
}

function encodeFloat32ToWavBlob(
  samples: Float32Array,
  sampleRate: number,
): Blob {
  const numBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + numBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff),
      true,
    );
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function resetWorker(errorMessage?: string) {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  isWorkerReady = false;
  initPromise = null;
  const err = new Error(errorMessage || "Supertonic worker stopped.");
  pendingRequests.forEach((req) => req.reject(err));
  pendingRequests.clear();
  activeRequestId = null;
  if (inflightPrefetch) {
    inflightPrefetch.controller.abort();
    inflightPrefetch = null;
  }
}

function getOrCreateWorker(): Worker {
  if (worker) return worker;

  const instance = new Worker(
    new URL("./supertonic.worker.ts", import.meta.url),
    { type: "module" },
  );

  instance.addEventListener("message", (event: MessageEvent) => {
    const data = event.data ?? {};
    if (data.type === "progress") {
      updateStatus({
        state: "loading",
        progress: typeof data.progress === "number" ? data.progress : null,
        message: data.message || "Loading...",
      });
      return;
    }

    const req = pendingRequests.get(data.id);
    if (!req) return;
    pendingRequests.delete(data.id);

    if (data.ok) {
      req.resolve(data.result);
    } else {
      req.reject(new Error(data.error || "Supertonic worker request failed."));
    }
  });

  instance.addEventListener("error", (event) => {
    const msg = event.message || "Supertonic worker crashed unexpectedly.";
    updateStatus({ state: "error", progress: null, message: msg });
    resetWorker(msg);
  });

  worker = instance;
  return instance;
}

function sendWorkerRequest<T>(
  type: "init" | "synthesize",
  payload?: Record<string, unknown>,
  signal?: AbortSignal,
  trackAsActive = true,
): Promise<T> {
  const w = getOrCreateWorker();
  const id = nextRequestId++;

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const onAbort = () => {
      pendingRequests.delete(id);
      try {
        w.postMessage({ id, type: "cancel" });
      } catch {
        // ignore
      }
      reject(new DOMException("Aborted", "AbortError"));
    };

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }

    pendingRequests.set(id, {
      resolve: (val) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(val as T);
      },
      reject: (err) => {
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
    });

    if (type === "synthesize" && trackAsActive) {
      activeRequestId = id;
    }

    w.postMessage({ id, type, payload });
  });
}

/**
 * Lazily downloads (once, cached in browser Cache API) and initializes
 * Supertonic v2 (~263 MB, English-only) inside a dedicated Web Worker (WebGPU with WASM fallback).
 */
export async function ensureSupertonic(initialVoice?: string): Promise<void> {
  if (isWorkerReady && worker) return;
  if (initPromise) return initPromise;

  updateStatus({
    state: "loading",
    progress: 0,
    message: "Loading...",
  });

  initPromise = (async () => {
    try {
      const res = await sendWorkerRequest<{
        ready: boolean;
        backend?: string;
      }>("init", { voice: initialVoice ?? "F1" });
      isWorkerReady = true;
      activeBackendLabel = res?.backend || "WASM";
      updateStatus({
        state: "ready",
        progress: 100,
        message: readyMessage(),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not load Supertonic v2.";
      updateStatus({
        state: "error",
        progress: null,
        message: msg,
      });
      resetWorker(msg);
      throw err;
    }
  })();

  return initPromise;
}

export function stopSupertonic() {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeRequestId !== null && worker) {
    try {
      worker.postMessage({ id: activeRequestId, type: "cancel" });
    } catch {
      // ignore
    }
    activeRequestId = null;
  }
  if (activeSourceNode) {
    try {
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // ignore
    }
    activeSourceNode = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.src = "";
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
  if (activeHtmlAudioUrl) {
    URL.revokeObjectURL(activeHtmlAudioUrl);
    activeHtmlAudioUrl = null;
  }
  if (isWorkerReady && currentStatus.state === "synthesizing") {
    updateStatus({
      state: "ready",
      progress: 100,
      message: readyMessage(),
    });
  }
}

async function playViaHtmlAudio(
  audio: Float32Array,
  sampleRate: number,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) return;

  const wavBlob = encodeFloat32ToWavBlob(audio, sampleRate);
  const url = URL.createObjectURL(wavBlob);
  const el = new Audio(url);
  activeHtmlAudio = el;
  activeHtmlAudioUrl = url;

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      if (activeHtmlAudio === el) activeHtmlAudio = null;
      if (activeHtmlAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeHtmlAudioUrl = null;
      }
      signal.removeEventListener("abort", onAbort);
    };
    const done = () => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve();
      }
    };
    const onAbort = () => {
      try {
        el.pause();
      } catch {
        // ignore
      }
      done();
    };

    signal.addEventListener("abort", onAbort, { once: true });
    el.onended = done;
    el.onerror = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error("HTML audio playback failed."));
      }
    };

    el.play().catch((err) => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    });
  });
}

async function playFloat32Audio(
  audio: Float32Array,
  sampleRate: number,
  signal: AbortSignal,
): Promise<void> {
  if (
    signal.aborted ||
    !audio ||
    audio.length === 0 ||
    !Number.isFinite(sampleRate) ||
    sampleRate <= 0
  ) {
    return;
  }

  const ctx = unlockAudioContext();

  if (ctx) {
    if (ctx.state === "suspended") {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise((r) => window.setTimeout(r, 300)),
      ]);
    }

    if (ctx.state === "running") {
      await new Promise<void>((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }

        const buffer = ctx.createBuffer(1, audio.length, sampleRate);
        buffer.copyToChannel(new Float32Array(audio), 0);

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(sharedAnalyser ?? ctx.destination);
        activeSourceNode = source;

        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            if (activeSourceNode === source) {
              activeSourceNode = null;
            }
            signal.removeEventListener("abort", onAbort);
            resolve();
          }
        };

        const onAbort = () => {
          try {
            source.stop();
            source.disconnect();
          } catch {
            // ignore
          }
          done();
        };

        signal.addEventListener("abort", onAbort, { once: true });
        source.onended = done;
        // Small lookahead prevents Web Audio from dropping the first audio quantum on resume
        source.start(ctx.currentTime + 0.04);
      });
      return;
    }
  }

  await playViaHtmlAudio(audio, sampleRate, signal);
}

/**
 * Synthesizes and plays text locally with Supertonic v1 inside a Web Worker.
 */
export async function speakWithSupertonic(
  text: string,
  options: { voice: string; speed?: number },
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  unlockAudioContext();

  stopSupertonic();
  const controller = new AbortController();
  activeAbortController = controller;

  const speed = options.speed ?? 1.0;
  const voice = options.voice || "F1";
  const cacheKey = `${voice}|${speed}|${cleanText}`;

  const cached = audioCache.get(cacheKey);
  if (cached) {
    await playFloat32Audio(cached.audio, cached.sampleRate, controller.signal);
    return;
  }

  await ensureSupertonic(voice);
  if (controller.signal.aborted) return;

  // If a background prefetch is already synthesizing this exact line, reuse it;
  // otherwise cancel any unrelated prefetch so the worker prioritizes this request immediately.
  let result: { audio: Float32Array; sampleRate: number } | null = null;
  if (inflightPrefetch && inflightPrefetch.cacheKey === cacheKey) {
    updateStatus({
      state: "synthesizing",
      progress: null,
      message: "Generating...",
    });
    const prefetched = await inflightPrefetch.promise;
    if (controller.signal.aborted) return;
    result = prefetched;
  } else if (inflightPrefetch) {
    inflightPrefetch.controller.abort();
    inflightPrefetch = null;
  }

  if (!result) {
    updateStatus({
      state: "synthesizing",
      progress: null,
      message: "Generating...",
    });

    try {
      result = await sendWorkerRequest<{
        audio: Float32Array;
        sampleRate: number;
      }>("synthesize", { text: cleanText, voice, speed }, controller.signal);
    } catch (err) {
      if (isWorkerReady) {
        updateStatus({
          state: "ready",
          progress: 100,
          message: readyMessage(),
        });
      }
      throw err;
    }
  }

  if (controller.signal.aborted) return;

  let maxAbs = 0;
  for (let i = 0; i < result.audio.length; i++) {
    const abs = Math.abs(result.audio[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs < 1e-5) {
    throw new Error("Supertonic produced silent audio output.");
  }

  if (isWorkerReady) {
    updateStatus({
      state: "ready",
      progress: 100,
      message: readyMessage(),
    });
  }

  if (cleanText.length <= 240) {
    if (audioCache.size >= AUDIO_CACHE_LIMIT) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey !== undefined) audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, {
      audio: result.audio,
      sampleRate: result.sampleRate,
    });
  }

  await playFloat32Audio(result.audio, result.sampleRate, controller.signal);
}

/**
 * Quietly warms up Supertonic from browser Cache API on app launch if the user
 * already selected a Supertonic voice.
 */
export function warmupSupertonicIfSelected(voiceURI?: string) {
  if (!isSupertonicVoice(voiceURI)) return;
  void ensureSupertonic(parseSupertonicVoiceId(voiceURI)).catch(() => {});
}

/**
 * Quietly pre-synthesizes an upcoming line (e.g., the next Speaking question
 * while the user is answering the current one) into the in-memory audio cache
 * so playback starts in 0ms when needed.
 */
export async function prefetchSupertonic(
  text: string,
  options: { voice: string; speed?: number },
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText || !isWorkerReady || !worker) return;
  if (currentStatus.state === "synthesizing") return;

  const speed = options.speed ?? 1.0;
  const voice = options.voice || "F1";
  const cacheKey = `${voice}|${speed}|${cleanText}`;
  if (audioCache.has(cacheKey)) return;
  if (inflightPrefetch?.cacheKey === cacheKey) return;

  if (inflightPrefetch) {
    inflightPrefetch.controller.abort();
    inflightPrefetch = null;
  }

  const controller = new AbortController();
  const promise = sendWorkerRequest<{
    audio: Float32Array;
    sampleRate: number;
  }>("synthesize", { text: cleanText, voice, speed }, controller.signal, false)
    .then((res) => {
      if (audioCache.size >= AUDIO_CACHE_LIMIT) {
        const oldestKey = audioCache.keys().next().value;
        if (oldestKey !== undefined) audioCache.delete(oldestKey);
      }
      audioCache.set(cacheKey, {
        audio: res.audio,
        sampleRate: res.sampleRate,
      });
      return res;
    })
    .catch(() => null)
    .finally(() => {
      if (inflightPrefetch?.controller === controller) {
        inflightPrefetch = null;
      }
    });

  inflightPrefetch = { cacheKey, controller, promise };
  await promise;
}
