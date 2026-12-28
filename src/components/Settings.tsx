import { useState, useEffect, useRef, type KeyboardEvent } from "react";
import { Button } from "./Button";
import Input from "./Input";
import { useAuth } from "../lib/auth";
import {
  loadSettings,
  saveSettings,
  getLocalSettings,
  getSpeakingSettings,
  saveSpeakingSettings,
} from "../lib/settings";
import { getEnglishVoices, speakText, stopSpeaking } from "../lib/audio";
import { fetchAvailableGeminiModels } from "../lib/gemini";
import {
  SUPERTONIC_VOICES,
  ensureSupertonic,
  getSupertonicStatus,
  getSupertonicVoiceURI,
  isSupertonicVoice,
  parseSupertonicVoiceId,
  subscribeSupertonicStatus,
  type SupertonicStatus,
} from "../lib/supertonic";
import {
  FALLBACK_GEMINI_MODELS,
  type CEFRLevel,
  type GeminiModelOption,
} from "../types";
import {
  Plus,
  Minus,
  Eye,
  EyeOff,
  Volume2,
  ExternalLink,
  RefreshCw,
  Loader2,
} from "lucide-react";

type SettingsTab = "vocab" | "speaking";

const CEFR_LEVELS: CEFRLevel[] = ["A1", "A2", "B1", "B2", "C1"];
const SPEECH_RATES = [0.85, 0.95, 1.0, 1.1];
const TABS: { id: SettingsTab; label: string }[] = [
  { id: "vocab", label: "Vocab" },
  { id: "speaking", label: "AI & Voice" },
];

interface Props {
  initialTab?: SettingsTab;
  onClose: () => void;
}

