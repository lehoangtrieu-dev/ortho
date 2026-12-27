import type {
  GeminiModelOption,
  SpeakingEvaluation,
  SpeakingPart,
  SpeakingRecordedAnswer,
} from "../types";

interface RawGeminiModel {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

function getModelTierRank(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes("flash-lite")) return 0;
  if (lower.includes("flash")) return 1;
  if (lower.includes("pro")) return 2;
  return 3;
}

function getModelVersionRank(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes("latest")) return 9999;
  const match = lower.match(/^gemini-(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : 0;
}

const EXCLUDED_MODEL_KEYWORDS = [
  "tts",
  "image",
  "embedding",
  "aqa",
  "native-audio",
  "live",
  "computer-use",
  "robotics",
  "deep-research",
  "customtools",
  "vision",
  "omni",
  "preview",
];

/**
 * Fetches available Gemini models directly from Google's REST API, filters to
 * Gemini Flash-Lite / Flash / Pro models supporting generateContent, and sorts
 * them in descending order (newest/strongest first -> oldest/lightest last).
 */
export async function fetchAvailableGeminiModels(
  apiKey: string,
): Promise<GeminiModelOption[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error("Enter your Gemini API key to load available models.");
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
    {
      method: "GET",
      headers: {
        "x-goog-api-key": trimmedKey,
      },
    },
  );

  if (!response.ok) {
    let detail = "";
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message || "";
    } catch {
      // ignore non-JSON body
    }
    throw new Error(
      detail ||
        `Could not fetch models from Google (status ${response.status}).`,
    );
  }

  const data = (await response.json()) as { models?: RawGeminiModel[] };
  const rawModels = Array.isArray(data.models) ? data.models : [];

  const filtered = rawModels
    .map((m) => {
      const id = (m.name ?? "").replace(/^models\//, "").trim();
      return {
        id,
        label: m.displayName?.trim() || id,
        methods: m.supportedGenerationMethods ?? [],
      };
    })
    .filter((m) => {
      if (!m.id || !m.methods.includes("generateContent")) return false;
      const lower = m.id.toLowerCase();
      if (!lower.startsWith("gemini-")) return false;
      const matchesFamily =
        lower.includes("flash-lite") ||
        lower.includes("flash") ||
        lower.includes("pro");
      const isExcluded = EXCLUDED_MODEL_KEYWORDS.some(
        (kw) => lower.includes(kw) || m.label.toLowerCase().includes(kw),
      );
      return matchesFamily && !isExcluded;
    })
    .sort((a, b) => {
      const verDiff = getModelVersionRank(b.id) - getModelVersionRank(a.id);
      if (verDiff !== 0) return verDiff;

      const tierDiff = getModelTierRank(b.id) - getModelTierRank(a.id);
      if (tierDiff !== 0) return tierDiff;

      return b.id.localeCompare(a.id);
    })
    .map(({ id, label }) => ({ id, label }));

  return filtered;
}

const EVALUATION_SCHEMA = {
  type: "OBJECT",
  properties: {
    overallBand: {
      type: "NUMBER",
      description: "Estimated IELTS Speaking band score for this part (0.5 increments, e.g. 6.0, 6.5, 7.0, 7.5).",
    },
    criteria: {
      type: "OBJECT",
      properties: {
        fluencyAndCoherence: {
          type: "OBJECT",
          properties: {
            band: { type: "NUMBER" },
            feedback: { type: "STRING" },
          },
          required: ["band", "feedback"],
        },
        lexicalResource: {
          type: "OBJECT",
          properties: {
            band: { type: "NUMBER" },
            feedback: { type: "STRING" },
          },
          required: ["band", "feedback"],
        },
        grammaticalRangeAndAccuracy: {
          type: "OBJECT",
          properties: {
            band: { type: "NUMBER" },
            feedback: { type: "STRING" },
          },
          required: ["band", "feedback"],
        },
        pronunciation: {
          type: "OBJECT",
          properties: {
            band: { type: "NUMBER" },
            feedback: { type: "STRING" },
          },
          required: ["band", "feedback"],
        },
      },
      required: [
        "fluencyAndCoherence",
        "lexicalResource",
        "grammaticalRangeAndAccuracy",
        "pronunciation",
      ],
    },
    strengths: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2-3 concise strengths observed in this part.",
    },
    improvements: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2-3 concrete, high-impact improvements to raise the band score.",
    },
    answers: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          question: { type: "STRING" },
          sentences: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                original: {
                  type: "STRING",
                  description:
                    "Exact verbatim sentence spoken by the candidate (preserving grammar mistakes and false starts).",
                },
                corrected: {
                  type: "STRING",
                  description:
                    "Natural Band 8.0+ corrected and slightly upgraded version of that exact sentence while keeping the candidate's meaning.",
                },
                hasErrors: {
                  type: "BOOLEAN",
                  description:
                    "True if the original sentence had grammar, vocabulary, phrasing, or pronunciation errors, or can be meaningfully improved.",
                },
                explanation: {
                  type: "STRING",
                  description:
                    "Short 1-sentence note explaining what was fixed or upgraded (or 'Natural and accurate.' if no fix needed).",
                },
                upgradedVocab: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                  description:
                    "0-3 useful single words or short phrases (base/dictionary form, lowercase) from the corrected sentence worth studying.",
                },
              },
              required: [
                "original",
                "corrected",
                "hasErrors",
                "explanation",
                "upgradedVocab",
              ],
            },
          },
        },
        required: ["question", "sentences"],
      },
    },
  },
  required: [
    "overallBand",
    "criteria",
    "strengths",
    "improvements",
    "answers",
  ],
};

