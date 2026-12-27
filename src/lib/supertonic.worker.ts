/// <reference lib="webworker" />
import type * as OrtType from "onnxruntime-web";

const HF_BASE = "https://huggingface.co/Supertone/supertonic-2/resolve/main";
const CACHE_NAME = "ortho-supertonic-v2";
const LEGACY_CACHE_NAME = "ortho-supertonic-v1";
const ORT_WASM_CDN =
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.27.0/dist/";

// Total approximate bytes for the 4 v2 ONNX models (~263 MB)
const MODEL_FILES = [
  { key: "dp", path: "onnx/duration_predictor.onnx", label: "Duration Predictor", approxBytes: 1_521_526 },
  { key: "textEnc", path: "onnx/text_encoder.onnx", label: "Text Encoder", approxBytes: 27_431_318 },
  { key: "vectorEst", path: "onnx/vector_estimator.onnx", label: "Vector Estimator", approxBytes: 132_471_364 },
  { key: "vocoder", path: "onnx/vocoder.onnx", label: "Vocoder", approxBytes: 101_405_066 },
] as const;

const TOTAL_APPROX_BYTES = MODEL_FILES.reduce((sum, f) => sum + f.approxBytes, 0);

interface SupertonicConfig {
  ae: {
    sample_rate: number;
    base_chunk_size: number;
  };
  ttl: {
    chunk_compress_factor: number;
    latent_dim: number;
  };
}

interface RawVoiceStyle {
  style_ttl: { dims: number[]; data: unknown };
  style_dp: { dims: number[]; data: unknown };
}

interface LoadedStyle {
  ttl: OrtType.Tensor;
  dp: OrtType.Tensor;
}

interface SupertonicRuntime {
  ort: typeof OrtType;
  cfgs: SupertonicConfig;
  indexer: number[];
  dpOrt: OrtType.InferenceSession;
  textEncOrt: OrtType.InferenceSession;
  vectorEstOrt: OrtType.InferenceSession;
  vocoderOrt: OrtType.InferenceSession;
  styles: Map<string, LoadedStyle>;
  usedWebGpu: boolean;
}

let runtime: SupertonicRuntime | null = null;
const cancelledIds = new Set<number>();
// Serializes all ONNX session.run() calls so two requests can never overlap ("Session already started")
let inferQueue: Promise<void> = Promise.resolve();

function serializeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * Fetches a remote asset with Cache API persistence and streaming byte progress.
 */
