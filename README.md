# ortho.

> IELTS vocabulary, speaking, and spelling practice with SM-2 spaced repetition and local TTS.

[![Live Demo](https://img.shields.io/badge/Live_Demo-172554?style=flat-square&logo=github&logoColor=white)](https://lehoangtrieu-dev.github.io/ortho/)
[![React 19](https://img.shields.io/badge/React_19-20232a?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-20232a?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-20232a?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)

<p align="center">
  <img src="assets/preview.svg" alt="Ortho vocab mode" width="100%" />
</p>

<br>

## Modes

### Vocab
- 1,839 entries from A1 to C1 (words, phrasal verbs, phrases, and idioms) across 12 IELTS topics that rotate weekly.
- First-time words and informal idioms use drag and drop; later reviews switch to fill-in-the-blank.
- Cards show IPA, definitions, example sentences, collocations, synonyms, and grammar patterns, scheduled with SM-2.

### Speaking
<p align="center">
  <img src="assets/speaking.svg" alt="Ortho speaking mode and review" width="100%" />
</p>

- Parts 1-3 forecast bank: 46 Part 1 topics and 70 paired Part 2 cue cards + Part 3 follow-up sets.
- Records from your mic and sends the audio to Gemini (bring your own API key, saved in `localStorage` only) for band scores across Fluency, Vocabulary, Grammar, and Pronunciation.
- Transcript view highlights inline grammar, vocabulary, and pronunciation fixes with click popups, a collapsible Band 8 version you can listen to, and quick-add buttons to send words to Vocab.

### Spelling
<p align="center">
  <img src="assets/spelling.svg" alt="Ortho spelling mode" width="100%" />
</p>

- 3-life spelling bee that ramps up in difficulty across whatever CEFR levels you picked in Vocab settings.
- Has `Definition` and spoken `Sentence` hints, makes you retype missed words once before moving on, and syncs your high score to Firestore.

<br>

## Audio / Local TTS

- Uses browser `SpeechSynthesis` by default.
- You can switch to [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (`F1-F5`, `M1-M5`) in `Settings > Speaking` to run neural TTS locally in a Web Worker via `onnxruntime-web` (WebGPU with WASM fallback, ~398 MB cached once in browser storage). The selected voice is used in Vocab, Speaking, and Spelling.

<br>

## Tech Stack

- [React 19](https://react.dev/), [Vite 8](https://vite.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS v4](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/), [TanStack Query v5](https://tanstack.com/query/latest)
- [ONNX Runtime Web](https://onnxruntime.ai/) ([Supertonic 3](https://huggingface.co/Supertone/supertonic-3)), Gemini REST API (BYOK)
- [Firebase](https://firebase.google.com/) (Auth & Firestore), [GitHub Pages](https://pages.github.com/)

<br>

## SM-2 Scheduling

1. **Intervals:** 1 day on the first review, 6 days on the second, then $I_n = I_{n-1} \times \text{EF}$.
2. **Ease factor:**
   $$\text{EF}' = \max\left(1.3,\ \text{EF} + \left(0.1 - (5 - q) \times (0.08 + (5 - q) \times 0.02)\right)\right)$$
   Starts at $2.5$ (floor $1.3$). Correct answers use $q = 5$, misses use $q = 0$.
3. **Lapses:** Missed cards reset to 0 reps / 1 day and go back to the end of today's session.

<br>

## Local Setup

Needs Node.js 20+ and `npm`.

```bash
git clone https://github.com/lehoangtrieu-dev/ortho.git
cd ortho
npm install
npm run dev
```

```bash
npm run build
npm run lint
npm run preview
```

> [!NOTE]
> `src/lib/firebase.ts` points to the demo Firebase project, so swap it out if you want to self-host. For Speaking reviews, paste your own Gemini API key in `Settings > Speaking` (stored locally in `localStorage`, never synced).

<br>

## License

[MIT](LICENSE.md)
