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
          segments: {
            type: "ARRAY",
            description:
              "Ordered transcript segments reconstructing the candidate's full spoken answer as one continuous paragraph, with inline corrections embedded where errors or upgrades occur.",
            items: {
              type: "OBJECT",
              properties: {
                text: {
                  type: "STRING",
                  description:
                    "Verbatim spoken text. When isCorrection is false: unchanged spoken text (including punctuation and spaces). When isCorrection is true: the exact faulty phrase (usually 1-5 words) spoken by the candidate, or empty string if inserting a missing word.",
                },
                isCorrection: {
                  type: "BOOLEAN",
                  description:
                    "False for unchanged text; true for an inline correction or natural upgrade.",
                },
                corrected: {
                  type: "STRING",
                  description:
                    "When isCorrection is true: the natural replacement phrase (or the same word for pure pronunciation feedback, or empty string to delete a redundant word). Empty string when isCorrection is false.",
                },
                category: {
                  type: "STRING",
                  enum: ["grammar", "vocabulary", "pronunciation"],
                  description:
                    "Error category when isCorrection is true: 'grammar' (tense, articles, plurals, prepositions, syntax), 'vocabulary' (collocations, word choice, natural phrasing), or 'pronunciation' (clear mispronunciation or wrong stress heard in the audio).",
                },
                reason: {
                  type: "STRING",
                  description:
                    "Short 1-sentence explanation for the popup when isCorrection is true (e.g., \"Use 'various' directly before a plural noun without 'of'.\" or \"Stress the second syllable: de-VEL-op-ment.\"). Empty string when isCorrection is false.",
                },
              },
              required: ["text", "isCorrection"],
            },
          },
          band8Version: {
            type: "STRING",
            description:
              "A natural, spoken Band 8.0+ rewrite of the candidate's answer preserving their own ideas (2-4 sentences for Part 1/3; ~140-180 words for Part 2).",
          },
          upgradedVocab: {
            type: "ARRAY",
            items: { type: "STRING" },
            description:
              "0-5 useful single words or short phrases (base/dictionary form, lowercase) from your corrections or Band 8 rewrite worth studying.",
          },
        },
        required: ["question", "segments", "band8Version", "upgradedVocab"],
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
2. Reconstruct each spoken answer as an ordered list of inline "segments" that read together as one continuous, verbatim paragraph. Do NOT silently fix mistakes inside unchanged segments (isCorrection: false). If a recording is silent or unintelligible, return one unchanged segment with text "(No clear speech detected)" and score honestly.
3. Whenever the candidate makes a mistake or uses awkward phrasing, split out ONLY that tight span (typically 1–5 words) as a correction segment (isCorrection: true) with:
   - "text": the exact faulty words spoken (e.g. "various of places", "go travel", "a long days")
   - "corrected": the natural Band 8.0+ spoken fix (e.g. "various places", "travel", "long days") — stay faithful to the candidate's ideas and natural spoken tone (not stiff essay prose)
   - "category":
     * "grammar" for articles, plurals, tenses, prepositions, verb forms, word order
     * "vocabulary" for unnatural collocations, wrong word choice, or phrasing upgrades
     * "pronunciation" ONLY when you clearly hear a mispronounced sound, dropped final consonant, or wrong word stress in the audio (keep "corrected" equal to "text" if the wording itself was right, and explain the sound/stress cleanly in "reason")
   - "reason": a crisp, specific 1-sentence explanation shown in a popup when the learner taps the fix.
4. Keep corrections focused and high-impact — do not rewrite already natural parts of a sentence.
5. In "band8Version", write a natural, conversational Band 8.0+ version of the candidate's answer that keeps their own ideas and opinions while upgrading fluency, discourse markers, collocations, and grammatical range (2–4 natural spoken sentences for Part 1/3; ~140–180 words for Part 2). If the recording had no clear speech, provide a concise natural Band 8 sample answer to the question.
6. In "upgradedVocab", list 0–5 high-value base-form words or short phrases (lowercase, e.g. "unwind", "cut down on", "continuous work") from your corrections or Band 8 version worth studying.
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
