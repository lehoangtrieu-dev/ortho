import { useState, useId } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import type { WritingCorrectionCategory } from "../../types";

interface Props {
  onStartWriting: () => void;
}

type PreviewTab = "chart" | "review";

const DEMO_CORRECTIONS: Record<
  string,
  {
    original?: string;
    corrected: string;
    category: WritingCorrectionCategory;
    reason: string;
  }
> = {
  grammar: {
    original: "was rose sharply",
    corrected: "rose sharply",
    category: "grammar",
    reason: "'Rise' is intransitive and cannot be used in the passive voice.",
  },
  vocab: {
    original: "went up a lot",
    corrected: "surged",
    category: "vocabulary",
    reason: "'Surged' is more concise and matches formal Academic Task 1 register.",
  },
  coherence: {
    original: "Besides,",
    corrected: "In contrast,",
    category: "coherence",
    reason: "Use a contrast linker when comparing opposing regional trends.",
  },
};

const CATEGORY_STYLE: Record<
  WritingCorrectionCategory,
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
  coherence: {
    label: "Coherence",
    text: "text-sky-600",
    inline:
      "text-sky-600 decoration-sky-500 hover:bg-sky-500/8 focus-visible:outline-sky-600",
    underline: "decoration-sky-500",
  },
};

export const WritingShowcaseSection = ({ onStartWriting }: Props) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>("chart");
  const baseId = useId();

  const renderInlineFix = (key: keyof typeof DEMO_CORRECTIONS) => {
    const item = DEMO_CORRECTIONS[key];
    const style = CATEGORY_STYLE[item.category];
    const popoverId = `${baseId}-write-${key}`;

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
      aria-labelledby="writing-showcase-heading"
      className="w-full border-t border-blue-950/10 bg-blue-950/[0.018] scroll-reveal"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Interactive Task 1 Vector Chart + Inline Essay Review Card */}
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="rounded-md border border-blue-950/15 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                    Task 1 · Line Graph · 168 / 150w
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-blue-950">
                    CO2 Emissions by Region (2000–2040)
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Preview writing view"
                  className="inline-flex rounded-md border border-blue-950/15 bg-blue-950/3 p-0.5 shrink-0"
                >
                  {(
                    [
                      { id: "chart", label: "Chart" },
                      { id: "review", label: "Review" },
                    ] as { id: PreviewTab; label: string }[]
                  ).map((item) => {
                    const active = previewTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPreviewTab(item.id)}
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

              {previewTab === "chart" ? (
                <div className="space-y-3 pt-1">
                  <svg
                    viewBox="0 0 460 190"
                    role="img"
                    aria-label="Sample IELTS Task 1 vector line graph"
                    className="w-full h-auto block select-none"
                  >
                    {[
                      { y: 158, label: "0B" },
                      { y: 120, label: "5B" },
                      { y: 82, label: "10B" },
                      { y: 44, label: "15B" },
                      { y: 14, label: "20B" },
                    ].map((tick) => (
                      <g key={tick.label}>
                        <line
                          x1="36"
                          y1={tick.y}
                          x2="444"
                          y2={tick.y}
                          stroke={
                            tick.label === "0B"
                              ? "rgba(23,37,84,0.28)"
                              : "rgba(23,37,84,0.1)"
                          }
                          strokeDasharray={
                            tick.label === "0B" ? undefined : "3 3"
                          }
                        />
                        <text
                          x="30"
                          y={tick.y + 3.5}
                          textAnchor="end"
                          fontSize="9"
                          fill="rgba(23,37,84,0.5)"
                        >
                          {tick.label}
                        </text>
                      </g>
                    ))}

                    {[
                      { x: 46, label: "2000" },
                      { x: 144, label: "2010" },
                      { x: 242, label: "2020" },
                      { x: 340, label: "2030*" },
                      { x: 438, label: "2040*" },
                    ].map((tick) => (
                      <text
                        key={tick.label}
                        x={tick.x}
                        y="178"
                        textAnchor="middle"
                        fontSize="9"
                        fill="rgba(23,37,84,0.6)"
                      >
                        {tick.label}
                      </text>
                    ))}

                    {/* Asia-Pacific */}
                    <path
                      d="M 46 102 L 144 58 L 242 30 L 340 20 L 438 28"
                      fill="none"
                      stroke="#172554"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {[
                      [46, 102],
                      [144, 58],
                      [242, 30],
                      [340, 20],
                      [438, 28],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={`ap-${idx}`}
                        cx={cx}
                        cy={cy}
                        r="3.2"
                        fill="#ffffff"
                        stroke="#172554"
                        strokeWidth="2"
                      />
                    ))}

                    {/* North America */}
                    <path
                      d="M 46 111 L 144 113 L 242 119 L 340 127 L 438 136"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {[
                      [46, 111],
                      [144, 113],
                      [242, 119],
                      [340, 127],
                      [438, 136],
                    ].map(([cx, cy], idx) => (
                      <rect
                        key={`na-${idx}`}
                        x={cx - 3}
                        y={cy - 3}
                        width="6"
                        height="6"
                        fill="#ffffff"
                        stroke="#2563eb"
                        strokeWidth="2"
                      />
                    ))}

                    {/* Europe */}
                    <path
                      d="M 46 125 L 144 127 L 242 134 L 340 140 L 438 146"
                      fill="none"
                      stroke="#0d9488"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {[
                      [46, 125],
                      [144, 127],
                      [242, 134],
                      [340, 140],
                      [438, 146],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={`eu-${idx}`}
                        cx={cx}
                        cy={cy}
                        r="3"
                        fill="#ffffff"
                        stroke="#0d9488"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-950/10 text-[10px] text-blue-950/65">
                    <div className="flex flex-wrap items-center gap-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-blue-950 inline-block" />
                        Asia-Pacific
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-blue-600 inline-block" />
                        North America
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-teal-600 inline-block" />
                        Europe
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("review")}
                      className="text-[10px] uppercase tracking-widest text-blue-950/55 hover:text-blue-950 transition-colors cursor-pointer"
                    >
                      See AI review →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-dashed border-blue-950/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-widest">
                    <span className="text-blue-950/45">
                      Tap an underline to inspect
                    </span>
                    <div className="flex items-center gap-3">
                      {(
                        [
                          "grammar",
                          "vocabulary",
                          "coherence",
                        ] as WritingCorrectionCategory[]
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
                    Overall, emissions in Asia-Pacific{" "}
                    {renderInlineFix("grammar")} between 2000 and 2020, where
                    output {renderInlineFix("vocab")} from 7.8 to 17.2 billion
                    tonnes. {renderInlineFix("coherence")} North America and
                    Europe are both projected to decline steadily through 2040.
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
                      Overall, Asia-Pacific is by far the largest emitter across
                      the entire period, peaking in 2030 before edging down,
                      whereas North America and Europe follow a steady downward
                      trajectory.
                    </p>
                  </details>
                </div>
              )}
            </div>
          </div>

          {/* Right: Pitch + Task Breakdown + CTA */}
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-6">
            <div className="space-y-3">
              <h2
                id="writing-showcase-heading"
                className="font-sans font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[0.9] text-blue-950"
              >
                Write under
                <br />
                exam focus<span className="text-blue-950/35">.</span>
              </h2>
              <p className="text-xs sm:text-sm text-blue-950/70 leading-relaxed">
                Practice Academic Task 1 and Task 2 with clean vector visuals,
                live word counts, and inline band-scored feedback.
              </p>
            </div>

            <div className="divide-y divide-blue-950/10 border-y border-blue-950/10 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Task 1</span>
                <span className="text-blue-950/55">
                  49 vector charts, maps &amp; diagrams
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Task 2</span>
                <span className="text-blue-950/55">
                  49 essays across all 5 IELTS types
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-bold text-blue-950">Custom</span>
                <span className="text-blue-950/55">
                  Paste any prompt or chart image
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartWriting}
              className="w-fit min-h-11 px-6 py-3 rounded-md text-xs uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-all cursor-pointer inline-flex items-center gap-2.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              <span>Try Writing</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
