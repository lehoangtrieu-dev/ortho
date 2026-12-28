import { useState, useEffect, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  CEFRLevel,
  SavedWritingReview,
  WritingAttachedImage,
  WritingDatabase,
  WritingEvaluation,
  WritingHistoryEntry,
  WritingTask,
  WritingTask1Visual,
} from "../types";
import { evaluateWritingTask } from "../lib/gemini";
import {
  deleteWritingHistoryEntry,
  getLocalWritingHistory,
  getSpeakingSettings,
  loadWritingHistory,
  saveWritingHistoryEntry,
} from "../lib/settings";
import {
  deleteReviewDetail,
  loadReviewDetail,
  saveReviewDetail,
} from "../lib/reviews";
import { useAuth } from "../lib/auth";

export type WritingPhase = "setup" | "writing" | "evaluating" | "review";
export type WritingPromptSource = "bank" | "custom";

export interface ActiveWritingPrompt {
  task: WritingTask;
  promptId?: string;
  title: string;
  badge: string;
  prompt: string;
  visual?: WritingTask1Visual;
  attachedImage?: WritingAttachedImage;
  dataSummary?: string;
}

export const TASK_MIN_WORDS: Record<WritingTask, number> = {
  1: 150,
  2: 250,
};

export const TASK_DURATION_SECONDS: Record<WritingTask, number> = {
  1: 20 * 60,
  2: 40 * 60,
};

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countParagraphs(text: string): number {
  const parts = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length;
}

