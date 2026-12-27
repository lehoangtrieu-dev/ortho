import { useState, useId } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { ExaminerOrb, type OrbState } from "../ExaminerOrb";
import type { SpeakingCorrectionCategory } from "../../types";

interface Props {
  onStartSpeaking: () => void;
}

const ORB_DEMO_STATES: { id: OrbState; label: string }[] = [
  { id: "speaking", label: "Speaking" },
  { id: "listening", label: "Listening" },
  { id: "thinking", label: "Reviewing" },
];

const DEMO_CORRECTIONS: Record<
  string,
  {
    original?: string;
    corrected: string;
    category: SpeakingCorrectionCategory;
    reason: string;
  }
> = {
  grammar: {
    original: "various of places",
    corrected: "various places",
    category: "grammar",
    reason: "Use 'various' directly before a plural noun without 'of'.",
  },
  vocab: {
    original: "go relax",
    corrected: "unwind",
    category: "vocabulary",
    reason: "'Unwind' is a natural, idiomatic Band 8 verb for relaxing after work.",
  },
  pronunciation: {
    corrected: "comfortable",
    category: "pronunciation",
    reason: "Pronounce in three syllables with first-syllable stress: KUMF-tuh-bul.",
  },
};

const CATEGORY_STYLE: Record<
  SpeakingCorrectionCategory,
  { label: string; text: string; inline: string; underline: string }
> = {
  grammar: {
    label: "Grammar",
    text: "text-orange-600",
    inline:
      "text-orange-600 decoration-orange-500 hover:bg-orange-500/8 focus-visible:outline-orange-600",
    underline: "decoration-orange-500",
  },
  vocabulary: {
    label: "Vocabulary",
    text: "text-violet-600",
    inline:
      "text-violet-600 decoration-violet-500 hover:bg-violet-500/8 focus-visible:outline-violet-600",
    underline: "decoration-violet-500",
  },
  pronunciation: {
    label: "Pronunciation",
    text: "text-sky-600",
    inline:
      "text-sky-600 decoration-sky-500 hover:bg-sky-500/8 focus-visible:outline-sky-600",
    underline: "decoration-sky-500",
  },
};

export const SpeakingShowcaseSection = ({ onStartSpeaking }: Props) => {
  const [orbState, setOrbState] = useState<OrbState>("speaking");
  const baseId = useId();

  const renderInlineFix = (key: keyof typeof DEMO_CORRECTIONS) => {
    const item = DEMO_CORRECTIONS[key];
    const style = CATEGORY_STYLE[item.category];
    const popoverId = `${baseId}-${key}`;

    return (
      <span className="inline">
        {item.original && (
          <>
            <span className="line-through decoration-blue-950/35 text-blue-950/35">
              {item.original}
            </span>{" "}
          </>
        )}
        <button
          type="button"
          popoverTarget={popoverId}
          className={`inline font-medium underline decoration-dashed decoration-[1.5px] underline-offset-[5px] rounded-xs px-0.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${style.inline}`}
        >
          {item.corrected}
        </button>

        <div
          id={popoverId}
          popover="auto"
          className="correction-popover w-68 max-w-[calc(100vw-2rem)] p-3 rounded-md border border-blue-950/20 bg-white shadow-sm text-left space-y-1.5"
        >
          <span
            className={`block text-[9px] uppercase tracking-widest font-bold ${style.text}`}
          >
            {style.label}
          </span>
          <p className="text-xs text-blue-950/80 leading-relaxed">
            {item.reason}
          </p>
        </div>
      </span>
    );
  };

  return (
    <section
      aria-labelledby="speaking-showcase-heading"
      className="w-full border-t border-blue-950/10 bg-blue-950/[0.018] scroll-reveal"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Pitch + Parts + CTA */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                IELTS Speaking
              </span>
              <h2
                id="speaking-showcase-heading"
                className="font-sans font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[0.9] text-blue-950"
              >
                Speak with an
                <br />
                examiner<span className="text-blue-950/35">.</span>
              </h2>
              <p className="text-xs sm:text-sm text-blue-950/70 leading-relaxed">
                Practice Parts 1–3 with a local neural voice. Review your audio
                with band scores, inline fixes, and Band 8 rewrites.
              </p>
            </div>

            <div className="divide-y divide-blue-950/10 border-y border-blue-950/10 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Part 1</span>
                <span className="text-blue-950/55">Interview · 46 topics</span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Part 2</span>
                <span className="text-blue-950/55">
                  Cue cards · 1 min prep, 2 min talk
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Part 3</span>
                <span className="text-blue-950/55">
                  Matched follow-up discussion
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartSpeaking}
              className="w-fit min-h-11 px-6 py-3 rounded-md text-xs uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-all cursor-pointer inline-flex items-center gap-2.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              <span>Try Speaking</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          {/* Right: Interactive Orb + Clickable Inline Diff Preview */}
          <div className="lg:col-span-7">
            <div className="rounded-md border border-blue-950/15 bg-white p-5 sm:p-6 space-y-5">
              {/* Live Orb Preview */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <ExaminerOrb state={orbState} className="size-20 sm:size-24 shrink-0" />
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                      Part 1 · Travel
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-blue-950">
                      Do you like traveling?
                    </p>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Preview examiner state"
                  className="inline-flex rounded-md border border-blue-950/15 bg-blue-950/3 p-0.5 shrink-0"
                >
                  {ORB_DEMO_STATES.map((item) => {
                    const active = orbState === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setOrbState(item.id)}
                        className={`px-2.5 py-1 rounded-sm text-[9px] uppercase tracking-widest transition-colors cursor-pointer ${
                          active
                            ? "bg-blue-950 text-white font-bold"
                            : "text-blue-950/55 hover:text-blue-950"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Inline Diff Sample */}
              <div className="pt-4 border-t border-dashed border-blue-950/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-widest">
                  <span className="text-blue-950/45">
                    Tap an underline to inspect
                  </span>
                  <div className="flex items-center gap-3">
                    {(
                      ["grammar", "vocabulary", "pronunciation"] as SpeakingCorrectionCategory[]
                    ).map((cat) => (
                      <span
                        key={cat}
                        className={`underline decoration-dashed decoration-[1.5px] underline-offset-4 ${CATEGORY_STYLE[cat].text} ${CATEGORY_STYLE[cat].underline}`}
                      >
                        {CATEGORY_STYLE[cat].label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-blue-950/90 leading-[2.1]">
                  Yes, definitely. Traveling lets me explore{" "}
                  {renderInlineFix("grammar")} and {renderInlineFix("vocab")}{" "}
                  somewhere {renderInlineFix("pronunciation")} after a busy
                  month.
                </div>

                <details className="group pt-2 border-t border-dashed border-blue-950/10">
                  <summary className="list-none inline-flex items-center gap-1.5 cursor-pointer select-none text-[10px] uppercase tracking-widest font-bold text-blue-950/55 hover:text-blue-950 transition-colors [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      size={12}
                      className="transition-transform group-open:rotate-90"
                    />
                    <span>Band 8</span>
                  </summary>
                  <p className="mt-2.5 pl-3 border-l-2 border-blue-950/20 text-xs text-blue-950/80 leading-relaxed">
                    Absolutely — getting away gives me a chance to explore new
                    places and properly unwind after a hectic stretch at work.
                  </p>
                </details>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
