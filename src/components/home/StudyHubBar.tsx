import { SlidersHorizontal } from "lucide-react";
import type { HomeSummary } from "../../hooks/useHomeSummary";
import { TOPIC_MAPPING } from "../../types";

interface Props {
  summary: HomeSummary;
  totalWords: number;
  sessionCompletedCount: number;
  sessionTotalCount: number;
  onOpenSettings: () => void;
}

export const StudyHubBar = ({
  summary,
  totalWords,
  sessionCompletedCount,
  sessionTotalCount,
  onOpenSettings,
}: Props) => {
  const hasInProgressSession =
    sessionCompletedCount > 0 && sessionCompletedCount < sessionTotalCount;

  const levelSummary =
    summary.activeLevels.length === 5
      ? "A1 – C1"
      : summary.activeLevels.length > 0
        ? summary.activeLevels.join(", ")
        : "Custom";

  // New visitors get a single quiet summary strip instead of a heavy telemetry grid
  if (!summary.hasProgress && !hasInProgressSession) {
    return (
      <div className="w-full rounded-lg border border-blue-950/12 bg-white/60 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-950/70">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {totalWords > 0 && (
            <>
              <span>
                <strong className="text-blue-950">
                  {totalWords.toLocaleString()}
                </strong>{" "}
                words
              </span>
              <span className="text-blue-950/25" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span>
            <strong className="text-blue-950">{levelSummary}</strong>
          </span>
          <span className="text-blue-950/25" aria-hidden="true">
            ·
          </span>
          <span>
            This week:{" "}
            <strong className="text-blue-950">
              {TOPIC_MAPPING[summary.currentTopic]}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="min-h-8 px-2.5 py-1 rounded-md border border-blue-950/15 text-[10px] uppercase tracking-widest text-blue-950/65 hover:text-blue-950 hover:border-blue-950/40 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
        >
          <SlidersHorizontal size={12} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-blue-950/12 bg-blue-950/10 overflow-hidden">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px">
        <div className="bg-white/85 p-4 flex flex-col justify-between gap-1">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            {hasInProgressSession ? "Session" : "Due today"}
          </span>
          {hasInProgressSession ? (
            <div className="space-y-1.5">
              <div className="text-base font-bold text-blue-950">
                {sessionCompletedCount}/{sessionTotalCount}
              </div>
              <div className="w-full h-1 bg-blue-950/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-950 rounded-full transition-[width]"
                  style={{
                    width: `${Math.min(
                      100,
                      (sessionCompletedCount / Math.max(1, sessionTotalCount)) *
                        100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-base font-bold text-blue-950">
                {summary.dueTodayCount}
              </span>
              <span className="text-[11px] text-blue-950/50">
                +{summary.dailyGoal} new
              </span>
            </div>
          )}
        </div>

        <div className="bg-white/85 p-4 flex flex-col justify-between gap-1">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Mastered
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-blue-950">
              {summary.masteredCount}
            </span>
            {summary.lapsedCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-widest border border-amber-500/30 bg-amber-50/70 text-amber-700">
                {summary.lapsedCount} lapsed
              </span>
            ) : (
              <span className="text-[11px] text-blue-950/50">
                / {summary.totalStudied} studied
              </span>
            )}
          </div>
        </div>

        <div className="bg-white/85 p-4 flex flex-col justify-between gap-1">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            This week
          </span>
          <div className="text-sm font-bold text-blue-950 leading-snug">
            {TOPIC_MAPPING[summary.currentTopic]}
          </div>
        </div>

        <div className="bg-white/85 p-4 flex items-center justify-between gap-2">
          <div className="min-w-0 flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
              Levels
            </span>
            <div className="text-sm font-bold text-blue-950 leading-snug">
              {levelSummary}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="shrink-0 min-h-8 min-w-8 inline-flex items-center justify-center rounded-md border border-blue-950/15 text-blue-950/60 hover:text-blue-950 hover:border-blue-950/40 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
