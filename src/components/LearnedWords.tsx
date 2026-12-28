import {
  useState,
  useMemo,
  useEffect,
  useRef,
  type KeyboardEvent,
} from "react";
import {
  Search,
  Volume2,
  Trash2,
  X,
  ChevronDown,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { useVocabCorpus } from "../hooks/useVocabCorpus";
import { getLocalSettings, getSpeakingSettings } from "../lib/settings";
import { speakText, stopSpeaking } from "../lib/audio";
import type { CardProgress, CEFRLevel, DictionaryEntry } from "../types";

export type WordMasteryStatus = "struggling" | "learning" | "mastered";
type FilterTab = "all" | WordMasteryStatus | "custom";
type SortOption = "due" | "struggling" | "strongest" | "alpha";

interface LearnedWordRow {
  key: string;
  card: CardProgress;
  entry: DictionaryEntry;
  status: WordMasteryStatus;
  isCustom: boolean;
  dueDiffDays: number;
}

interface Props {
  cardProgress: CardProgress[];
  onRemoveWord: (
    level: CEFRLevel,
    wordId: number,
    wordText: string,
    isCustom: boolean,
  ) => void | Promise<void>;
  onClose: () => void;
  onStartVocab: () => void;
}

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "struggling", label: "Struggling" },
  { id: "learning", label: "Learning" },
  { id: "mastered", label: "Mastered" },
  { id: "custom", label: "Custom" },
];

const SORT_LABELS: Record<SortOption, string> = {
  due: "next review",
  struggling: "struggling first",
  strongest: "strongest first",
  alpha: "A to Z",
};

const STATUS_BADGE_STYLES: Record<WordMasteryStatus, string> = {
  struggling: "border-amber-500/30 bg-amber-50/60 text-amber-700",
  learning: "border-blue-950/15 bg-blue-950/3 text-blue-950/65",
  mastered: "border-emerald-500/30 bg-emerald-50/60 text-emerald-700",
};

const STATUS_LABELS: Record<WordMasteryStatus, string> = {
  struggling: "Struggling",
  learning: "Learning",
  mastered: "Mastered",
};

function getWordStatus(card: CardProgress): WordMasteryStatus {
  if (card.interval > 30) return "mastered";
  if (card.reps === 0 || card.easeFactor < 2.1) return "struggling";
  return "learning";
}

function parseUtcDayMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d);
}

function getTodayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function formatShortDate(isoDate: string, currentYear: number): string {
  const ms = parseUtcDayMs(isoDate);
  if (!Number.isFinite(ms)) return isoDate;
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(year !== currentYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date);
}

function getReviewTiming(dueDiffDays: number): {
  label: string;
  toneClass: string;
} {
  if (dueDiffDays < 0) {
    return {
      label: `Overdue ${Math.abs(dueDiffDays)}d`,
      toneClass: "text-rose-600 font-semibold",
    };
  }
  if (dueDiffDays === 0) {
    return {
      label: "Due today",
      toneClass: "text-blue-950 font-semibold",
    };
  }
  if (dueDiffDays === 1) {
    return {
      label: "Tomorrow",
      toneClass: "text-blue-950/75",
    };
  }
  if (dueDiffDays > 30) {
    return {
      label: `In ${dueDiffDays}d`,
      toneClass: "text-emerald-700/80",
    };
  }
  return {
    label: `In ${dueDiffDays}d`,
    toneClass: "text-blue-950/60",
  };
}