async function fetchCachedBytes(
  url: string,
  onBytes?: (loaded: number, total: number) => void,
): Promise<Uint8Array> {
  const cache =
    typeof caches !== "undefined" ? await caches.open(CACHE_NAME) : null;

  if (cache) {
    const cached = await cache.match(url);
    if (cached) {
      const buf = new Uint8Array(await cached.arrayBuffer());
      onBytes?.(buf.byteLength, buf.byteLength);
      return buf;
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url} (HTTP ${response.status}).`);
  }

  const total = Number(response.headers.get("content-length") || 0);
  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    onBytes?.(buf.byteLength, total || buf.byteLength);
    if (cache) {
      await cache.put(url, new Response(buf.slice().buffer));
    }
    return buf;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onBytes?.(loaded, total || loaded);
    }
  }

  const combined = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  if (cache) {
    try {
      await cache.put(url, new Response(combined.slice().buffer));
    } catch {
      // Ignore cache quota errors; inference can still proceed from memory
    }
  }

  return combined;
}

async function fetchCachedJson<T>(url: string): Promise<T> {
  const bytes = await fetchCachedBytes(url);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

/**
 * Supertonic v2 text normalizer locked strictly to English (<en>...</en>).
 */
function preprocessTextEn(rawText: string): string {
  let text = rawText.normalize("NFKD");

  // Strip emojis
  const emojiPattern =
    /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;
  text = text.replace(emojiPattern, "");

  const replacements: Record<string, string> = {
    "\u2013": "-",
    "\u2011": "-",
    "\u2014": "-",
    _: " ",
    "\u201C": '"',
    "\u201D": '"',
    "\u2018": "'",
    "\u2019": "'",
    "\u00B4": "'",
    "`": "'",
    "[": " ",
    "]": " ",
    "<": " ",
    ">": " ",
    "|": " ",
    "/": " ",
    "#": " ",
    "\u2192": " ",
    "\u2190": " ",
  };
  for (const [k, v] of Object.entries(replacements)) {
    text = text.replaceAll(k, v);
  }

  text = text.replace(/[♥☆♡©\\]/g, "");

  const exprReplacements: Record<string, string> = {
    "@": " at ",
    "e.g.,": "for example, ",
    "i.e.,": "that is, ",
  };
  for (const [k, v] of Object.entries(exprReplacements)) {
    text = text.replaceAll(k, v);
  }

  text = text
    .replace(/ ,/g, ",")
    .replace(/ \./g, ".")
    .replace(/ !/g, "!")
    .replace(/ \?/g, "?")
    .replace(/ ;/g, ";")
    .replace(/ :/g, ":")
    .replace(/ '/g, "'");

  while (text.includes('""')) text = text.replace('""', '"');
  while (text.includes("''")) text = text.replace("''", "'");

  text = text.replace(/\s+/g, " ").trim();
  if (!text) return "";

  if (!/[.!?;:,'")\]}…]$/.test(text)) {
    text += ".";
  }

  // Supertonic v2 requires explicit language tags; always lock to English
  return `<en>${text}</en>`;
}

function splitLongSentence(sentence: string, maxLen: number): string[] {
  if (sentence.length <= maxLen) return [sentence];

  // Split at clause punctuation first (commas, semicolons, colons, dashes)
  const clauses = sentence
    .split(/(?<=[,;:\u2014-])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const parts: string[] = [];
  let current = "";
  for (const clause of clauses) {
    if (clause.length > maxLen) {
      if (current) {
        parts.push(current);
        current = "";
      }
      // Hard word-boundary split for very long punctuation-free clauses
      const words = clause.split(/\s+/);
      let line = "";
      for (const word of words) {
        if (line && line.length + word.length + 1 > maxLen) {
          parts.push(line);
          line = word;
        } else {
          line = line ? `${line} ${word}` : word;
        }
      }
      if (line) parts.push(line);
      continue;
    }

    if (current && current.length + clause.length + 1 > maxLen) {
      parts.push(current);
      current = clause;
    } else {
      current = current ? `${current} ${clause}` : clause;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * Splits text into short sentence/clause chunks (<= 150 chars) so Supertonic's
 * flow-matching alignment stays sharp and does not skip words mid-sentence.
 */
function chunkText(text: string, maxLen = 150): string[] {
  const paragraphs = text
    .trim()
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const paragraph of paragraphs) {
    const sentences = paragraph
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let current = "";
    for (const sentence of sentences) {
      if (sentence.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = "";
        }
        chunks.push(...splitLongSentence(sentence, maxLen));
        continue;
      }

      // Only merge very short consecutive sentences; keep normal sentences isolated
      if (current && current.length + sentence.length + 1 <= 90) {
        current = `${current} ${sentence}`;
      } else {
        if (current) chunks.push(current);
        current = sentence;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

function flattenNumbers(data: unknown, out: number[] = []): number[] {
  if (Array.isArray(data)) {
    for (const item of data) flattenNumbers(item, out);
  } else if (typeof data === "number") {
    out.push(data);
  }
  return out;
}

async function getVoiceStyle(
  rt: SupertonicRuntime,
  voiceId: string,
): Promise<LoadedStyle> {
  const cached = rt.styles.get(voiceId);
  if (cached) return cached;

  const url = `${HF_BASE}/voice_styles/${encodeURIComponent(voiceId)}.json`;
  const raw = await fetchCachedJson<RawVoiceStyle>(url);

  const ttlFlat = Float32Array.from(flattenNumbers(raw.style_ttl.data));
  const dpFlat = Float32Array.from(flattenNumbers(raw.style_dp.data));

  const style: LoadedStyle = {
    ttl: new rt.ort.Tensor("float32", ttlFlat, raw.style_ttl.dims),
    dp: new rt.ort.Tensor("float32", dpFlat, raw.style_dp.dims),
  };

  rt.styles.set(voiceId, style);
  return style;
}

async function createOrtSession(
  ort: typeof OrtType,
  bytes: Uint8Array,
  useWebGpu: boolean,
): Promise<{ session: OrtType.InferenceSession; usedWebGpu: boolean }> {
  if (useWebGpu) {
    try {
      const session = await ort.InferenceSession.create(bytes, {
        executionProviders: ["webgpu", "wasm"],
        graphOptimizationLevel: "all",
      });
      return { session, usedWebGpu: true };
    } catch {
      // Fall back to pure WASM if WebGPU session creation fails
    }
  }
  const session = await ort.InferenceSession.create(bytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  return { session, usedWebGpu: false };
}

async function inferChunk(
  rt: SupertonicRuntime,
  text: string,
  style: LoadedStyle,
  speed: number,
  totalStep = 8,
  isCancelled?: () => boolean,
): Promise<Float32Array | null> {
  if (isCancelled?.()) return null;

  const processed = preprocessTextEn(text);
  if (!processed) {
    return new Float32Array(0);
  }
  const ids: number[] = [];
  for (const ch of processed) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp < rt.indexer.length) {
      const tokenId = rt.indexer[cp];
      if (tokenId >= 0) {
        ids.push(tokenId);
      }
    }
  }

  if (ids.length === 0) {
    return new Float32Array(0);
  }

  const seqLen = ids.length;
  const textIdsTensor = new rt.ort.Tensor(
    "int64",
    BigInt64Array.from(ids.map((x) => BigInt(x))),
    [1, seqLen],
  );
  const textMaskTensor = new rt.ort.Tensor(
    "float32",
    new Float32Array(seqLen).fill(1.0),
    [1, 1, seqLen],
  );

  let dpDurationTensor: OrtType.Tensor | null = null;
  let textEmb: OrtType.Tensor | null = null;
  let latentMaskTensor: OrtType.Tensor | null = null;
  let totalStepTensor: OrtType.Tensor | null = null;
  let xtTensor: OrtType.Tensor | null = null;
  let wavTensor: OrtType.Tensor | null = null;

  try {
    // 1. Duration Predictor
    const dpOutputs = await rt.dpOrt.run({
      text_ids: textIdsTensor,
      style_dp: style.dp,
      text_mask: textMaskTensor,
    });
    dpDurationTensor = dpOutputs.duration;
    if (isCancelled?.()) return null;

    const rawDuration = (dpDurationTensor.data as Float32Array)[0];
    const duration = Math.max(0.15, rawDuration / speed);

    // 2. Text Encoder
    const textEncOutputs = await rt.textEncOrt.run({
      text_ids: textIdsTensor,
      style_ttl: style.ttl,
      text_mask: textMaskTensor,
    });
    textEmb = textEncOutputs.text_emb;
    if (isCancelled?.()) return null;

    // 3. Sample noisy latent
    const sampleRate = rt.cfgs.ae.sample_rate;
    const baseChunkSize = rt.cfgs.ae.base_chunk_size;
    const chunkCompress = rt.cfgs.ttl.chunk_compress_factor;
    const latentDim = rt.cfgs.ttl.latent_dim;

    const wavLen = Math.floor(duration * sampleRate);
    const chunkSize = baseChunkSize * chunkCompress;
    const latentLen = Math.max(
      1,
      Math.floor((wavLen + chunkSize - 1) / chunkSize),
    );
    const latentDimVal = latentDim * chunkCompress;

    const xtFlat = new Float32Array(latentDimVal * latentLen);
    for (let i = 0; i < xtFlat.length; i++) {
      const u1 = Math.max(1e-4, Math.random());
      const u2 = Math.random();
      xtFlat[i] = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }

    latentMaskTensor = new rt.ort.Tensor(
      "float32",
      new Float32Array(latentLen).fill(1.0),
      [1, 1, latentLen],
    );
    totalStepTensor = new rt.ort.Tensor(
      "float32",
      new Float32Array([totalStep]),
      [1],
    );

    // 4. Flow-matching denoising loop (5 steps) — chain output tensor directly with zero CPU copies
    xtTensor = new rt.ort.Tensor("float32", xtFlat, [
      1,
      latentDimVal,
      latentLen,
    ]);

    for (let step = 0; step < totalStep; step++) {
      if (isCancelled?.()) return null;

      const currentStepTensor = new rt.ort.Tensor(
        "float32",
        new Float32Array([step]),
        [1],
      );

      let vectorEstOutputs: OrtType.InferenceSession.OnnxValueMapType;
      try {
        vectorEstOutputs = await rt.vectorEstOrt.run({
          noisy_latent: xtTensor,
          text_emb: textEmb,
          style_ttl: style.ttl,
          latent_mask: latentMaskTensor,
          text_mask: textMaskTensor,
          current_step: currentStepTensor,
          total_step: totalStepTensor,
        });
      } finally {
        currentStepTensor.dispose();
      }

      xtTensor.dispose();
      xtTensor = vectorEstOutputs.denoised_latent;
    }

    if (isCancelled?.()) return null;

    // 5. Vocoder -> 44.1 kHz PCM audio
    const vocoderOutputs = await rt.vocoderOrt.run({
      latent: xtTensor,
    });
    wavTensor = vocoderOutputs.wav_tts;
    if (isCancelled?.()) return null;

    const fullWav = wavTensor.data as Float32Array;
    // Keep a tiny trailing margin so final consonants are not clipped
    const trimLen = Math.min(
      fullWav.length,
      Math.max(1, wavLen + Math.floor(0.06 * sampleRate)),
    );
    return fullWav.slice(0, trimLen);
  } finally {
    textIdsTensor.dispose();
    textMaskTensor.dispose();
    dpDurationTensor?.dispose();
    textEmb?.dispose();
    latentMaskTensor?.dispose();
    totalStepTensor?.dispose();
    xtTensor?.dispose();
    wavTensor?.dispose();
  }
}

self.addEventListener("message", async (event: MessageEvent) => {
  const { id, type, payload } = event.data ?? {};

  try {
    if (type === "init") {
      if (runtime) {
        self.postMessage({
          id,
          ok: true,
          result: { ready: true, sampleRate: runtime.cfgs.ae.sample_rate },
        });
        return;
      }

      self.postMessage({
        type: "progress",
        progress: 0,
        message: "Loading...",
      });

      // Clean up old v1 cache so we don't keep duplicate 260 MB weights
      if (typeof caches !== "undefined") {
        void caches.delete(LEGACY_CACHE_NAME).catch(() => {});
      }

      const hasWebGpu =
        typeof navigator !== "undefined" &&
        "gpu" in navigator &&
        Boolean(
          await (
            navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown> } }
          ).gpu
            ?.requestAdapter?.()
            .catch(() => null),
        );

      const ort = hasWebGpu
        ? await import("onnxruntime-web/webgpu")
        : await import("onnxruntime-web/wasm");

      ort.env.wasm.wasmPaths = ORT_WASM_CDN;
      ort.env.wasm.numThreads = globalThis.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 2)
        : 1;
      ort.env.wasm.proxy = false;
      ort.env.logLevel = "error";

      const [cfgs, indexer] = await Promise.all([
        fetchCachedJson<SupertonicConfig>(`${HF_BASE}/onnx/tts.json`),
        fetchCachedJson<number[]>(`${HF_BASE}/onnx/unicode_indexer.json`),
      ]);

      let completedBytes = 0;
      const sessions: Record<string, OrtType.InferenceSession> = {};
      let webGpuActiveCount = 0;

      for (const file of MODEL_FILES) {
        const url = `${HF_BASE}/${file.path}`;
        let lastPct = -1;
        const bytes = await fetchCachedBytes(url, (loaded) => {
          const overall = Math.min(
            99,
            Math.round(
              ((completedBytes + Math.min(loaded, file.approxBytes)) /
                TOTAL_APPROX_BYTES) *
                100,
            ),
          );
          if (overall !== lastPct) {
            lastPct = overall;
            self.postMessage({
              type: "progress",
              progress: overall,
              message: `Downloading... ${overall}%`,
            });
          }
        });
        completedBytes += file.approxBytes;

        self.postMessage({
          type: "progress",
          progress: Math.min(
            99,
            Math.round((completedBytes / TOTAL_APPROX_BYTES) * 100),
          ),
          message: "Initializing...",
        });

        const created = await createOrtSession(ort, bytes, hasWebGpu);
        sessions[file.key] = created.session;
        if (created.usedWebGpu) webGpuActiveCount += 1;
      }

      runtime = {
        ort,
        cfgs,
        indexer,
        dpOrt: sessions.dp,
        textEncOrt: sessions.textEnc,
        vectorEstOrt: sessions.vectorEst,
        vocoderOrt: sessions.vocoder,
        styles: new Map(),
        usedWebGpu: webGpuActiveCount > 0,
      };

      // Preload initial requested voice style if provided
      if (payload?.voice) {
        await getVoiceStyle(runtime, String(payload.voice));
      }

      self.postMessage({
        id,
        ok: true,
        result: {
          ready: true,
          sampleRate: cfgs.ae.sample_rate,
          backend: webGpuActiveCount > 0 ? "WebGPU" : "WASM",
        },
      });
      return;
    }

    if (type === "synthesize") {
      if (typeof id !== "number") {
        throw new Error("Missing synthesis request id.");
      }

      // Queue onto inferQueue so ONNX sessions NEVER run concurrently
      const runSynthesize = async () => {
        const isCancelled = () => cancelledIds.has(id);
        if (isCancelled()) {
          cancelledIds.delete(id);
          return;
        }
        if (!runtime) {
          throw new Error("Supertonic worker is not initialized.");
        }

        const text = String(payload?.text ?? "").trim();
        const voice = String(payload?.voice ?? "F1");
        const speed = Number(payload?.speed ?? 1.0);
        const style = await getVoiceStyle(runtime, voice);
        if (isCancelled()) {
          cancelledIds.delete(id);
          return;
        }

        const chunks = chunkText(text);
        const segments: Float32Array[] = [];
        const sampleRate = runtime.cfgs.ae.sample_rate;
        const leadSilenceLen = Math.floor(0.18 * sampleRate);
        const interSilenceLen = Math.floor(0.24 * sampleRate);
        const tailSilenceLen = Math.floor(0.12 * sampleRate);
        const totalSteps = runtime.usedWebGpu ? 10 : 8;

        for (let i = 0; i < chunks.length; i++) {
          if (isCancelled()) {
            cancelledIds.delete(id);
            return;
          }
          const seg = await inferChunk(
            runtime,
            chunks[i],
            style,
            speed,
            totalSteps,
            isCancelled,
          );
          if (!seg) {
            cancelledIds.delete(id);
            return;
          }
          if (seg.length > 0) {
            if (segments.length > 0) {
              segments.push(new Float32Array(interSilenceLen));
            }
            segments.push(seg);
          }
        }

        if (isCancelled()) {
          cancelledIds.delete(id);
          return;
        }

        const speechLen = segments.reduce((sum, s) => sum + s.length, 0);
        if (speechLen === 0) {
          self.postMessage({
            id,
            ok: true,
            result: { audio: new Float32Array(0), sampleRate },
          });
          return;
        }

        const audio = new Float32Array(
          leadSilenceLen + speechLen + tailSilenceLen,
        );
        let offset = leadSilenceLen;
        for (const seg of segments) {
          audio.set(seg, offset);
          offset += seg.length;
        }

        self.postMessage(
          {
            id,
            ok: true,
            result: {
              audio,
              sampleRate,
            },
          },
          [audio.buffer],
        );
      };

      inferQueue = inferQueue.then(runSynthesize).catch((err) => {
        cancelledIds.delete(id);
        self.postMessage({
          id,
          ok: false,
          error: serializeError(err),
        });
      });
      return;
    }

    if (type === "cancel") {
      if (typeof id === "number") {
        cancelledIds.add(id);
      }
      return;
    }
  } catch (error) {
    if (typeof id === "number") {
      cancelledIds.delete(id);
    }
    self.postMessage({
      id,
      ok: false,
      error: serializeError(error),
    });
  }
});
