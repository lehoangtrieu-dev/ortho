import type { RecordedAudio } from "../types";
import {
  isSupertonicVoice,
  parseSupertonicVoiceId,
  speakWithSupertonic,
  stopSupertonic,
} from "./supertonic";

/**
 * Return English browser speechSynthesis voices sorted with British English first.
 */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }

  const voices = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith("en"));

  return [...voices].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      let s = 0;
      const name = v.name.toLowerCase();
      if (v.lang.toLowerCase().startsWith("en-gb")) s += 30;
      else if (v.lang.toLowerCase().startsWith("en-au")) s += 15;
      else if (v.lang.toLowerCase().startsWith("en-us")) s += 10;
      if (name.includes("natural") || name.includes("online")) s += 25;
      if (name.includes("google uk")) s += 20;
      if (
        name.includes("libby") ||
        name.includes("ryan") ||
        name.includes("sonia") ||
        name.includes("daniel")
      ) {
        s += 15;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

export function pickEnglishVoice(
  preferredURI?: string,
): SpeechSynthesisVoice | null {
  const voices = getEnglishVoices();
  if (voices.length === 0) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }
  return voices[0];
}

export function stopSpeaking() {
  stopSupertonic();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserTts(
  text: string,
  options?: { rate?: number; voiceURI?: string },
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }

    const wasBusy =
      window.speechSynthesis.speaking || window.speechSynthesis.pending;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = options?.rate ?? 0.95;

    const voice = pickEnglishVoice(options?.voiceURI);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }

    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    utterance.onend = done;
    utterance.onerror = done;

    // Chrome can clip the first word if speak() fires on the same tick as cancel()
    if (wasBusy) {
      window.setTimeout(() => window.speechSynthesis.speak(utterance), 60);
    } else {
      window.speechSynthesis.speak(utterance);
    }
  });
}

/**
 * Speak text aloud using either local Supertonic v1 (when a Supertonic voice
 * is selected) or browser Web Speech Synthesis (with graceful fallback).
 */
export async function speakText(
  text: string,
  options?: { rate?: number; voiceURI?: string },
): Promise<void> {
  stopSpeaking();

  if (isSupertonicVoice(options?.voiceURI)) {
    try {
      await speakWithSupertonic(text, {
        voice: parseSupertonicVoiceId(options?.voiceURI),
        speed: options?.rate ?? 0.95,
      });
      return;
    } catch (err) {
      // Ignore intentional cancellations; fall back to browser TTS on real errors
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      console.warn("Supertonic failed, falling back to browser TTS:", err);
    }
  }

  await speakWithBrowserTts(text, options);
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

function stripCodecParam(mimeType: string): string {
  return mimeType.split(";")[0].trim() || "audio/webm";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export interface ActiveRecorder {
  analyser: AnalyserNode | null;
  stop: () => Promise<RecordedAudio>;
  cancel: () => void;
}

/**
 * Starts microphone recording with cross-browser MIME negotiation, exposing a
 * Web Audio AnalyserNode (and optional RMS level callback) for live voice reactivity.
 */
export async function startAudioRecorder(
  onLevel?: (level: number) => void,
): Promise<ActiveRecorder> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    throw new Error(
      "Microphone recording is not supported in this browser or context.",
    );
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chosenMime = pickSupportedMimeType();
  const recorder = chosenMime
    ? new MediaRecorder(stream, { mimeType: chosenMime })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  const startedAt = Date.now();

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  // Live microphone AnalyserNode (drives orb / optional RMS level callback)
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let rafId: number | null = null;

  if (typeof AudioContext !== "undefined") {
    try {
      audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      if (onLevel) {
        const activeAnalyser = analyser;
        const dataArray = new Uint8Array(activeAnalyser.frequencyBinCount);
        const tick = () => {
          activeAnalyser.getByteTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          onLevel(Math.min(1, rms * 3.5));
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      }
    } catch {
      analyser = null;
      // Non-critical: recording still works without the visualizer
    }
  }

  const cleanupResources = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (onLevel) onLevel(0);
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    stream.getTracks().forEach((track) => track.stop());
  };

  recorder.start(250);

  return {
    analyser,
    stop: () =>
      new Promise<RecordedAudio>((resolve, reject) => {
        if (recorder.state === "inactive") {
          cleanupResources();
          reject(new Error("Recorder was already stopped."));
          return;
        }

        recorder.onstop = async () => {
          try {
            const rawMime = recorder.mimeType || chosenMime || "audio/webm";
            const cleanMime = stripCodecParam(rawMime);
            const blob = new Blob(chunks, { type: cleanMime });
            const base64 = await blobToBase64(blob);
            const objectUrl = URL.createObjectURL(blob);
            const durationSec = Math.max(
              1,
              Math.round((Date.now() - startedAt) / 1000),
            );
            cleanupResources();
            resolve({
              blob,
              objectUrl,
              base64,
              mimeType: cleanMime,
              durationSec,
            });
          } catch (err) {
            cleanupResources();
            reject(err);
          }
        };

        recorder.onerror = () => {
          cleanupResources();
          reject(new Error("Microphone recording failed unexpectedly."));
        };

        recorder.stop();
      }),

    cancel: () => {
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      cleanupResources();
    },
  };
}