function createHistoryId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function deriveCustomTitle(prompt: string, task: WritingTask): string {
  const clean = prompt.trim().replace(/\s+/g, " ");
  if (!clean) return `Custom Task ${task}`;
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}...` : clean;
}

export function useWritingSession() {
  const { user } = useAuth();
  const userId = user?.uid;

  const { data: database, isLoading: dbLoading } = useQuery<WritingDatabase>({
    queryKey: ["writing-prompts"],
    queryFn: async () => {
      const res = await fetch(
        `${import.meta.env.BASE_URL}writing/prompts.json`,
      );
      if (!res.ok) throw new Error("Failed to load IELTS Writing prompts.");
      return res.json();
    },
    staleTime: Infinity,
  });

  const { data: wordsIndex } = useQuery<Record<string, CEFRLevel>>({
    queryKey: ["words-index"],
    queryFn: async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}vocab/words.json`);
        return res.ok ? await res.json() : {};
      } catch {
        return {};
      }
    },
    staleTime: Infinity,
  });

  const [task, setTask] = useState<WritingTask>(1);
  const [phase, setPhase] = useState<WritingPhase>("setup");
  const [promptSource, setPromptSource] = useState<WritingPromptSource>("bank");
  const [selectedTask1Id, setSelectedTask1Id] = useState<string | "random">(
    "random",
  );
  const [selectedTask2Id, setSelectedTask2Id] = useState<string | "random">(
    "random",
  );
  const [customPrompt, setCustomPrompt] = useState("");
  const [customDataNotes, setCustomDataNotes] = useState("");
  const [customImage, setCustomImage] = useState<WritingAttachedImage | null>(
    null,
  );
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timerPaused, setTimerPaused] = useState(false);

  const [activePrompt, setActivePrompt] = useState<ActiveWritingPrompt | null>(
    null,
  );
  const [essayText, setEssayText] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(TASK_DURATION_SECONDS[1]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);
  const [isViewingSavedReview, setIsViewingSavedReview] = useState(false);
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [history, setHistory] = useState<WritingHistoryEntry[]>(() =>
    getLocalWritingHistory(),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadWritingHistory(userId).then((items) => {
      if (active) setHistory(items);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (phase !== "writing" || timerPaused) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (timerEnabled) {
        setSecondsLeft((prev) => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, timerPaused, timerEnabled]);

  const wordCount = useMemo(() => countWords(essayText), [essayText]);
  const paragraphCount = useMemo(() => countParagraphs(essayText), [essayText]);

  const selectTask = useCallback((nextTask: WritingTask) => {
    setTask(nextTask);
    setError(null);
    setPhase("setup");
  }, []);

  const shuffleSelection = useCallback(() => {
    if (!database) return;
    if (task === 1 && database.task1.length > 0) {
      const picked =
        database.task1[Math.floor(Math.random() * database.task1.length)];
      setSelectedTask1Id(picked.id);
    } else if (task === 2 && database.task2.length > 0) {
      const picked =
        database.task2[Math.floor(Math.random() * database.task2.length)];
      setSelectedTask2Id(picked.id);
    }
  }, [database, task]);

  const attachCustomImageFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please select or paste an image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Image is too large (max 8 MB).");
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = dataUrl.indexOf(",");
      if (!dataUrl || commaIdx < 0) {
        setError("Could not read image file.");
        return;
      }
      setCustomImage({
        dataUrl,
        base64: dataUrl.slice(commaIdx + 1),
        mimeType: file.type || "image/png",
        name: file.name || "pasted-chart.png",
      });
    };
    reader.onerror = () => {
      setError("Could not read image file.");
    };
    reader.readAsDataURL(file);
  }, []);

  const clearCustomImage = useCallback(() => {
    setCustomImage(null);
  }, []);

  const startWriting = useCallback(() => {
    setError(null);

    if (promptSource === "custom") {
      const trimmedPrompt = customPrompt.trim();
      if (!trimmedPrompt) {
        setError("Paste or type a prompt first.");
        return;
      }
      setActivePrompt({
        task,
        title: deriveCustomTitle(trimmedPrompt, task),
        badge: "Custom",
        prompt: trimmedPrompt,
        attachedImage: task === 1 && customImage ? customImage : undefined,
        dataSummary:
          task === 1 && !customImage && customDataNotes.trim()
            ? customDataNotes.trim()
            : undefined,
      });
    } else {
      if (!database) return;
      if (task === 1) {
        const chosen =
          selectedTask1Id !== "random"
            ? database.task1.find((p) => p.id === selectedTask1Id)
            : database.task1[Math.floor(Math.random() * database.task1.length)];
        if (!chosen) return;
        setActivePrompt({
          task: 1,
          promptId: chosen.id,
          title: chosen.title,
          badge: chosen.category,
          prompt: chosen.prompt,
          visual: chosen.visual,
          dataSummary: chosen.dataSummary,
        });
      } else {
        const chosen =
          selectedTask2Id !== "random"
            ? database.task2.find((p) => p.id === selectedTask2Id)
            : database.task2[Math.floor(Math.random() * database.task2.length)];
        if (!chosen) return;
        setActivePrompt({
          task: 2,
          promptId: chosen.id,
          title: chosen.title,
          badge: chosen.essayType,
          prompt: chosen.prompt,
        });
      }
    }

    setEssayText("");
    setEvaluation(null);
    setIsViewingSavedReview(false);
    setSecondsLeft(TASK_DURATION_SECONDS[task]);
    setElapsedSeconds(0);
    setTimerPaused(false);
    setPhase("writing");
  }, [
    promptSource,
    customPrompt,
    customDataNotes,
    customImage,
    task,
    database,
    selectedTask1Id,
    selectedTask2Id,
  ]);

  const runEvaluation = useCallback(async () => {
    if (!activePrompt) return;
    const words = countWords(essayText);
    if (words < 20) {
      setError("Write at least 20 words before submitting for review.");
      return;
    }

    setError(null);
    setPhase("evaluating");

    const settings = getSpeakingSettings();
    try {
      const result = await evaluateWritingTask({
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
        task: activePrompt.task,
        promptText: activePrompt.prompt,
        dataSummary: activePrompt.dataSummary,
        attachedImage: activePrompt.attachedImage
          ? {
              base64: activePrompt.attachedImage.base64,
              mimeType: activePrompt.attachedImage.mimeType,
            }
          : undefined,
        essayText,
        wordCount: words,
      });
      setEvaluation(result);
      setIsViewingSavedReview(false);
      setPhase("review");

      const id = createHistoryId();
      const date = new Date().toISOString();

      const entry: WritingHistoryEntry = {
        id,
        date,
        task: activePrompt.task,
        title: activePrompt.title,
        wordCount: words,
        overallBand: result.overallBand,
        criteria: {
          task: result.criteria.taskAchievement.band,
          coherence: result.criteria.coherenceAndCohesion.band,
          vocabulary: result.criteria.lexicalResource.band,
          grammar: result.criteria.grammaticalRangeAndAccuracy.band,
        },
        hasReview: true,
      };
      const savedReview: SavedWritingReview = {
        id,
        kind: "writing",
        date,
        task: activePrompt.task,
        promptId: activePrompt.promptId,
        title: activePrompt.title,
        badge: activePrompt.badge,
        prompt: activePrompt.prompt,
        dataSummary: activePrompt.dataSummary,
        essayText,
        wordCount: words,
        evaluation: result,
      };

      const [updated] = await Promise.all([
        saveWritingHistoryEntry(entry, userId),
        saveReviewDetail(savedReview, userId),
      ]);
      setHistory(updated);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to evaluate your writing response.";
      setError(msg);
      setPhase("review");
    }
  }, [activePrompt, essayText, userId]);

  const editAndResubmit = useCallback(() => {
    setError(null);
    setIsViewingSavedReview(false);
    setTimerPaused(false);
    setPhase("writing");
  }, []);

  const backToSetup = useCallback(() => {
    setError(null);
    setEvaluation(null);
    setIsViewingSavedReview(false);
    setTimerPaused(false);
    setPhase("setup");
  }, []);

  const openHistoryEntry = useCallback(
    async (entry: WritingHistoryEntry) => {
      setError(null);
      setLoadingReviewId(entry.id);
      try {
        const saved = await loadReviewDetail<SavedWritingReview>(
          entry.id,
          userId,
        );
        if (!saved) {
          setError("No saved essay for this older session.");
          return;
        }
        const matchedTask1 =
          saved.task === 1 && saved.promptId
            ? database?.task1.find((p) => p.id === saved.promptId)
            : undefined;

        setTask(saved.task);
        setActivePrompt({
          task: saved.task,
          promptId: saved.promptId,
          title: saved.title,
          badge: saved.badge,
          prompt: saved.prompt,
          visual: matchedTask1?.visual,
          dataSummary: saved.dataSummary ?? matchedTask1?.dataSummary,
        });
        setEssayText(saved.essayText);
        setEvaluation(saved.evaluation);
        setSecondsLeft(TASK_DURATION_SECONDS[saved.task]);
        setElapsedSeconds(0);
        setTimerPaused(false);
        setIsViewingSavedReview(true);
        setPhase("review");
      } finally {
        setLoadingReviewId((prev) => (prev === entry.id ? null : prev));
      }
    },
    [userId, database],
  );

  const removeHistoryEntry = useCallback(
    async (id: string) => {
      const [updated] = await Promise.all([
        deleteWritingHistoryEntry(id, userId),
        deleteReviewDetail(id, userId),
      ]);
      setHistory(updated);
    },
    [userId],
  );

  return {
    database,
    wordsIndex: wordsIndex ?? {},
    isLoading: dbLoading,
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
    timerPaused,
    toggleTimerPaused: () => setTimerPaused((p) => !p),
    activePrompt,
    essayText,
    setEssayText,
    wordCount,
    paragraphCount,
    minWords: TASK_MIN_WORDS[activePrompt?.task ?? task],
    secondsLeft,
    elapsedSeconds,
    evaluation,
    isViewingSavedReview,
    loadingReviewId,
    history,
    error,
    selectTask,
    shuffleSelection,
    startWriting,
    submitEssay: runEvaluation,
    retryEvaluation: runEvaluation,
    editAndResubmit,
    backToSetup,
    openHistoryEntry,
    removeHistoryEntry,
  };
}
