import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import type {
  CEFRLevel,
  SpeakingHistoryEntry,
  SpeakingSettings,
  WritingHistoryEntry,
} from "../types";

export interface UserSettings {
  newWordsPerDay: number;
  selectedLevels: Record<CEFRLevel, boolean>;
  customWords: string[];
}

export const DEFAULT_SETTINGS: UserSettings = {
  newWordsPerDay: 10,
  selectedLevels: {
    A1: true,
    A2: true,
    B1: true,
    B2: true,
    C1: true,
  },
  customWords: [],
};

export const DEFAULT_SPEAKING_SETTINGS: SpeakingSettings = {
  geminiApiKey: "",
  geminiModel: "gemini-flash-lite-latest",
  speechRate: 0.95,
  voiceURI: "",
};

const DEPRECATED_MODEL_MAP: Record<string, string> = {
  "gemini-2.5-flash-lite": "gemini-flash-lite-latest",
  "gemini-2.5-flash": "gemini-flash-latest",
  "gemini-2.5-pro": "gemini-pro-latest",
};

const SETTINGS_KEY = "settings";
const SPEAKING_SETTINGS_KEY = "ortho_speaking_settings";
const GEMINI_KEY_STORAGE = "ortho_gemini_api_key";
const SPELL_BEST_KEY = "ortho_spell_best";
const SPEAKING_HISTORY_KEY = "ortho_speaking_history";
const MAX_SPEAKING_HISTORY = 50;
const WRITING_HISTORY_KEY = "ortho_writing_history";
const MAX_WRITING_HISTORY = 50;

export const loadSettings = async (userId?: string): Promise<UserSettings> => {
  if (userId) {
    try {
      const saveFileRef = doc(db, "users", userId);
      const snapshot = await getDoc(saveFileRef);

      if (snapshot.exists() && snapshot.data().settings) {
        const cloudSettings = {
          ...DEFAULT_SETTINGS,
          ...snapshot.data().settings,
        };
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(cloudSettings));
        return cloudSettings;
      }
    } catch (error) {
      console.error("Error loading cloud settings:", error);
    }
  }

  return getLocalSettings();
};

export function getLocalSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const saveSettings = async (settings: UserSettings, userId?: string) => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

  if (userId) {
    try {
      const saveFileRef = doc(db, "users", userId);
      await setDoc(saveFileRef, { settings }, { merge: true });
    } catch (error) {
      console.error("Error saving cloud settings:", error);
    }
  }
};

export const addCustomWordToSettings = async (
  word: string,
  userId?: string,
): Promise<boolean> => {
  const normalized = word.trim().toLowerCase();
  if (!normalized) return false;

  const current = getLocalSettings();
  if (current.customWords.includes(normalized)) return false;

  const updated: UserSettings = {
    ...current,
    customWords: [normalized, ...current.customWords],
  };
  await saveSettings(updated, userId);
  return true;
};

export const removeCustomWordFromSettings = async (
  word: string,
  userId?: string,
): Promise<boolean> => {
  const normalized = word.trim().toLowerCase();
  if (!normalized) return false;

  const current = getLocalSettings();
  const nextCustomWords = current.customWords.filter(
    (w) => w.trim().toLowerCase() !== normalized,
  );
  if (nextCustomWords.length === current.customWords.length) return false;

  const updated: UserSettings = {
    ...current,
    customWords: nextCustomWords,
  };
  await saveSettings(updated, userId);
  return true;
};

/**
 * Speaking settings are stored locally so your personal Gemini API key
 * never leaves your browser or gets written to Firestore.
 */
export function getSpeakingSettings(): SpeakingSettings {
  try {
    const rawPrefs = localStorage.getItem(SPEAKING_SETTINGS_KEY);
    const prefs = rawPrefs ? JSON.parse(rawPrefs) : {};
    const geminiApiKey = localStorage.getItem(GEMINI_KEY_STORAGE) ?? "";
    const merged: SpeakingSettings = {
      ...DEFAULT_SPEAKING_SETTINGS,
      ...prefs,
      geminiApiKey,
    };
    if (DEPRECATED_MODEL_MAP[merged.geminiModel]) {
      merged.geminiModel = DEPRECATED_MODEL_MAP[merged.geminiModel];
    }
    if (merged.voiceURI.startsWith("kittentts:")) {
      merged.voiceURI = "";
    }
    return merged;
  } catch {
    return DEFAULT_SPEAKING_SETTINGS;
  }
}

