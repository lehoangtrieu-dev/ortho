import { ArrowRight, ChevronDown, Heart } from "lucide-react";
import { StatusPill } from "./StatusPill";
import { AccountMenu } from "./AccountMenu";
import type { AppMode, CardProgress, SpeakingPart } from "../types";
import { SPELL_MAX_LIVES } from "../hooks/useSpellSession";

export type AppView = "home" | "study" | "settings" | "words";

interface Props {
  view: AppView;
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onGoHome: () => void;
  onStartStudy: () => void;
  dueTodayCount?: number;
  speakingPart: SpeakingPart;
  speakingIsFullMock?: boolean;
  speakingProgress?: string;
  speakingTopic?: string;
  spellScore?: number;
  spellBest?: number;
  spellLivesLeft?: number;
  spellActive?: boolean;
  completedIds: string[];
  totalVocab: number;
  cardProgress?: CardProgress;
  isSettings: boolean;
  isWords: boolean;
  isLearning: boolean;
  setIsSettings: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenWords: () => void;
}

export const Navbar = ({
  view,
  mode,
  onModeChange,
  onGoHome,
  onStartStudy,
  dueTodayCount = 0,
  speakingPart,
  speakingIsFullMock = false,
  speakingProgress,
  speakingTopic,
  spellScore = 0,
  spellBest = 0,
  spellLivesLeft = SPELL_MAX_LIVES,
  spellActive = false,
  completedIds,
  totalVocab,
  cardProgress,
  isSettings,
  isWords,
  isLearning,
  setIsSettings,
  onOpenWords,
}: Props) => {
  const hasInProgressSession =
    completedIds.length > 0 && completedIds.length < totalVocab;

  const studyButtonLabel = hasInProgressSession
    ? `Resume ${completedIds.length}/${totalVocab}`
    : dueTodayCount > 0
      ? `Review (${dueTodayCount})`
      : "Start";

  const showVocabStatus = view === "study" && mode === "vocab" && isLearning;
  const showSpeakingStatus = view === "study" && mode === "speaking";
  const showSpellStatus = view === "study" && mode === "spell" && spellActive;

  return (
    <header className="relative z-30 w-full shrink-0 border-b border-blue-950/5 bg-white/50 backdrop-blur-md">
      <nav aria-label="Primary" className="w-full px-4 sm:px-6 py-3 sm:py-4">
        <div className="grid grid-cols-[auto_1fr] sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2.5 lg:gap-y-0">
          {/* Brand + Mode Switcher (compact select on < sm, 3-tab toggle on sm+) */}
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 order-1">
            <button
              type="button"
              onClick={onGoHome}
              aria-current={view === "home" ? "page" : undefined}
              className="min-h-8 px-1 -ml-1 rounded text-lg sm:text-xl font-bold text-blue-950 tracking-tighter cursor-pointer hover:opacity-80 transition-opacity shrink-0 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              ortho<span className="text-blue-950/40">.</span>
            </button>

            {/* Compact mobile mode selector (keeps mobile navbar to 1 row on Home, 2 when studying) */}
            <div className="relative inline-flex items-center sm:hidden shrink-0">
              <select
                aria-label="Study mode"
                value={view === "home" ? "home" : mode}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "home") {
                    onGoHome();
                  } else {
                    onModeChange(val as AppMode);
                  }
                }}
                className="appearance-none rounded-md border border-blue-950/15 bg-blue-950/3 pl-2.5 pr-6 py-1 text-[10px] uppercase tracking-wider font-medium text-blue-950/80 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              >
                <option value="home">HOME</option>
                <option value="vocab">VOCAB</option>
                <option value="spell">SPELL</option>
                <option value="speaking">SPEAK</option>
              </select>
              <ChevronDown
                size={12}
                aria-hidden="true"
                className="pointer-events-none absolute right-1.5 text-blue-950/50"
              />
            </div>

            <div
              role="group"
              aria-label="Study mode"
              className="hidden sm:inline-flex items-center rounded-md border border-blue-950/15 bg-blue-950/3 p-0.5 shrink-0"
            >
              {(["vocab", "spell", "speaking"] as AppMode[]).map((item) => {
                const active = view === "study" && mode === item;
                const label =
                  item === "vocab"
                    ? "Vocab"
                    : item === "speaking"
                      ? "Speak"
                      : "Spell";
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onModeChange(item)}
                    className={`px-2.5 py-1 rounded-sm text-[10px] uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                      active
                        ? "bg-blue-950 text-white font-bold"
                        : "text-blue-950/55 hover:text-blue-950"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Actions: Start (on Home) + AccountMenu */}
          <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0 order-2 lg:order-3 lg:col-start-3">
            {view === "home" && (
              <button
                type="button"
                onClick={onStartStudy}
                className="min-h-8 px-2.5 sm:px-3.5 py-1.5 rounded-md text-[10px] sm:text-[11px] uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              >
                <span className="sm:hidden">
                  {hasInProgressSession ? "Resume" : "Start"}
                </span>
                <span className="hidden sm:inline">{studyButtonLabel}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            )}

            <AccountMenu
              isSettings={isSettings}
              isWords={isWords}
              setIsSettings={setIsSettings}
              onOpenWords={onOpenWords}
            />
          </div>

          {/* Center Status Strip (row 2 on mobile/tablet, center column on lg+) */}
          {showVocabStatus && (
            <div className="col-span-2 lg:col-span-1 lg:col-start-2 flex items-center justify-between sm:justify-center gap-4 lg:gap-5 order-4 lg:order-2 pt-2.5 lg:pt-0 border-t border-blue-950/5 lg:border-t-0">
              <div className="flex items-center space-x-3">
                <div className="w-16 sm:w-24 h-1 bg-blue-950/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-950 rounded-full transition-[width]"
                    style={{
                      width: `${(completedIds.length / totalVocab) * 100}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] sm:text-xs tracking-widest text-blue-950/60">
                  {completedIds.length}/{totalVocab}
                </span>
              </div>

              <span
                className="hidden sm:inline text-blue-950/20"
                aria-hidden="true"
              >
                •
              </span>
              <StatusPill cardProgress={cardProgress} />
            </div>
          )}

          {showSpeakingStatus && (
            <div className="col-span-2 lg:col-span-1 lg:col-start-2 flex items-center justify-center gap-2.5 sm:gap-3 min-w-0 order-4 lg:order-2 pt-2.5 lg:pt-0 border-t border-blue-950/5 lg:border-t-0">
              <span className="border border-blue-950/20 bg-blue-950/3 text-blue-950/70 px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] whitespace-nowrap uppercase tracking-widest shrink-0">
                {speakingIsFullMock && !speakingProgress && !speakingTopic
                  ? "Full Mock"
                  : `Part ${speakingPart}${speakingProgress ? ` · ${speakingProgress}` : ""}`}
              </span>
              {speakingTopic && (
                <>
                  <span className="text-blue-950/20 shrink-0">•</span>
                  <span className="text-[10px] sm:text-xs tracking-wide text-blue-950/55 truncate max-w-44 sm:max-w-56">
                    {speakingTopic}
                  </span>
                </>
              )}
            </div>
          )}

          {showSpellStatus && (
            <div className="col-span-2 lg:col-span-1 lg:col-start-2 flex items-center justify-center gap-3 sm:gap-4 order-4 lg:order-2 pt-2.5 lg:pt-0 border-t border-blue-950/5 lg:border-t-0 text-[10px] sm:text-xs uppercase tracking-widest text-blue-950/60 tabular-nums">
              <span>
                Streak{" "}
                <strong className="text-blue-950 font-bold">{spellScore}</strong>
              </span>
              <span className="text-blue-950/20">•</span>
              <span>
                Best{" "}
                <strong className="text-blue-950 font-bold">{spellBest}</strong>
              </span>
              <span className="hidden sm:inline text-blue-950/20">•</span>
              <span
                className="hidden sm:inline-flex items-center gap-1"
                aria-label={`${spellLivesLeft} of ${SPELL_MAX_LIVES} lives remaining`}
              >
                {Array.from({ length: SPELL_MAX_LIVES }, (_, i) => (
                  <Heart
                    key={i}
                    size={12}
                    className={
                      i < spellLivesLeft
                        ? "text-rose-500 fill-rose-500"
                        : "text-blue-950/15"
                    }
                  />
                ))}
              </span>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
};