export const Settings = ({ initialTab = "vocab", onClose }: Props) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [isSubmit, setIsSubmit] = useState(false);

  const tabRefs = useRef<Record<SettingsTab, HTMLButtonElement | null>>({
    vocab: null,
    speaking: null,
  });

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isSubmit) {
        e.preventDefault();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      stopSpeaking();
    };
  }, [isSubmit]);

  // Vocab settings state
  const [newWordsPerDay, setNewWordsPerDay] = useState(
    getLocalSettings().newWordsPerDay,
  );
  const [selectedLevels, setSelectedLevels] = useState(
    getLocalSettings().selectedLevels,
  );
  const [customWords, setCustomWords] = useState<string[]>(
    getLocalSettings().customWords,
  );

  // Speaking settings state (stored locally only)
  const initialSpeaking = getSpeakingSettings();
  const [geminiApiKey, setGeminiApiKey] = useState(
    initialSpeaking.geminiApiKey,
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [geminiModel, setGeminiModel] = useState(initialSpeaking.geminiModel);
  const [availableModels, setAvailableModels] = useState<GeminiModelOption[]>(
    FALLBACK_GEMINI_MODELS,
  );
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [modelsSynced, setModelsSynced] = useState(false);
  const [speechRate, setSpeechRate] = useState(initialSpeaking.speechRate);
  const [voiceURI, setVoiceURI] = useState(initialSpeaking.voiceURI);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getEnglishVoices(),
  );
  const [supertonicStatus, setSupertonicStatus] = useState<SupertonicStatus>(
    () => getSupertonicStatus(),
  );

  useEffect(() => {
    return subscribeSupertonicStatus(setSupertonicStatus);
  }, []);

  const loadModelsFromGoogle = async (keyToUse: string) => {
    const trimmed = keyToUse.trim();
    if (!trimmed) {
      setAvailableModels(FALLBACK_GEMINI_MODELS);
      setModelsError(null);
      setModelsSynced(false);
      return;
    }

    setModelsLoading(true);
    setModelsError(null);
    try {
      const fetched = await fetchAvailableGeminiModels(trimmed);
      if (fetched.length > 0) {
        setAvailableModels(fetched);
        setModelsSynced(true);
        setGeminiModel((current) => {
          if (fetched.some((m) => m.id === current)) return current;
          const preferred =
            fetched.find((m) => m.id === "gemini-flash-lite-latest") ??
            fetched.find((m) => m.id.includes("flash-lite")) ??
            fetched[0];
          return preferred.id;
        });
      } else {
        setAvailableModels(FALLBACK_GEMINI_MODELS);
        setModelsSynced(false);
        setModelsError(
          "No matching gemini-flash / gemini-pro / gemini-flash-lite models returned.",
        );
      }
    } catch (err) {
      setModelsSynced(false);
      setModelsError(
        err instanceof Error ? err.message : "Failed to fetch models.",
      );
    } finally {
      setModelsLoading(false);
    }
  };

  useEffect(() => {
    const trimmed = geminiApiKey.trim();
    if (!trimmed) return;
    const timer = window.setTimeout(() => {
      void loadModelsFromGoogle(trimmed);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [geminiApiKey]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const syncVoices = () => setVoices(getEnglishVoices());
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
    };
  }, []);

  const { user } = useAuth();

  useEffect(() => {
    async function initProgress() {
      const data = await loadSettings(user?.uid);
      setNewWordsPerDay(data.newWordsPerDay);
      setSelectedLevels(data.selectedLevels);
      setCustomWords(data.customWords);
    }
    initProgress();
  }, [user?.uid]);

  const [newWordInput, setNewWordInput] = useState("");
  const [wordIndex, setWordIndex] = useState<Record<string, CEFRLevel> | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);

  const handleLevelToggle = (level: CEFRLevel) => {
    setSelectedLevels((prev) => ({ ...prev, [level]: !prev[level] }));
  };

  const handleInputChange: React.Dispatch<React.SetStateAction<string>> = (
    value,
  ) => {
    setNewWordInput(value);
    if (errorMessage) setErrorMessage(null);
    if (duplicateMessage) setDuplicateMessage(null);
  };

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}vocab/words.json`)
      .then((res) => res.json())
      .then((data: Record<string, CEFRLevel>) => setWordIndex(data))
      .catch(() => setWordIndex({}));
  }, []);

  const handleAddWord = () => {
    if (!wordIndex) return;

    const wordsToAdd = newWordInput
      .split(",")
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);

    if (wordsToAdd.length === 0) return;

    const notFound: string[] = [];
    const duplicates: string[] = [];
    const validToAdd: string[] = [];
    const existing = new Set(customWords);

    wordsToAdd.forEach((word) => {
      if (!wordIndex[word]) {
        notFound.push(word);
      } else if (existing.has(word)) {
        duplicates.push(word);
      } else {
        existing.add(word);
        validToAdd.push(word);
      }
    });

    if (notFound.length > 0) {
      setErrorMessage(`Not found in dictionary: ${notFound.join(", ")}`);
    } else {
      setErrorMessage(null);
    }

    if (duplicates.length > 0) {
      setDuplicateMessage(`Already in list: ${duplicates.join(", ")}`);
    } else {
      setDuplicateMessage(null);
    }

    if (validToAdd.length > 0) {
      setCustomWords((prev) => [...validToAdd, ...prev]);
    }

    setNewWordInput("");
  };

  const handleRemoveWord = (wordToRemove: string) => {
    setCustomWords(customWords.filter((word) => word !== wordToRemove));
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextId = TABS[nextIdx].id;
      setActiveTab(nextId);
      tabRefs.current[nextId]?.focus();
    }
  };

  const handleSave = async () => {
    await saveSettings(
      {
        newWordsPerDay,
        selectedLevels,
        customWords,
      },
      user?.uid,
    );
    saveSpeakingSettings({
      geminiApiKey,
      geminiModel,
      speechRate,
      voiceURI,
    });
    setIsSubmit(true);
    onClose();
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col pt-8 pb-8">
      {/* Header */}
      <h2 className="text-2xl font-bold text-blue-950 mb-6 tracking-tight">
        Configuration
      </h2>

      {/* Accessible Tablist (Vocab | Speaking) */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex border-b border-blue-950/15 mb-8 gap-6"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`settings-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={handleTabKeyDown}
              className="settings-tab pb-3 text-xs uppercase tracking-widest text-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-950"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Vocab Tab Panel */}
      <div
        role="tabpanel"
        aria-labelledby="settings-tab-vocab"
        hidden={activeTab !== "vocab"}
      >
        <div className="space-y-12">
          {/* Number Selector */}
          <div className="flex flex-col space-y-4">
            <label className="text-[10px] uppercase tracking-widest text-blue-950/60">
              New Words Per Day
            </label>

            <div className="flex items-center space-x-6">
              <button
                onClick={() =>
                  setNewWordsPerDay(Math.max(5, newWordsPerDay - 5))
                }
                aria-label="Decrease new words per day"
                className="w-10 h-10 flex items-center justify-center rounded-md border border-blue-950/20 text-blue-950 hover:bg-blue-950/3 transition-colors cursor-pointer"
                type="button"
              >
                <Minus size={16} />
              </button>

              <div className="text-3xl text-blue-950 font-bold w-16 text-center">
                {newWordsPerDay}
              </div>

              <button
                onClick={() =>
                  setNewWordsPerDay(Math.min(50, newWordsPerDay + 5))
                }
                aria-label="Increase new words per day"
                className="w-10 h-10 flex items-center justify-center rounded-md border border-blue-950/20 text-blue-950 hover:bg-blue-950/3 transition-colors cursor-pointer"
                type="button"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* Custom Checkboxes */}
          <div className="flex flex-col space-y-4">
            <label className="text-[10px] uppercase tracking-widest text-blue-950/60">
              Target Difficulty
            </label>

            <div className="flex flex-wrap gap-6">
              {CEFR_LEVELS.map((level) => {
                const isChecked = selectedLevels[level];
                return (
                  <label
                    key={level}
                    className="flex items-center space-x-3 cursor-pointer group w-fit"
                    onClick={(e) => {
                      e.preventDefault();
                      handleLevelToggle(level);
                    }}
                  >
                    <div
                      className={`
                        flex items-center justify-center w-5 h-5 rounded-sm border transition-colors duration-200
                        ${isChecked ? "border-blue-950" : "border-blue-950/30 group-hover:border-blue-950/60"}
                      `}
                    >
                      <div
                        className={`
                          w-2.5 h-2.5 rounded-xs bg-blue-950 transition-opacity duration-200
                          ${isChecked ? "opacity-100" : "opacity-0"}
                        `}
                      />
                    </div>

                    <span
                      className={`text-sm transition-colors duration-200 ${isChecked ? "text-blue-950 font-bold" : "text-blue-950/60"}`}
                    >
                      {level}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Custom Vocabulary Management */}
          <div className="flex flex-col space-y-4">
            <label className="text-[10px] uppercase tracking-widest text-blue-950/60">
              Manage Target Words
            </label>

            <div className="flex justify-between items-center space-x-3 w-full">
              <div className="text-xl text-blue-950 border-b-2 border-blue-950/30 focus-within:border-blue-950 overflow-hidden">
                <Input
                  placeholder="apple, ball, cat..."
                  status="unanswered"
                  input={newWordInput}
                  setInput={handleInputChange}
                  onSubmit={handleAddWord}
                />
              </div>
              <Button status="unanswered" onClick={handleAddWord}></Button>
            </div>

            {errorMessage && (
              <p className="text-rose-600 text-xs">{errorMessage}</p>
            )}
            {duplicateMessage && (
              <p className="text-amber-600 text-xs">{duplicateMessage}</p>
            )}

            <div className="flex flex-wrap gap-2 pt-2 max-h-40 overflow-y-auto">
              {customWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => handleRemoveWord(word)}
                  className="px-3 py-1.5 rounded-md border border-blue-950/15 bg-blue-950/2 text-sm text-blue-950 transition-colors focus:outline-none hover:bg-rose-100 hover:border-rose-200 hover:text-rose-700 hover:line-through cursor-pointer"
                >
                  <span>{word}</span>
                  {wordIndex?.[word] && (
                    <span className="ml-1.5 text-[10px] font-semibold text-blue-950/40 uppercase">
                      {wordIndex[word]}
                    </span>
                  )}
                </button>
              ))}

              {customWords.length === 0 && (
                <span className="text-xs text-blue-950/40 italic">
                  No words added yet.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Speaking Tab Panel */}
      <div
        role="tabpanel"
        aria-labelledby="settings-tab-speaking"
        hidden={activeTab !== "speaking"}
      >
        <div className="space-y-9">
          {/* BYOK Gemini API Key */}
          <div className="flex flex-col space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key"
                className="text-[10px] uppercase tracking-widest text-blue-950/60"
              >
                Gemini API Key
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-blue-950/55 hover:text-blue-950 underline underline-offset-2"
              >
                <span>Get key</span>
                <ExternalLink size={10} />
              </a>
            </div>

            <div className="relative flex items-center">
              <input
                id="gemini-api-key"
                type={showApiKey ? "text" : "password"}
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
                className="w-full pr-10 px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-sm text-blue-950 placeholder:text-blue-950/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
              />
              <button
                type="button"
                aria-label={showApiKey ? "Hide API key" : "Show API key"}
                onClick={() => setShowApiKey((prev) => !prev)}
                className="absolute right-2.5 p-1 text-blue-950/45 hover:text-blue-950 cursor-pointer"
              >
                {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            <p className="text-[11px] text-blue-950/45">
              Stored locally only.
            </p>
          </div>

          {/* Model Picker */}
          <div className="flex flex-col space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-model-select"
                className="text-[10px] uppercase tracking-widest text-blue-950/60"
              >
                Model
              </label>
              {modelsSynced && !modelsLoading && (
                <span className="text-[10px] text-emerald-700">
                  {availableModels.length} models
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                id="gemini-model-select"
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                disabled={modelsLoading}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer disabled:opacity-60"
              >
                {availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-label="Refresh Gemini models from Google"
                title="Refresh models from Google"
                disabled={modelsLoading || !geminiApiKey.trim()}
                onClick={() => void loadModelsFromGoogle(geminiApiKey)}
                className="p-2.5 rounded-md border border-blue-950/20 text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  size={16}
                  className={modelsLoading ? "animate-spin" : ""}
                />
              </button>
            </div>
            {modelsError && (
              <p className="text-[11px] text-rose-600 leading-relaxed">
                {modelsError}
              </p>
            )}
          </div>

          {/* Voice (applies to both Vocab & Speaking TTS) */}
          <div className="flex flex-col space-y-2.5">
            <label
              htmlFor="examiner-voice-select"
              className="text-[10px] uppercase tracking-widest text-blue-950/60"
            >
              Voice
            </label>
            <div className="flex items-center gap-2">
              <select
                id="examiner-voice-select"
                value={voiceURI}
                onChange={(e) => {
                  const nextVoice = e.target.value;
                  setVoiceURI(nextVoice);
                  if (isSupertonicVoice(nextVoice)) {
                    void ensureSupertonic(
                      parseSupertonicVoiceId(nextVoice),
                    ).catch(() => {});
                  }
                }}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-md border border-blue-950/20 bg-white text-sm text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950 cursor-pointer"
              >
                <optgroup label="System">
                  <option value="">Auto</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Supertonic 3 (~400 MB)">
                  {SUPERTONIC_VOICES.map((v) => (
                    <option key={v.id} value={getSupertonicVoiceURI(v.id)}>
                      {v.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <button
                type="button"
                aria-label="Test voice"
                disabled={
                  isSupertonicVoice(voiceURI) &&
                  (supertonicStatus.state === "loading" ||
                    supertonicStatus.state === "synthesizing")
                }
                onClick={() =>
                  void speakText("Good morning, let's begin.", {
                    rate: speechRate,
                    voiceURI,
                  })
                }
                className="p-2.5 rounded-md border border-blue-950/20 text-blue-950/70 hover:border-blue-950/50 hover:text-blue-950 transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-wait"
              >
                {isSupertonicVoice(voiceURI) &&
                (supertonicStatus.state === "loading" ||
                  supertonicStatus.state === "synthesizing") ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Volume2 size={16} />
                )}
              </button>
            </div>

            {isSupertonicVoice(voiceURI) &&
              supertonicStatus.state !== "idle" && (
                <div className="space-y-1.5">
                  <p
                    className={`text-[11px] leading-relaxed ${
                      supertonicStatus.state === "error"
                        ? "text-rose-600"
                        : supertonicStatus.state === "ready"
                          ? "text-emerald-700"
                          : "text-blue-950/60"
                    }`}
                  >
                    {supertonicStatus.message}
                  </p>
                  {supertonicStatus.state === "loading" &&
                    supertonicStatus.progress !== null && (
                      <div className="w-full h-1 bg-blue-950/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-950 rounded-full transition-[width] duration-200"
                          style={{ width: `${supertonicStatus.progress}%` }}
                        />
                      </div>
                    )}
                </div>
              )}
          </div>

          {/* Speech Rate */}
          <div className="flex flex-col space-y-2.5">
            <span className="text-[10px] uppercase tracking-widest text-blue-950/60">
              Speed
            </span>
            <div
              role="group"
              aria-label="Examiner speech speed"
              className="flex items-center gap-2"
            >
              {SPEECH_RATES.map((rate) => {
                const active = speechRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSpeechRate(rate)}
                    className={`flex-1 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                      active
                        ? "border-blue-950 bg-blue-950 text-white font-bold"
                        : "border-blue-950/20 text-blue-950/65 hover:border-blue-950/50"
                    }`}
                  >
                    {rate}x
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <Button status="correct" onClick={handleSave} />
      </div>
    </div>
  );
};