export function saveSpeakingSettings(settings: SpeakingSettings) {
  const { geminiApiKey, ...prefs } = settings;
  localStorage.setItem(SPEAKING_SETTINGS_KEY, JSON.stringify(prefs));
  const trimmedKey = geminiApiKey.trim();
  if (trimmedKey) {
    localStorage.setItem(GEMINI_KEY_STORAGE, trimmedKey);
  } else {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
  }
}

export function getLocalSpellBest(): number {
  try {
    const raw =
      localStorage.getItem(SPELL_BEST_KEY) ??
      localStorage.getItem("ortho_spell_best_3");
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function loadSpellBest(userId?: string): Promise<number> {
  const localBest = getLocalSpellBest();
  if (!userId) return localBest;

  try {
    const userRef = doc(db, "users", userId);
    const snapshot = await getDoc(userRef);
    const rawCloud = snapshot.exists() ? Number(snapshot.data().spellBest) : 0;
    const cloudBest =
      Number.isFinite(rawCloud) && rawCloud >= 0 ? rawCloud : 0;
    const merged = Math.max(localBest, cloudBest);

    try {
      localStorage.setItem(SPELL_BEST_KEY, String(merged));
    } catch {
      // ignore storage failure
    }

    if (localBest > cloudBest) {
      await setDoc(userRef, { spellBest: merged }, { merge: true });
    }

    return merged;
  } catch (error) {
    console.error("Error loading cloud spelling best:", error);
    return localBest;
  }
}

export async function saveSpellBest(
  score: number,
  userId?: string,
): Promise<number> {
  const nextBest = Math.max(getLocalSpellBest(), score);

  try {
    localStorage.setItem(SPELL_BEST_KEY, String(nextBest));
  } catch {
    // ignore storage failure
  }

  if (userId) {
    try {
      const userRef = doc(db, "users", userId);
      await setDoc(userRef, { spellBest: nextBest }, { merge: true });
    } catch (error) {
      console.error("Error saving cloud spelling best:", error);
    }
  }

  return nextBest;
}

function normalizeHistoryList(items: unknown): SpeakingHistoryEntry[] {
  if (!Array.isArray(items)) return [];
  const byId = new Map<string, SpeakingHistoryEntry>();
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<SpeakingHistoryEntry>;
    if (
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      typeof item.overallBand !== "number" ||
      !Number.isFinite(item.overallBand)
    ) {
      continue;
    }
    byId.set(item.id, {
      id: item.id,
      date: item.date,
      part: item.part === "full" || item.part === 1 || item.part === 2 || item.part === 3 ? item.part : 1,
      topic: typeof item.topic === "string" ? item.topic : "",
      overallBand: item.overallBand,
      criteria: {
        fluency: Number(item.criteria?.fluency) || item.overallBand,
        vocabulary: Number(item.criteria?.vocabulary) || item.overallBand,
        grammar: Number(item.criteria?.grammar) || item.overallBand,
        pronunciation: Number(item.criteria?.pronunciation) || item.overallBand,
      },
      ...(item.hasReview ? { hasReview: true } : {}),
    });
  }
  return Array.from(byId.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_SPEAKING_HISTORY);
}

export function getLocalSpeakingHistory(): SpeakingHistoryEntry[] {
  try {
    const raw = localStorage.getItem(SPEAKING_HISTORY_KEY);
    return raw ? normalizeHistoryList(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export async function loadSpeakingHistory(
  userId?: string,
): Promise<SpeakingHistoryEntry[]> {
  const local = getLocalSpeakingHistory();
  if (!userId) return local;

  try {
    const userRef = doc(db, "users", userId);
    const snapshot = await getDoc(userRef);
    const cloud = snapshot.exists()
      ? normalizeHistoryList(snapshot.data().speakingHistory)
      : [];

    const merged = normalizeHistoryList([...local, ...cloud]);

    try {
      localStorage.setItem(SPEAKING_HISTORY_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage failure
    }

    if (merged.length !== cloud.length) {
      await setDoc(userRef, { speakingHistory: merged }, { merge: true });
    }

    return merged;
  } catch (error) {
    console.error("Error loading speaking history:", error);
    return local;
  }
}

export async function saveSpeakingHistoryEntry(
  entry: SpeakingHistoryEntry,
  userId?: string,
): Promise<SpeakingHistoryEntry[]> {
  const next = normalizeHistoryList([entry, ...getLocalSpeakingHistory()]);

  try {
    localStorage.setItem(SPEAKING_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }

  if (userId) {
    try {
      const userRef = doc(db, "users", userId);
      await setDoc(userRef, { speakingHistory: next }, { merge: true });
    } catch (error) {
      console.error("Error saving speaking history:", error);
    }
  }

  return next;
}

export async function deleteSpeakingHistoryEntry(
  id: string,
  userId?: string,
): Promise<SpeakingHistoryEntry[]> {
  const next = getLocalSpeakingHistory().filter((item) => item.id !== id);

  try {
    localStorage.setItem(SPEAKING_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }

  if (userId) {
    try {
      const userRef = doc(db, "users", userId);
      await setDoc(userRef, { speakingHistory: next }, { merge: true });
    } catch (error) {
      console.error("Error deleting speaking history entry:", error);
    }
  }

  return next;
}

function normalizeWritingHistoryList(items: unknown): WritingHistoryEntry[] {
  if (!Array.isArray(items)) return [];
  const byId = new Map<string, WritingHistoryEntry>();
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<WritingHistoryEntry>;
    if (
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      typeof item.overallBand !== "number" ||
      !Number.isFinite(item.overallBand)
    ) {
      continue;
    }
    byId.set(item.id, {
      id: item.id,
      date: item.date,
      task: item.task === 1 ? 1 : 2,
      title: typeof item.title === "string" ? item.title : "",
      wordCount:
        typeof item.wordCount === "number" && Number.isFinite(item.wordCount)
          ? item.wordCount
          : 0,
      overallBand: item.overallBand,
      criteria: {
        task: Number(item.criteria?.task) || item.overallBand,
        coherence: Number(item.criteria?.coherence) || item.overallBand,
        vocabulary: Number(item.criteria?.vocabulary) || item.overallBand,
        grammar: Number(item.criteria?.grammar) || item.overallBand,
      },
      ...(item.hasReview ? { hasReview: true } : {}),
    });
  }
  return Array.from(byId.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_WRITING_HISTORY);
}

export function getLocalWritingHistory(): WritingHistoryEntry[] {
  try {
    const raw = localStorage.getItem(WRITING_HISTORY_KEY);
    return raw ? normalizeWritingHistoryList(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export async function loadWritingHistory(
  userId?: string,
): Promise<WritingHistoryEntry[]> {
  const local = getLocalWritingHistory();
  if (!userId) return local;

  try {
    const userRef = doc(db, "users", userId);
    const snapshot = await getDoc(userRef);
    const cloud = snapshot.exists()
      ? normalizeWritingHistoryList(snapshot.data().writingHistory)
      : [];

    const merged = normalizeWritingHistoryList([...local, ...cloud]);

    try {
      localStorage.setItem(WRITING_HISTORY_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage failure
    }

    if (merged.length !== cloud.length) {
      await setDoc(userRef, { writingHistory: merged }, { merge: true });
    }

    return merged;
  } catch (error) {
    console.error("Error loading writing history:", error);
    return local;
  }
}

export async function saveWritingHistoryEntry(
  entry: WritingHistoryEntry,
  userId?: string,
): Promise<WritingHistoryEntry[]> {
  const next = normalizeWritingHistoryList([entry, ...getLocalWritingHistory()]);

  try {
    localStorage.setItem(WRITING_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }

  if (userId) {
    try {
      const userRef = doc(db, "users", userId);
      await setDoc(userRef, { writingHistory: next }, { merge: true });
    } catch (error) {
      console.error("Error saving writing history:", error);
    }
  }

  return next;
}

export async function deleteWritingHistoryEntry(
  id: string,
  userId?: string,
): Promise<WritingHistoryEntry[]> {
  const next = getLocalWritingHistory().filter((item) => item.id !== id);

  try {
    localStorage.setItem(WRITING_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }

  if (userId) {
    try {
      const userRef = doc(db, "users", userId);
      await setDoc(userRef, { writingHistory: next }, { merge: true });
    } catch (error) {
      console.error("Error deleting writing history entry:", error);
    }
  }

  return next;
}
