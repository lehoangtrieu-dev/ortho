import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { CEFRLevel, SpeakingSettings } from "../types";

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
