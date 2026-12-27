import { useEffect, useRef, useState } from "react";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface ExaminerOrbProps {
  state: OrbState;
  analyser?: AnalyserNode | null;
  className?: string;
}

const STATE_PALETTE: Record<OrbState, { core: string; halo: string }> = {
  idle: { core: "#64748b", halo: "rgba(100, 116, 139, 0.42)" },
  listening: { core: "#e11d48", halo: "rgba(225, 29, 72, 0.48)" },
  thinking: { core: "#4338ca", halo: "rgba(67, 56, 202, 0.48)" },
  speaking: { core: "#1e40af", halo: "rgba(30, 64, 175, 0.52)" },
};

const BASE_ROTATION_DEG_PER_SEC: Record<OrbState, number> = {
  idle: 14,
  listening: 28,
  thinking: 165,
  speaking: 46,
};

const SCALE_INTENSITY: Record<OrbState, number> = {
  idle: 0,
  listening: 0.15,
  thinking: 0,
  speaking: 0.18,
};

const PRIMARY_SWIRL_BG =
  "radial-gradient(circle at 28% 28%, rgba(255,255,255,0.62), transparent 46%)," +
  "radial-gradient(circle at 74% 66%, rgba(255,255,255,0.34), transparent 42%)," +
  "radial-gradient(circle at 38% 82%, rgba(0,0,0,0.32), transparent 52%)";

const SECONDARY_SWIRL_BG =
  "radial-gradient(circle at 68% 26%, rgba(255,255,255,0.38), transparent 44%)," +
  "radial-gradient(circle at 24% 68%, rgba(15,23,42,0.28), transparent 48%)";

const SPECULAR_GLOSS_BG =
  "radial-gradient(circle at 33% 24%, rgba(255,255,255,0.74), rgba(255,255,255,0) 34%)," +
  "radial-gradient(circle at 50% 50%, rgba(255,255,255,0) 56%, rgba(0,0,0,0.28) 100%)";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

export const ExaminerOrb = ({
  state,
  analyser = null,
  className = "",
}: ExaminerOrbProps) => {
  const reducedMotion = usePrefersReducedMotion();
  const bodyRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const swirlPrimaryRef = useRef<HTMLDivElement>(null);
  const swirlSecondaryRef = useRef<HTMLDivElement>(null);

  const palette = STATE_PALETTE[state];

  useEffect(() => {
    const body = bodyRef.current;
    const halo = haloRef.current;
    const primary = swirlPrimaryRef.current;
    const secondary = swirlSecondaryRef.current;
    if (!body || !halo || !primary || !secondary) return;

    if (reducedMotion) {
      body.style.transform = "scale(1)";
      halo.style.transform = "scale(1)";
      halo.style.opacity = "0.35";
      primary.style.transform = "rotate(0deg)";
      secondary.style.transform = "rotate(0deg)";
      return;
    }

    let rafId = 0;
    let anglePrimary = 0;
    let angleSecondary = 0;
    let smoothedLevel = 0;
    let syntheticPhase = 0;
    let lastTime = performance.now();
    let sampleBuffer = analyser
      ? new Uint8Array(analyser.frequencyBinCount)
      : null;

    const readAudioLevel = (dt: number): number => {
      if (state !== "speaking" && state !== "listening") return 0;

      if (analyser) {
        if (!sampleBuffer || sampleBuffer.length !== analyser.frequencyBinCount) {
          sampleBuffer = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteTimeDomainData(sampleBuffer);

        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < sampleBuffer.length; i++) {
          const centered = (sampleBuffer[i] - 128) / 128;
          const abs = Math.abs(centered);
          if (abs > peak) peak = abs;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / sampleBuffer.length);
        // Blend RMS and peak so syllables feel punchy without clipping flat
        const raw = rms * 0.7 + peak * 0.3;
        if (raw < 0.025) return 0;

        const gain = state === "listening" ? 3.2 : 2.3;
        const boosted = Math.min(1, (raw - 0.025) * gain);
        return Math.pow(boosted, 0.78);
      }

      // Smooth organic fallback when using browser SpeechSynthesis (no AnalyserNode)
      if (state === "speaking") {
        syntheticPhase += dt * 10.5;
        const wave =
          0.42 +
          0.32 * Math.sin(syntheticPhase) +
          0.22 * Math.sin(syntheticPhase * 1.73 + 1.1) +
          0.12 * Math.sin(syntheticPhase * 3.1 + 0.4);
        return Math.max(0, Math.min(1, wave));
      }

      return 0;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const targetLevel = readAudioLevel(dt);
      const responseSpeed = targetLevel > smoothedLevel ? 18 : 10;
      smoothedLevel +=
        (targetLevel - smoothedLevel) * Math.min(1, dt * responseSpeed);

      const idleBreath = state === "idle" ? Math.sin(now / 950) * 0.025 : 0;
      const thinkingPulse =
        state === "thinking" ? Math.sin(now / 210) * 0.032 : 0;
      const liveBreath =
        state === "listening" || state === "speaking"
          ? Math.sin(now / 650) * 0.012
          : 0;

      const bodyScale =
        1 +
        idleBreath +
        thinkingPulse +
        liveBreath +
        smoothedLevel * SCALE_INTENSITY[state];

      const spinSpeed =
        BASE_ROTATION_DEG_PER_SEC[state] + smoothedLevel * 115;
      anglePrimary = (anglePrimary + spinSpeed * dt) % 360;
      angleSecondary = (angleSecondary - spinSpeed * 0.62 * dt) % 360;

      const haloScale =
        1 +
        thinkingPulse * 1.4 +
        idleBreath * 1.2 +
        smoothedLevel * 0.28;
      const haloOpacity =
        state === "thinking"
          ? 0.48 + Math.sin(now / 210) * 0.14
          : Math.min(0.85, 0.34 + smoothedLevel * 0.48);

      body.style.transform = `scale(${bodyScale.toFixed(4)})`;
      halo.style.transform = `scale(${haloScale.toFixed(4)})`;
      halo.style.opacity = haloOpacity.toFixed(3);
      primary.style.transform = `rotate(${anglePrimary.toFixed(2)}deg)`;
      secondary.style.transform = `rotate(${angleSecondary.toFixed(2)}deg)`;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state, analyser, reducedMotion]);

  return (
    <div
      data-state={state}
      aria-hidden="true"
      className={`relative flex items-center justify-center select-none ${className}`}
    >
      {/* Audio-reactive outer aura (compositor-only scale + opacity) */}
      <div
        ref={haloRef}
        className="pointer-events-none absolute inset-[6%] rounded-full blur-2xl transition-colors duration-300"
        style={{ backgroundColor: palette.halo }}
      />

      {/* Glossy sphere */}
      <div
        ref={bodyRef}
        className="relative size-[78%] rounded-full overflow-hidden transition-colors duration-300"
        style={{
          backgroundColor: palette.core,
          boxShadow: `0 10px 32px -10px ${palette.halo}`,
        }}
      >
        <div
          ref={swirlPrimaryRef}
          className="absolute -inset-[16%] rounded-full blur-[6px]"
          style={{ background: PRIMARY_SWIRL_BG }}
        />
        <div
          ref={swirlSecondaryRef}
          className="absolute -inset-[14%] rounded-full blur-[8px]"
          style={{ background: SECONDARY_SWIRL_BG }}
        />
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: SPECULAR_GLOSS_BG }}
        />
      </div>
    </div>
  );
};