function buildSystemInstruction(part: SpeakingPart): string {
  const partLabel =
    part === 1
      ? "Part 1 (Introduction & Interview)"
      : part === 2
        ? "Part 2 (Individual Long Turn / Cue Card)"
        : "Part 3 (Two-Way Analytical Discussion)";

  return `You are a certified, encouraging, and accurate IELTS Speaking Examiner evaluating a candidate's recorded audio responses for ${partLabel}.

INSTRUCTIONS:
1. Listen carefully to EVERY attached audio recording.
2. Transcribe what the candidate ACTUALLY said sentence-by-sentence in "original" — do NOT silently fix their mistakes in "original". Preserve grammar errors, missing articles/plurals, awkward collocations, and notable hesitation fillers. If a recording is silent or unintelligible, state "(No clear speech detected)" in "original" and score honestly.
3. For each sentence, write a natural, spoken Band 8.0+ version in "corrected" that fixes all errors and gently upgrades weak phrasing while staying faithful to the candidate's own ideas and natural speaking tone (not robotic essay English).
4. Set "hasErrors": false ONLY if the original sentence is already natural, idiomatic, and grammatically accurate.
5. In "explanation", give a crisp, specific 1-sentence note (e.g., "Use past simple 'went' for a finished time; 'grab a bite' sounds more natural than 'eat small food'." or note any clear pronunciation issue you heard in the audio).
6. In "upgradedVocab", list 0-3 high-value base-form words or short phrases (lowercase, e.g. "sustainable", "cut down on", "unwind") used in "corrected" that a learner could add to their flashcard deck.
7. Score all 4 official IELTS Speaking criteria strictly and realistically in 0.5 increments (e.g., 5.5, 6.0, 6.5, 7.0, 7.5, 8.0) based on the actual audio (including pronunciation, stress, intonation, pauses, and pacing). Compute "overallBand" as the IELTS average rounded to the nearest 0.5.
8. Keep criteria feedback, strengths, and improvements concise, actionable, and honest.`;
}

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

/**
 * Evaluates all recorded audio clips from one IELTS Speaking Part in a single
 * multimodal Gemini API call using the user's BYOK API key.
 */
export async function evaluateSpeakingPart(params: {
  apiKey: string;
  model: string;
  part: SpeakingPart;
  recordings: SpeakingRecordedAnswer[];
}): Promise<SpeakingEvaluation> {
  const { apiKey, model, part, recordings } = params;

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      "Missing Gemini API key. Add your key in Settings → Speaking to get AI feedback.",
    );
  }

  if (recordings.length === 0) {
    throw new Error("No recorded answers to evaluate.");
  }

  const parts: GeminiPart[] = [
    { text: buildSystemInstruction(part) },
  ];

  recordings.forEach((rec, index) => {
    const header = rec.prompt.cueCard
      ? `Part 2 Cue Card:\n${rec.prompt.cueCard.title}\nYou should say:\n${rec.prompt.cueCard.bullets.map((b) => `- ${b}`).join("\n")}\nCandidate audio (${rec.audio.durationSec}s):`
      : `Question ${index + 1} (${rec.prompt.topicLabel}): "${rec.prompt.question}"\nCandidate audio (${rec.audio.durationSec}s):`;

    parts.push({ text: header });
    parts.push({
      inline_data: {
        mime_type: rec.audio.mimeType,
        data: rec.audio.base64,
      },
    });
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": trimmedKey,
    },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        response_mime_type: "application/json",
        response_schema: EVALUATION_SCHEMA,
        temperature: 0.3,
      },
    }),
  });

  if (!response.ok) {
    let detail = "";
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message || "";
    } catch {
      // ignore non-JSON error body
    }

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(
        detail ||
          "Your Gemini API key was rejected. Double-check it in Settings → Speaking.",
      );
    }
    if (response.status === 429) {
      throw new Error(
        "Gemini rate limit reached. Wait a moment and click Retry Evaluation (your recordings are saved).",
      );
    }
    throw new Error(
      detail || `Gemini request failed with status ${response.status}.`,
    );
  }

  const json = await response.json();
  const rawText: string | undefined =
    json?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    throw new Error(
      "Gemini returned an empty response. Try clicking Retry Evaluation.",
    );
  }

  try {
    return JSON.parse(rawText) as SpeakingEvaluation;
  } catch {
    throw new Error("Could not parse Gemini evaluation JSON. Please retry.");
  }
}
