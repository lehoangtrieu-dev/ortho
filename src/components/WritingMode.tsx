import {
  useState,
  useMemo,
  useRef,
  useEffect,
  type DragEvent,
} from "react";
import {
  PenLine,
  Shuffle,
  ArrowRight,
  Loader2,
  KeyRound,
  X,
  Clock,
  Check,
  Send,
  ImagePlus,
  Maximize2,
  ChevronRight,
} from "lucide-react";
import type {
  WritingTask,
  WritingTask1Prompt,
  WritingTask2Prompt,
} from "../types";
import { getSpeakingSettings } from "../lib/settings";
import { useWritingSession } from "../hooks/useWritingSession";
import { WritingVisual } from "./WritingVisual";
import { WritingReview } from "./WritingReview";

interface Props {
  session: ReturnType<typeof useWritingSession>;
  onOpenSettings: () => void;
}

const TASK1_CATEGORY_ORDER: WritingTask1Prompt["category"][] = [
  "Line Graph",
  "Bar Chart",
  "Table",
  "Pie Chart",
  "Mixed Chart",
  "Map",
  "Process",
];

const TASK2_TYPE_ORDER: WritingTask2Prompt["essayType"][] = [
  "Opinion",
  "Discussion",
  "Advantages & Disadvantages",
  "Problem & Solution",
  "Two-Part",
];

