# ortho.

> IELTS vocabulary, spelling, speaking, and writing practice with SM-2 spaced repetition and local TTS.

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
- Open `Words` from the profile menu to filter learned words (`Struggling`, `Learning`, `Mastered`, `Custom`), check next review dates, play audio, or reset progress.

### Spelling
<p align="center">
  <img src="assets/spelling.svg" alt="Ortho spelling mode" width="100%" />
</p>

- 3-life spelling bee that ramps up in difficulty across whatever CEFR levels you picked in Vocab settings.
- Has `Definition` and spoken `Sentence` hints, makes you retype missed words once before moving on, and syncs your high score to Firestore.

### Speaking
<p align="center">
  <img src="assets/speaking.svg" alt="Ortho speaking mode and review" width="100%" />
</p>

- Parts 1-3 forecast bank (46 Part 1 topics and 70 paired Part 2 cue cards + Part 3 follow-up sets), plus a `Full` mock mode that runs Parts 1-3 back-to-back for a combined band score.
- Records from your mic and sends the audio to Gemini (bring your own API key, saved in `localStorage` only) for band scores across Fluency, Vocabulary, Grammar, and Pronunciation, with recent band history synced to Firestore.
- Transcript view highlights inline grammar, vocabulary, and pronunciation fixes with click popups, a collapsible Band 8 version you can listen to, and quick-add buttons to send words to Vocab.

### Writing
<p align="center">
  <img src="assets/writing.svg" alt="Ortho writing mode and inline review" width="100%" />
</p>

- Academic Task 1 (49 built-in prompts rendered as vector line graphs, bar charts, pie charts, tables, maps, mixed charts, and illustrated process diagrams) and Task 2 (49 essays across all 5 IELTS essay types), grouped by type.
- Custom mode lets you paste your own Task 1 or Task 2 prompt and paste (`Ctrl+V`) or upload any chart/map screenshot for multimodal Gemini grading.
- Includes live word and paragraph counts, an optional exam timer (20 min Task 1 / 40 min Task 2), a toggleable spellchecker, inline 3-color essay diffs (`Grammar`, `Vocabulary`, `Coherence`) with Band 8 rewrites, `+ word` quick-add to Vocab, and Firestore-synced band history.

<br>

## Audio / Local TTS

- Uses browser `SpeechSynthesis` by default.
- You can switch to [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (`F1-F5`, `M1-M5`) in `Settings > AI & Voice` to run neural TTS locally in a Web Worker via `onnxruntime-web` (WebGPU with WASM fallback, ~398 MB cached once in browser storage). The selected voice is used in Vocab, Spelling, and Speaking.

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
> `src/lib/firebase.ts` points to the demo Firebase project, so swap it out if you want to self-host. For Speaking and Writing reviews, paste your own Gemini API key in `Settings > AI & Voice` (stored locally in `localStorage`, never synced).

<br>

## License

[MIT](LICENSE.md)
