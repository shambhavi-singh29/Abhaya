# Abhaya — AI Legal Rights, Safety & Welfare Copilot for Women in India

Abhaya is a full-stack, domain-grounded AI legal rights and welfare copilot built specifically for women in India. It pairs conversational guidance with live Indian statute citation syncing, strict off-topic guardrails, 12-language voice accessibility, privacy-first camouflage UX, and a two-stage AI-to-PDF Action Brief generator.

---

## Screenshots

| Interactive Legal Chat & Live Citations | AI-Synthesized PDF Action Brief |
| :---: | :---: |
| ![Abhaya Chat Workspace](docs/screenshots/workspace.png) | ![Abhaya PDF Action Brief](docs/screenshots/pdf-brief.png) |

| 12 Indian Languages & Onboarding | Quick-Exit Camouflage Mode (`Esc`) |
| :---: | :---: |
| ![Multilingual Support](docs/screenshots/multilingual.png) | ![Quick Exit Screen](docs/screenshots/quick-exit.png) |

---

## Key Features

- **Two-Stage AI-to-PDF Action Brief Pipeline:**
  - *Stage 1 (Interactive Chat):* Multi-turn legal and welfare guidance powered by Gemini (`gemini-3.5-flash-lite` with automatic fallback and 10s request timeout).
  - *Stage 2 (Structured Brief Synthesis):* On export, a dedicated JSON synthesis pass filters out greetings and off-topic detours from the conversation and compiles a formatted, multi-page **PDFKit Action Brief** containing a formal situation summary, applicable Indian statutes, ordered action plan, `[ ]` evidence checklist, formal complaint draft (when requested), and contextual toll-free helplines.
- **Live Citation Synchronization (`<cited>` Extraction):** Parses structured statute citations directly from the model's response so the right-hand **Cited Laws & Schemes** panel always reflects the exact Indian Act or scheme discussed (e.g., *Code on Wages, 2019*, *POSH Act, 2013*, *Maternity Benefit Act*) and clears automatically on greetings or off-topic queries.
- **Strict Domain Guardrails:** Deterministic intent detection and prompt-level guardrails politely redirect non-legal/off-topic prompts without hallucinating statutes or allowing bogus PDF exports.
- **12 Indian Languages + Voice Input:** Supports English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, and Odia—with live workspace switching and locale-mapped Web Speech API voice input.
- **Safety-First Privacy UX:**
  - **Quick Exit (`Esc` hotkey or top-bar button):** Instantly switches the interface to an innocent decoy screen for safety on shared devices.
  - **Ephemeral In-Memory Sessions:** Zero persistent server-side logging of sensitive legal conversations by default.
  - **Pinned & Contextual Helplines:** Always-visible emergency numbers (`112`, `181`, `15100`) with automatic cybercrime (`1930`) surfacing when relevant.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), Lucide Icons, Custom Editorial CSS, Web Speech API |
| **Backend** | Node.js, Express.js, PDFKit |
| **AI & Retrieval** | Google Gemini REST API (`gemini-3.5-flash-lite`), Curated Indian Statute JSON Knowledge Base, Structured `<cited>` & JSON Output Parsing |
| **Storage** | Ephemeral In-Memory Thread Store (Privacy-by-Design) |

---

## Project Structure

```text
abhaya/
├── backend/
│   ├── data/
│   │   ├── knowledgeBase.json   # Curated Indian women's laws & welfare schemes
│   │   └── helplines.json       # Verified national & contextual toll-free helplines
│   ├── routes/
│   │   ├── chat.js              # Multi-turn thread & chat orchestration
│   │   ├── helplines.js         # Emergency & contextual helpline endpoints
│   │   └── pdf.js               # Two-stage Gemini JSON synthesis + PDFKit renderer
│   ├── utils/
│   │   ├── openai.js            # Direct Gemini REST client, system prompt & <cited> parser
│   │   └── rag.js               # Intent detection & whole-word statute retrieval
│   ├── .env.example
│   └── server.js
├── docs/
│   └── screenshots/             # UI & PDF brief screenshots
└── frontend/
    └── src/
        ├── components/
        │   ├── CamouflageScreen.jsx
        │   ├── HelplineStrip.jsx
        │   ├── Onboarding.jsx
        │   └── Workspace.jsx
        ├── App.jsx
        └── index.css