export const LearnedWords = ({
  cardProgress,
  onRemoveWord,
  onClose,
  onStartVocab,
}: Props) => {
  const { entries, isLoading } = useVocabCorpus();
  const [customWords, setCustomWords] = useState<string[]>(
    () => getLocalSettings().customWords,
  );
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [sortBy, setSortBy] = useState<SortOption>("due");
  const [query, setQuery] = useState("");
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const tabRefs = useRef<Record<FilterTab, HTMLButtonElement | null>>({
    all: null,
    struggling: null,
    learning: null,
    mastered: null,
    custom: null,
  });

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const entryMap = useMemo(() => {
    const map = new Map<string, DictionaryEntry>();
    for (const entry of entries) {
      map.set(`${entry.level}-${entry.id}`, entry);
    }
    return map;
  }, [entries]);

  const customSet = useMemo(
    () => new Set(customWords.map((w) => w.trim().toLowerCase())),
    [customWords],
  );

  const [{ todayMs, currentYear }] = useState(() => {
    const ms = parseUtcDayMs(getTodayIso());
    return {
      todayMs: ms,
      currentYear: new Date(ms).getUTCFullYear(),
    };
  });

  const allRows = useMemo<LearnedWordRow[]>(() => {
    const rows: LearnedWordRow[] = [];
    for (const card of cardProgress) {
      const key = `${card.level}-${card.wordId}`;
      const entry = entryMap.get(key);
      if (!entry) continue;
      const dueMs = parseUtcDayMs(card.dueDate);
      const dueDiffDays = Number.isFinite(dueMs)
        ? Math.round((dueMs - todayMs) / 86400000)
        : 0;
      rows.push({
        key,
        card,
        entry,
        status: getWordStatus(card),
        isCustom: customSet.has(entry.w.trim().toLowerCase()),
        dueDiffDays,
      });
    }
    return rows;
  }, [cardProgress, entryMap, customSet, todayMs]);

  const counts = useMemo(() => {
    const next: Record<FilterTab, number> = {
      all: allRows.length,
      struggling: 0,
      learning: 0,
      mastered: 0,
      custom: 0,
    };
    for (const row of allRows) {
      next[row.status] += 1;
      if (row.isCustom) next.custom += 1;
    }
    return next;
  }, [allRows]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = allRows.filter((row) => {
      if (activeFilter === "custom" && !row.isCustom) return false;
      if (
        activeFilter !== "all" &&
        activeFilter !== "custom" &&
        row.status !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.entry.w.toLowerCase().includes(q) ||
        row.entry.defn.toLowerCase().includes(q) ||
        row.entry.level.toLowerCase().includes(q) ||
        row.entry.pos.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "due") {
        if (a.dueDiffDays !== b.dueDiffDays) {
          return a.dueDiffDays - b.dueDiffDays;
        }
        if (a.card.easeFactor !== b.card.easeFactor) {
          return a.card.easeFactor - b.card.easeFactor;
        }
        return a.entry.w.localeCompare(b.entry.w);
      }
      if (sortBy === "struggling") {
        const aLapsed = a.card.reps === 0 ? 0 : 1;
        const bLapsed = b.card.reps === 0 ? 0 : 1;
        if (aLapsed !== bLapsed) return aLapsed - bLapsed;
        if (a.card.easeFactor !== b.card.easeFactor) {
          return a.card.easeFactor - b.card.easeFactor;
        }
        if (a.dueDiffDays !== b.dueDiffDays) {
          return a.dueDiffDays - b.dueDiffDays;
        }
        return a.entry.w.localeCompare(b.entry.w);
      }
      if (sortBy === "strongest") {
        if (a.card.interval !== b.card.interval) {
          return b.card.interval - a.card.interval;
        }
        if (a.card.reps !== b.card.reps) {
          return b.card.reps - a.card.reps;
        }
        return a.entry.w.localeCompare(b.entry.w);
      }
      return a.entry.w.localeCompare(b.entry.w);
    });
  }, [allRows, activeFilter, query, sortBy]);

  const selectFilter = (tab: FilterTab) => {
    setActiveFilter(tab);
    setConfirmKey(null);
    tabRefs.current[tab]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
    setAnnouncement(`Showing ${tab} words, ${counts[tab]} total.`);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const idx = FILTER_TABS.findIndex((t) => t.id === activeFilter);
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % FILTER_TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = FILTER_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextId = FILTER_TABS[nextIdx].id;
      selectFilter(nextId);
      tabRefs.current[nextId]?.focus();
    }
  };

  const handlePlayWord = async (row: LearnedWordRow) => {
    const { speechRate, voiceURI } = getSpeakingSettings();
    setSpeakingKey(row.key);
    try {
      await speakText(row.entry.w, { rate: speechRate, voiceURI });
    } finally {
      setSpeakingKey((prev) => (prev === row.key ? null : prev));
    }
  };

  const handleConfirmDelete = async (row: LearnedWordRow) => {
    setConfirmKey(null);
    if (row.isCustom) {
      const normalized = row.entry.w.trim().toLowerCase();
      setCustomWords((prev) =>
        prev.filter((w) => w.trim().toLowerCase() !== normalized),
      );
    }
    await onRemoveWord(
      row.card.level,
      row.card.wordId,
      row.entry.w,
      row.isCustom,
    );
    setAnnouncement(
      row.isCustom
        ? `Deleted ${row.entry.w} from learned words and custom words.`
        : `Reset progress for ${row.entry.w}.`,
    );
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col pt-4 pb-10 text-base">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="text-2xl font-bold text-blue-950 tracking-tight">
            Words
          </h2>
          {!isLoading && (
            <span className="text-xs text-blue-950/45 tabular-nums">
              {allRows.length} learned
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-md border border-blue-950/15 px-3 py-1.5 text-[10px] uppercase tracking-widest text-blue-950/70 hover:text-blue-950 hover:bg-blue-950/3 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
        >
          <ArrowLeft size={12} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* Single-row scrollable filter tablist */}
      <div
        role="tablist"
        aria-label="Filter learned words"
        className="flex border-b border-blue-950/15 mb-5 gap-5 overflow-x-auto snap-x snap-proximity"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`words-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectFilter(tab.id)}
              onKeyDown={handleTabKeyDown}
              className="settings-tab shrink-0 snap-start pb-2.5 text-[11px] uppercase tracking-widest text-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
            >
              <span>{tab.label}</span>
              <span className="text-[10px] opacity-55 tabular-nums">
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 min-w-0">
          <Search
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-950/35"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search words or definitions..."
            aria-label="Search learned words"
            className="w-full rounded-md border border-blue-950/15 bg-white/70 pl-9 pr-8 py-2 text-xs text-blue-950 placeholder:text-blue-950/35 focus:border-blue-950/40 focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-blue-950/40 hover:text-blue-950 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="relative inline-flex items-center shrink-0">
          <select
            aria-label="Sort words"
            value={sortBy}
            onChange={(e) => {
              const nextSort = e.target.value as SortOption;
              setSortBy(nextSort);
              setAnnouncement(
                `Sorted by ${SORT_LABELS[nextSort]}, ${visibleRows.length} words.`,
              );
            }}
            className="w-full sm:w-auto appearance-none rounded-md border border-blue-950/15 bg-blue-950/3 pl-3 pr-8 py-2 text-[10px] uppercase tracking-widest text-blue-950/80 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
          >
            <option value="due">Next review</option>
            <option value="struggling">Struggling first</option>
            <option value="strongest">Strongest first</option>
            <option value="alpha">A-Z</option>
          </select>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 text-blue-950/50"
          />
        </div>
      </div>

      {/* Screen-reader live status announcement */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {/* Content */}
      <div
        role="tabpanel"
        aria-labelledby={`words-tab-${activeFilter}`}
        className="w-full"
      >
        {isLoading ? (
          <div className="py-16 flex justify-center">
            <Loader2 size={28} className="text-blue-950/25 animate-spin" />
          </div>
        ) : allRows.length === 0 ? (
          <div className="py-14 px-6 text-center border border-dashed border-blue-950/15 rounded-md">
            <p className="text-sm text-blue-950/70 mb-1">
              No learned words yet.
            </p>
            <p className="text-xs text-blue-950/45 mb-5">
              Answer a word in Vocab to start tracking its review schedule here.
            </p>
            <button
              type="button"
              onClick={onStartVocab}
              className="px-4 py-2 rounded-md bg-blue-950 text-white text-[10px] uppercase tracking-widest hover:bg-blue-900 transition-colors cursor-pointer"
            >
              Start Vocab
            </button>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-12 px-6 text-center border border-dashed border-blue-950/15 rounded-md">
            <p className="text-xs text-blue-950/55 mb-3">
              No matching words found.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveFilter("all");
              }}
              className="text-[10px] uppercase tracking-widest text-blue-950 underline underline-offset-4 hover:opacity-75 cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-blue-950/10 border-t border-b border-blue-950/10">
            {visibleRows.map((row, index) => {
              const timing = getReviewTiming(row.dueDiffDays);
              const shortDate = formatShortDate(row.card.dueDate, currentYear);
              const isConfirming = confirmKey === row.key;
              const isSpeaking = speakingKey === row.key;

              return (
                <li
                  key={row.key}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    index >= 12 ? "word-row-deferred" : ""
                  }`}
                >
                  {/* Word + Status + Definition */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm sm:text-base font-bold text-blue-950 wrap-break-word">
                        {row.entry.w}
                      </span>
                      <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
                        {row.entry.level}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] uppercase tracking-widest ${STATUS_BADGE_STYLES[row.status]}`}
                      >
                        {STATUS_LABELS[row.status]}
                      </span>
                      {row.isCustom && (
                        <span className="px-1.5 py-0.5 rounded border border-blue-950/20 bg-white text-[9px] uppercase tracking-widest text-blue-950/60">
                          Custom
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-blue-950/60 leading-relaxed">
                      <span className="italic text-blue-950/40 mr-1.5">
                        {row.entry.pos}
                      </span>
                      {row.entry.defn}
                    </p>
                  </div>

                  {/* Review Date + Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    {isConfirming ? (
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(row)}
                            className="px-2.5 py-1 rounded bg-rose-600 text-white text-[10px] uppercase tracking-widest hover:bg-rose-700 transition-colors cursor-pointer"
                          >
                            {row.isCustom ? "Delete" : "Reset"}
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel"
                            onClick={() => setConfirmKey(null)}
                            className="p-1 rounded border border-blue-950/15 text-blue-950/55 hover:text-blue-950 hover:bg-blue-950/5 transition-colors cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                        {row.isCustom && (
                          <span className="text-[10px] text-rose-600/80">
                            Also removes from Settings
                          </span>
                        )}
                      </div>
                    ) : (
                      <>
                        <div
                          className="text-left sm:text-right tabular-nums"
                          title={`Next review: ${row.card.dueDate} · Streak: ${row.card.reps} · Interval: ${row.card.interval}d`}
                        >
                          <div className={`text-[11px] ${timing.toneClass}`}>
                            {timing.label}
                          </div>
                          <div className="text-[10px] text-blue-950/40">
                            {shortDate}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Listen to ${row.entry.w}`}
                            onClick={() => void handlePlayWord(row)}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              isSpeaking
                                ? "bg-blue-950/10 text-blue-950"
                                : "text-blue-950/45 hover:bg-blue-950/5 hover:text-blue-950"
                            }`}
                          >
                            <Volume2 size={15} />
                          </button>
                          <button
                            type="button"
                            aria-label={
                              row.isCustom
                                ? `Delete ${row.entry.w}`
                                : `Reset progress for ${row.entry.w}`
                            }
                            onClick={() => setConfirmKey(row.key)}
                            className="p-1.5 rounded-md text-blue-950/35 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
