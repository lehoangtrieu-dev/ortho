import { useState, useMemo, useRef } from "react";
import {
  ArrowRight,
  Volume2,
  BookOpen,
  MessageSquareQuote,
  RotateCcw,
} from "lucide-react";
import type { CEFRLevel, DictionaryEntry } from "../../types";
import { ExaminerOrb, type OrbState } from "../ExaminerOrb";
import { speakText, stopSpeaking } from "../../lib/audio";
import { getSpeakingSettings } from "../../lib/settings";
import {
  isSupertonicVoice,
  prepareSupertonicAnalyser,
} from "../../lib/supertonic";
import { triggerCorrectConfetti } from "../../lib/confetti";

interface Props {
  entries: DictionaryEntry[];
  activeLevels: CEFRLevel[];
  seed: number;
  onStartSpelling: () => void;
}

const FALLBACK_ENTRY: DictionaryEntry = {
  id: 0,
  w: "accommodation",
  level: "B2",
  ipa: "/əˌkɒm.əˈdeɪ.ʃən/",
  top: ["CUL"],
  col: [],
  pos: "noun",
  pat: "",
  defn: "A place to live, work, or stay in.",
  syn: [],
  ex: ["We booked affordable [accommodation] near the city centre."],
};

function pickDemoWords(
  entries: DictionaryEntry[],
  activeLevels: CEFRLevel[],
  seed: number,
): DictionaryEntry[] {
  const levelSet = new Set<CEFRLevel>(
    activeLevels.length > 0 ? activeLevels : ["B1", "B2"],
  );
  const pool = entries.filter((e) => {
    if (!levelSet.has(e.level)) return false;
    const w = e.w.trim();
    return w.length >= 6 && w.length <= 13 && !/\s/.test(w) && e.ex?.length > 0;
  });

  if (pool.length === 0) return [FALLBACK_ENTRY];

  const picked: DictionaryEntry[] = [];
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const used = new Set<number>();

  for (let i = 0; i < Math.min(6, pool.length); i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const idx = state % pool.length;
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(pool[idx]);
    }
  }
  return picked.length > 0 ? picked : [FALLBACK_ENTRY];
}