const TASK_INFO: Record<WritingTask, { title: string; subtitle: string }> = {
  1: {
    title: "Task 1",
    subtitle: "Academic · 150+ words · 20 min",
  },
  2: {
    title: "Task 2",
    subtitle: "Essay · 250+ words · 40 min",
  },
};

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export const WritingMode = ({ session, onOpenSettings }: Props) => {
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [spellcheck, setSpellcheck] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageDialogRef = useRef<HTMLDialogElement>(null);

  const {
    database,
    wordsIndex,
    isLoading,
    task,
    phase,
    promptSource,
    setPromptSource,
    selectedTask1Id,
    setSelectedTask1Id,
    selectedTask2Id,
    setSelectedTask2Id,
    customPrompt,
    setCustomPrompt,
    customDataNotes,
    setCustomDataNotes,
    customImage,
    attachCustomImageFile,
    clearCustomImage,
    timerEnabled,
    setTimerEnabled,
    activePrompt,
    essayText,
    setEssayText,
    wordCount,
    paragraphCount,
    minWords,
    evaluation,
    isViewingSavedReview,
    loadingReviewId,
    history,
    error,
    selectTask,
    shuffleSelection,
    startWriting,
    submitEssay,
    retryEvaluation,
    editAndResubmit,
    backToSetup,
    openHistoryEntry,
    removeHistoryEntry,
  } = session;

  useEffect(() => {
    if (phase !== "setup" || promptSource !== "custom" || task !== 1) return;
    const onWindowPaste = (e: globalThis.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            attachCustomImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [phase, promptSource, task, attachCustomImageFile]);

  const handleDropImage = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) attachCustomImageFile(file);
  };

  const hasApiKey = Boolean(getSpeakingSettings().geminiApiKey.trim());

  const groupedTask1 = useMemo(() => {
    const items = database?.task1 ?? [];
    return TASK1_CATEGORY_ORDER.map((category) => ({
      label: category,
      prompts: items.filter((p) => p.category === category),
    })).filter((g) => g.prompts.length > 0);
  }, [database]);

  const groupedTask2 = useMemo(() => {
    const items = database?.task2 ?? [];
    return TASK2_TYPE_ORDER.map((essayType) => ({
      label: essayType,
      prompts: items.filter((p) => p.essayType === essayType),
    })).filter((g) => g.prompts.length > 0);
  }, [database]);

  if (isLoading || !database) {
    return (
      <div className="my-auto flex flex-col items-center gap-4">
        <Loader2 size={48} className="text-blue-950/25 animate-spin" />
        <p className="text-xs uppercase tracking-widest text-blue-950/45">
          Loading...
        </p>
      </div>
    );
  }

  // SETUP LOBBY
  if (phase === "setup") {
    const info = TASK_INFO[task];
    const avgBand =
      history.length > 0
        ? (
            history.reduce((sum, item) => sum + item.overallBand, 0) /
            history.length
          ).toFixed(1)
        : null;
    const visibleHistory = showAllHistory ? history : history.slice(0, 4);

    return (
      <div className="w-full max-w-xl mx-auto text-center space-y-7 py-4">
        <div className="space-y-2">
          <span className="text-[10px] uppercase tracking-widest text-blue-950/45">
            Writing
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-blue-950 tracking-tight">
            {info.title}
          </h1>
          <p className="text-xs sm:text-sm text-blue-950/55">{info.subtitle}</p>
        </div>

        {/* Task 1 / Task 2 Selector */}
        <div
          role="group"
          aria-label="Choose writing task"
          className="inline-flex rounded-md border border-blue-950/15 bg-blue-950/3 p-1 gap-1"
        >
          {([1, 2] as WritingTask[]).map((t) => {
            const active = task === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => selectTask(t)}
                className={`px-4 py-2 rounded-sm text-xs uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 ${
                  active
                    ? "bg-blue-950 text-white font-bold"
                    : "text-blue-950/60 hover:text-blue-950"
                }`}
              >
                Task {t}
              </button>
            );
          })}
        </div>

        {/* Prompt Source + Picker */}
        <div className="w-full max-w-md mx-auto text-left space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-widest text-blue-950/50">
              Prompt
            </span>
            <div
              role="group"
              aria-label="Prompt source"
              className="inline-flex rounded border border-blue-950/15 bg-blue-950/3 p-0.5 text-[10px] uppercase tracking-widest"
            >
              {(["bank", "custom"] as const).map((src) => {
                const active = promptSource === src;
                return (
                  <button
                    key={src}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPromptSource(src)}
                    className={`px-2.5 py-0.5 rounded-xs transition-colors cursor-pointer ${
                      active
                        ? "bg-blue-950 text-white font-bold"
                        : "text-blue-950/55 hover:text-blue-950"
                    }`}
                  >
                    {src === "bank" ? "Bank" : "Custom"}
                  </button>
                );
              })}
            </div>
          </div>

          {promptSource === "bank" ? (
            <div className="flex items-center gap-2">
              {task === 1 ? (
                <select
                  aria-label="Choose Task 1 prompt"
                  value={selectedTask1Id}
                  onChange={(e) => setSelectedTask1Id(e.target.value)}
                  className="w-full flex-1 min-w-0 truncate px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-xs sm:text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer"
                >
                  <option value="random">Random</option>
                  {groupedTask1.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.prompts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Choose Task 2 prompt"
                  value={selectedTask2Id}
                  onChange={(e) => setSelectedTask2Id(e.target.value)}
                  className="w-full flex-1 min-w-0 truncate px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-xs sm:text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer"
                >
                  <option value="random">Random</option>
                  {groupedTask2.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.prompts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={shuffleSelection}
                aria-label="Random prompt"
                title="Random prompt"
                className="p-2.5 rounded-md border border-blue-950/20 text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              >
                <Shuffle size={16} />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={
                  task === 1
                    ? "Paste your IELTS Task 1 question..."
                    : "Paste your IELTS Task 2 essay prompt..."
                }
                aria-label="Custom writing prompt"
                className="writing-prompt-input p-3 rounded-md border border-blue-950/20 bg-white text-xs sm:text-sm text-blue-950 placeholder:text-blue-950/35 focus:border-blue-950/50 focus:outline-none leading-relaxed"
              />
              {task === 1 && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) attachCustomImageFile(file);
                      e.target.value = "";
                    }}
                  />

                  {customImage ? (
                    <div className="p-2.5 rounded-md border border-blue-950/20 bg-white flex items-center gap-3">
                      <img
                        src={customImage.dataUrl}
                        alt="Attached chart preview"
                        className="h-14 w-20 object-contain rounded-xs border border-blue-950/10 bg-slate-50 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-blue-950 truncate">
                          {customImage.name}
                        </p>
                        <p className="text-[10px] text-blue-950/45">
                          Chart attached for AI grading
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={clearCustomImage}
                        aria-label="Remove attached image"
                        className="p-1.5 rounded text-blue-950/40 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={handleDropImage}
                        className={`w-full px-3.5 py-2.5 rounded-md border border-dashed text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                          isDragOver
                            ? "border-blue-950 bg-blue-950/5 text-blue-950"
                            : "border-blue-950/25 bg-blue-950/2 text-blue-950/60 hover:border-blue-950/50 hover:text-blue-950"
                        }`}
                      >
                        <ImagePlus size={14} aria-hidden="true" />
                        <span>Paste (Ctrl+V) or upload chart image</span>
                      </button>

                      <textarea
                        value={customDataNotes}
                        onChange={(e) => setCustomDataNotes(e.target.value)}
                        placeholder="Or paste key chart numbers / notes (optional)..."
                        aria-label="Optional chart or table data"
                        rows={2}
                        className="w-full p-2.5 rounded-md border border-dashed border-blue-950/20 bg-blue-950/2 text-xs text-blue-950 placeholder:text-blue-950/35 focus:border-blue-950/45 focus:outline-none leading-relaxed"
                      />
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Optional Timer Toggle */}
          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-blue-950/50">
              <Clock size={12} aria-hidden="true" />
              <span>Timer ({task === 1 ? "20 min" : "40 min"})</span>
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={timerEnabled}
              onClick={() => setTimerEnabled((v) => !v)}
              className={`px-2.5 py-1 rounded border text-[10px] uppercase tracking-widest transition-colors cursor-pointer ${
                timerEnabled
                  ? "border-blue-950/25 bg-blue-950 text-white font-bold"
                  : "border-blue-950/15 bg-white text-blue-950/55 hover:text-blue-950"
              }`}
            >
              {timerEnabled ? "On" : "Untimed"}
            </button>
          </div>
        </div>

        {/* Missing Gemini API Key Banner */}
        {!hasApiKey && (
          <div className="w-full max-w-md mx-auto px-4 py-3 rounded-md border border-amber-500/35 bg-amber-50/60 text-left flex items-center justify-between gap-3">
            <p className="text-xs text-amber-900 flex items-center gap-2">
              <KeyRound size={14} className="shrink-0" />
              <span>Gemini API key not set</span>
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-md border border-amber-600/40 bg-white text-amber-900 text-[10px] uppercase tracking-widest font-bold hover:bg-amber-100/50 transition-colors cursor-pointer shrink-0"
            >
              Settings
            </button>
          </div>
        )}

        {/* Validation / general error */}
        {error && (
          <p className="w-full max-w-md mx-auto text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-4 py-2.5">
            {error}
          </p>
        )}

        {/* Start Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={startWriting}
            className="inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-md bg-blue-950 text-white text-xs sm:text-sm uppercase tracking-widest font-bold hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
          >
            <PenLine size={16} />
            <span>Start</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Recent Band History */}
        {history.length > 0 && (
          <div className="w-full max-w-md mx-auto pt-2 text-left space-y-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-blue-950/45">
              <span>Recent</span>
              {avgBand && (
                <span className="tabular-nums">
                  Avg{" "}
                  <strong className="text-blue-950 font-bold">{avgBand}</strong>
                </span>
              )}
            </div>

            <div className="divide-y divide-blue-950/10 border-y border-blue-950/10">
              {visibleHistory.map((item) => {
                const isLoadingItem = loadingReviewId === item.id;
                const clickable = Boolean(item.hasReview);

                return (
                  <div
                    key={item.id}
                    className="group py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    {clickable ? (
                      <button
                        type="button"
                        disabled={Boolean(loadingReviewId)}
                        onClick={() => void openHistoryEntry(item)}
                        className="min-w-0 flex-1 text-left rounded-xs hover:text-blue-950 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-blue-950/50 shrink-0">
                            T{item.task}
                          </span>
                          <span className="text-blue-950/85 group-hover:text-blue-950 truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-blue-950/40 tabular-nums">
                          {formatShortDate(item.date)} · {item.wordCount}w · T{" "}
                          {item.criteria.task.toFixed(1)} · C{" "}
                          {item.criteria.coherence.toFixed(1)} · V{" "}
                          {item.criteria.vocabulary.toFixed(1)} · G{" "}
                          {item.criteria.grammar.toFixed(1)}
                        </span>
                      </button>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-blue-950/50 shrink-0">
                            T{item.task}
                          </span>
                          <span className="text-blue-950/85 truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-blue-950/40 tabular-nums">
                          {formatShortDate(item.date)} · {item.wordCount}w · T{" "}
                          {item.criteria.task.toFixed(1)} · C{" "}
                          {item.criteria.coherence.toFixed(1)} · V{" "}
                          {item.criteria.vocabulary.toFixed(1)} · G{" "}
                          {item.criteria.grammar.toFixed(1)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {clickable ? (
                        <button
                          type="button"
                          disabled={Boolean(loadingReviewId)}
                          onClick={() => void openHistoryEntry(item)}
                          aria-label={`Open review for ${item.title}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-blue-950/15 bg-blue-950/3 hover:border-blue-950/40 text-blue-950 font-bold text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span>{item.overallBand.toFixed(1)}</span>
                          {isLoadingItem ? (
                            <Loader2 size={11} className="animate-spin text-blue-950/50" />
                          ) : (
                            <ChevronRight size={11} className="text-blue-950/40" />
                          )}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-sm border border-blue-950/15 bg-blue-950/3 text-blue-950 font-bold text-xs tabular-nums">
                          {item.overallBand.toFixed(1)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeHistoryEntry(item.id)}
                        aria-label="Remove entry"
                        className="p-1 text-blue-950/25 hover:text-rose-600 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {history.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className="text-[10px] uppercase tracking-widest text-blue-950/45 hover:text-blue-950 transition-colors cursor-pointer"
              >
                {showAllHistory ? "Show less" : `Show all (${history.length})`}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // EVALUATING STAGE
  if (phase === "evaluating") {
    return (
      <div className="my-auto flex flex-col items-center gap-4 py-12">
        <Loader2 size={44} className="text-blue-950/30 animate-spin" />
        <span className="text-xs uppercase tracking-widest text-blue-950/55">
          Reviewing Task {activePrompt?.task ?? task}...
        </span>
      </div>
    );
  }

  // REVIEW STAGE
  if (phase === "review" && activePrompt) {
    return (
      <WritingReview
        activePrompt={activePrompt}
        wordCount={wordCount}
        evaluation={evaluation}
        isSavedReview={isViewingSavedReview}
        wordsIndex={wordsIndex}
        error={error}
        onRetryEvaluation={() => void retryEvaluation()}
        onEditEssay={editAndResubmit}
        onNewPrompt={backToSetup}
        onOpenSettings={onOpenSettings}
      />
    );
  }

  // ACTIVE WRITING WORKSPACE
  if (!activePrompt) return null;

  const reachedGoal = wordCount >= minWords;
  const hasVisual = Boolean(activePrompt.visual || activePrompt.attachedImage);

  return (
    <div
      className={`w-full mx-auto text-left py-2 ${
        hasVisual ? "max-w-7xl" : "max-w-3xl"
      }`}
    >
      <div
        className={
          hasVisual
            ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] gap-6 items-start"
            : "space-y-5"
        }
      >
        {/* Prompt + Optional Task 1 Visual or Uploaded Image */}
        <div
          className={`space-y-4 ${
            hasVisual ? "lg:sticky lg:top-2" : ""
          }`}
        >
          <div className="p-4 sm:p-5 rounded-md border border-blue-950/15 bg-blue-950/2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-widest font-bold text-blue-950/50">
                Task {activePrompt.task} · {activePrompt.badge}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-blue-950/40">
                Min {minWords} words
              </span>
            </div>

            <p className="text-xs sm:text-sm text-blue-950/90 leading-relaxed font-medium">
              {activePrompt.prompt}
            </p>
          </div>

          {activePrompt.visual && (
            <WritingVisual visual={activePrompt.visual} />
          )}

          {!activePrompt.visual && activePrompt.attachedImage && (
            <>
              <figure className="p-4 rounded-md border border-blue-950/15 bg-blue-950/[0.015] space-y-3">
                <figcaption className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-blue-950 truncate">
                    Reference Chart
                  </span>
                  <button
                    type="button"
                    onClick={() => imageDialogRef.current?.showModal()}
                    aria-label="Expand reference chart"
                    title="Expand"
                    className="p-1.5 rounded-md border border-blue-950/15 bg-white text-blue-950/55 hover:text-blue-950 hover:border-blue-950/40 transition-colors cursor-pointer shrink-0"
                  >
                    <Maximize2 size={13} />
                  </button>
                </figcaption>
                <img
                  src={activePrompt.attachedImage.dataUrl}
                  alt="Uploaded IELTS Task 1 chart"
                  className="w-full h-auto max-h-[55vh] object-contain rounded-xs border border-blue-950/10 bg-white"
                />
              </figure>

              <dialog
                ref={imageDialogRef}
                onClick={(e) => {
                  if (e.target === imageDialogRef.current) {
                    imageDialogRef.current.close();
                  }
                }}
                className="m-auto w-[min(60rem,calc(100vw-2rem))] max-h-[90dvh] rounded-md border border-blue-950/20 bg-white p-5 sm:p-6 shadow-2xl backdrop:bg-blue-950/35 backdrop:backdrop-blur-[2px] overflow-y-auto"
              >
                <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-blue-950/10">
                  <span className="text-sm font-bold text-blue-950 truncate">
                    {activePrompt.attachedImage.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => imageDialogRef.current?.close()}
                    aria-label="Close expanded chart"
                    className="p-1.5 rounded-md border border-blue-950/15 text-blue-950/60 hover:text-blue-950 hover:bg-blue-950/5 transition-colors cursor-pointer shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>
                <img
                  src={activePrompt.attachedImage.dataUrl}
                  alt="Expanded IELTS Task 1 chart"
                  className="w-full h-auto object-contain rounded-xs"
                />
              </dialog>
            </>
          )}
        </div>

        {/* Distraction-Free Essay Editor */}
        <div className="flex flex-col space-y-3">
          <textarea
            value={essayText}
            onChange={(e) => setEssayText(e.target.value)}
            spellCheck={spellcheck}
            placeholder={
              activePrompt.task === 1
                ? "Start with a brief paraphrase of the chart, followed by a clear overview of the main trends..."
                : "Write your essay here. Separate paragraphs with a blank line..."
            }
            aria-label={`Task ${activePrompt.task} response`}
            className="writing-textarea p-4 sm:p-5 rounded-md border border-blue-950/20 bg-white text-sm text-blue-950 placeholder:text-blue-950/30 leading-[1.9] focus:border-blue-950/50 focus:outline-none resize-y"
          />

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3.5 py-2">
              {error}
            </p>
          )}

          {/* Editor Footer: Word count, Spellcheck toggle, Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-blue-950/60 tabular-nums">
              <span
                className={`inline-flex items-center gap-1 ${
                  reachedGoal
                    ? "text-emerald-700 font-semibold"
                    : "text-blue-950/70"
                }`}
              >
                {reachedGoal && <Check size={12} aria-hidden="true" />}
                <span>
                  {wordCount} / {minWords} words
                </span>
              </span>

              <span className="text-blue-950/20" aria-hidden="true">
                •
              </span>

              <span>
                {paragraphCount}{" "}
                {paragraphCount === 1 ? "paragraph" : "paragraphs"}
              </span>

              <span className="text-blue-950/20" aria-hidden="true">
                •
              </span>

              <button
                type="button"
                onClick={() => setSpellcheck((s) => !s)}
                className="text-[10px] uppercase tracking-widest text-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer"
              >
                Spellcheck: {spellcheck ? "On" : "Off"}
              </button>
            </div>

            <button
              type="button"
              disabled={wordCount < 20}
              onClick={() => void submitEssay()}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-md text-xs uppercase tracking-widest font-bold transition-all ${
                wordCount >= 20
                  ? "bg-blue-950 text-white hover:bg-blue-900 active:scale-[0.98] cursor-pointer"
                  : "border border-blue-950/15 bg-blue-950/5 text-blue-950/35 cursor-not-allowed"
              }`}
            >
              <Send size={13} />
              <span>Submit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
