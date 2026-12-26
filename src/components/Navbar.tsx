import { ArrowRight } from "lucide-react";
import { StatusPill } from "./StatusPill";
import { AccountMenu } from "./AccountMenu";
import type { CardProgress } from "../types";

export type AppView = "home" | "study" | "settings";

interface Props {
  view: AppView;
  completedIds: string[];
  totalVocab: number;
  cardProgress?: CardProgress;
  isSettings: boolean;
  isLearning: boolean;
  setIsSettings: React.Dispatch<React.SetStateAction<boolean>>;
  onGoHome: () => void;
  onStartStudy: () => void;
  dueTodayCount?: number;
}

export const Navbar = ({
  view,
  completedIds,
  totalVocab,
  cardProgress,
  isSettings,
  isLearning,
  setIsSettings,
  onGoHome,
  onStartStudy,
  dueTodayCount = 0,
}: Props) => {
  const hasInProgressSession =
    completedIds.length > 0 && completedIds.length < totalVocab;

  const studyButtonLabel = hasInProgressSession
    ? `Resume ${completedIds.length}/${totalVocab}`
    : dueTodayCount > 0
      ? `Review (${dueTodayCount})`
      : "Start";

  return (
    <header className="relative z-30 w-full shrink-0 border-b border-blue-950/5 bg-white/50 backdrop-blur-md">
      <nav aria-label="Primary" className="w-full px-4 sm:px-6 py-3 sm:py-4">
        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-y-3 sm:gap-y-0">
          <div className="flex items-center sm:flex-1 order-1">
            <button
              type="button"
              onClick={onGoHome}
              aria-current={view === "home" ? "page" : undefined}
              className="min-h-8 px-1 -ml-1 rounded text-lg sm:text-xl font-bold text-blue-950 tracking-tighter cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              ortho<span className="text-blue-950/40">.</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 sm:flex-1 order-2 sm:order-3">
            {view === "home" && (
              <button
                type="button"
                onClick={onStartStudy}
                className="min-h-8 px-3 sm:px-3.5 py-1.5 rounded-md text-[10px] sm:text-[11px] uppercase tracking-widest bg-blue-950 text-white hover:bg-blue-900 transition-colors cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              >
                <span>{studyButtonLabel}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            )}

            <AccountMenu
              isSettings={isSettings}
              setIsSettings={setIsSettings}
            />
          </div>

          {isLearning && (
            <div className="col-span-2 flex items-center justify-between sm:justify-center sm:flex-1 order-3 sm:order-2 pt-3 sm:pt-0 border-t border-blue-950/5 sm:border-t-0 space-x-0 sm:space-x-6">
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
        </div>
      </nav>
    </header>
  );
};