export const SpellingShowcaseSection = ({
  entries,
  activeLevels,
  seed,
  onStartSpelling,
}: Props) => {
  const demoWords = useMemo(
    () => pickDemoWords(entries, activeLevels, seed),
    [entries, activeLevels, seed],
  );

  const [wordIndex, setWordIndex] = useState(0);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "incorrect">("idle");
  const [showDef, setShowDef] = useState(true);
  const [showSentence, setShowSentence] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);

  const word = demoWords[wordIndex % demoWords.length] ?? FALLBACK_ENTRY;
  const blankedSentence = (word.ex?.[0] ?? "").replace(/\[.*?\]/g, "_____");
  const spokenSentence = (word.ex?.[0] ?? "").replace(/\[(.*?)\]/g, "$1");

  const playAudio = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    runIdRef.current += 1;
    const runId = runIdRef.current;
    stopSpeaking();

    const settings = getSpeakingSettings();
    setAnalyser(
      isSupertonicVoice(settings.voiceURI)
        ? prepareSupertonicAnalyser()
        : null,
    );
    setIsSpeaking(true);
    try {
      await speakText(clean, {
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    } finally {
      if (runIdRef.current === runId) {
        setIsSpeaking(false);
      }
    }
  };

  const handleCheck = () => {
    const attempt = input.trim();
    if (!attempt || status !== "idle") return;
    if (attempt.toLowerCase() === word.w.trim().toLowerCase()) {
      setStatus("correct");
      triggerCorrectConfetti();
    } else {
      setStatus("incorrect");
      if (
        typeof window !== "undefined" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        cardRef.current?.animate(
          [
            { transform: "translateX(0px)" },
            { transform: "translateX(-8px)" },
            { transform: "translateX(8px)" },
            { transform: "translateX(-5px)" },
            { transform: "translateX(5px)" },
            { transform: "translateX(0px)" },
          ],
          { duration: 240, easing: "ease-in-out" },
        );
      }
    }
  };

  const handleNextDemo = () => {
    stopSpeaking();
    setIsSpeaking(false);
    const nextIdx = (wordIndex + 1) % demoWords.length;
    setWordIndex(nextIdx);
    setInput("");
    setStatus("idle");
    setShowSentence(false);
    const nextWord = demoWords[nextIdx];
    if (nextWord) {
      void playAudio(nextWord.w);
    }
  };

  const orbState: OrbState = isSpeaking ? "speaking" : "idle";

  return (
    <section
      aria-labelledby="spelling-showcase-heading"
      className="w-full border-t border-blue-950/10 bg-white scroll-reveal"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Live Playable Mini Spelling Bee Card */}
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div
              ref={cardRef}
              className="rounded-md border border-blue-950/15 bg-blue-950/[0.015] p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => void playAudio(word.w)}
                    aria-label="Listen to sample word"
                    title="Play word"
                    className="rounded-full cursor-pointer active:scale-[0.96] transition-transform shrink-0 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
                  >
                    <ExaminerOrb
                      state={orbState}
                      analyser={orbState === "speaking" ? analyser : null}
                      className="size-20 sm:size-24"
                    />
                  </button>

                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                      {word.level} · {word.pos}
                    </span>
                    <p className="text-xs text-blue-950/65">
                      Tap the orb to hear the word.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNextDemo}
                  aria-label="Try another sample word"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-950/15 bg-white text-[10px] uppercase tracking-widest text-blue-950/60 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw size={11} />
                  <span>New</span>
                </button>
              </div>

              {/* Input + Check */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (status !== "idle") setStatus("idle");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (status === "idle") handleCheck();
                      else handleNextDemo();
                    }
                  }}
                  spellCheck={false}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  placeholder="Type what you hear..."
                  aria-label="Try spelling the sample word"
                  className={`flex-1 px-3.5 py-2.5 rounded-md border bg-white text-sm font-bold outline-none transition-colors placeholder:font-normal placeholder:text-blue-950/30 ${
                    status === "correct"
                      ? "border-emerald-500 text-emerald-700"
                      : status === "incorrect"
                        ? "border-rose-500 text-rose-600 line-through"
                        : "border-blue-950/20 text-blue-950 focus:border-blue-950"
                  }`}
                />

                <button
                  type="button"
                  onClick={status === "idle" ? handleCheck : handleNextDemo}
                  disabled={status === "idle" && input.trim().length === 0}
                  className="px-5 py-2.5 rounded-md bg-blue-950 text-white text-[10px] uppercase tracking-widest font-bold hover:bg-blue-900 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
                >
                  {status === "idle" ? "Check" : "Next"}
                </button>
              </div>

              {status !== "idle" && (
                <div className="flex flex-wrap items-baseline gap-2.5 text-xs">
                  <span
                    className={`font-bold ${
                      status === "correct"
                        ? "text-emerald-700"
                        : "text-blue-950"
                    }`}
                  >
                    {word.w}
                  </span>
                  <span className="text-blue-950/45">{word.ipa}</span>
                </div>
              )}

              {/* Hints */}
              <div className="pt-3 border-t border-dashed border-blue-950/15 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void playAudio(word.w)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-blue-950/15 bg-white text-[10px] uppercase tracking-widest text-blue-950/60 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
                  >
                    <Volume2 size={11} />
                    <span>Replay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDef((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-blue-950/15 bg-white text-[10px] uppercase tracking-widest text-blue-950/60 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
                  >
                    <BookOpen size={11} />
                    <span>Definition</span>
                  </button>

                  {blankedSentence && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowSentence(true);
                        void playAudio(spokenSentence);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-blue-950/15 bg-white text-[10px] uppercase tracking-widest text-blue-950/60 hover:border-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
                    >
                      <MessageSquareQuote size={11} />
                      <span>Sentence</span>
                    </button>
                  )}
                </div>

                {showDef && (
                  <p className="text-xs text-blue-950/75 leading-relaxed">
                    {word.defn}
                  </p>
                )}

                {showSentence && blankedSentence && (
                  <p className="text-xs text-blue-950/60 leading-relaxed">
                    “{blankedSentence}”
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Pitch + Details + CTA */}
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-6">
            <div className="space-y-3">
              <h2
                id="spelling-showcase-heading"
                className="font-sans font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[0.9] text-blue-950"
              >
                Spell what
                <br />
                you hear<span className="text-blue-950/35">.</span>
              </h2>
              <p className="text-xs sm:text-sm text-blue-950/70 leading-relaxed">
                Train ear-to-spelling accuracy for IELTS Listening. Words ramp
                up in difficulty across your chosen levels.
              </p>
            </div>

            <div className="divide-y divide-blue-950/10 border-y border-blue-950/10 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">3 Lives</span>
                <span className="text-blue-950/55">
                  Build streaks & beat your best
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Auto Ramp</span>
                <span className="text-blue-950/55">
                  Scales across your levels
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Hints</span>
                <span className="text-blue-950/55">
                  Definition & spoken sentence
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartSpelling}
              className="w-fit min-h-11 px-6 py-3 rounded-md text-xs uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-all cursor-pointer inline-flex items-center gap-2.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              <span>Try Spelling</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
