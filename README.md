<div align="center">

# ABHAYA

### AI Legal Rights, Safety & Welfare Copilot for Women in India

*Statute-grounded conversational guidance, real-time Indian law citation syncing, 12-language voice accessibility, privacy-first Quick-Exit UX, and a two-stage AI-to-PDF Action Brief generator.*

<br />

![React](https://img.shields.io/badge/React-0F172A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-0F172A?style=for-the-badge&logo=vite&logoColor=BD34FE)
![Node.js](https://img.shields.io/badge/Node.js-0F172A?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E)
![Express](https://img.shields.io/badge/Express-0F172A?style=for-the-badge&logo=express&logoColor=FFFFFF)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-7C2D3E?style=for-the-badge&logo=googlegemini&logoColor=FFFFFF)
![PDFKit](https://img.shields.io/badge/PDFKit-7C2D3E?style=for-the-badge&logo=files&logoColor=FFFFFF)

<br />

[Product Preview](#product-preview) &nbsp;&bull;&nbsp; [Architecture](#system-architecture) &nbsp;&bull;&nbsp; [Core Capabilities](#core-capabilities) &nbsp;&bull;&nbsp; [Tech Stack](#tech-stack) &nbsp;&bull;&nbsp; [Run Locally](#run-locally)

</div>

---

> [!IMPORTANT]
> **Privacy-by-Design:** Conversations are stored strictly in ephemeral server memory with zero persistent database logging, and pressing **`Esc`** (or clicking **Quick Exit**) instantly switches the interface into an innocent decoy screen for safety on shared devices.

---

## Product Preview

### Live Legal Guidance & Real-Time Statute Citation Sync
<p align="center">
  <img src="screenshots/3.png" alt="Abhaya workspace showing workplace harassment and stalking guidance alongside live cited Indian statutes" width="100%" />
</p>
<p align="center">
  <em>Split-panel editorial workspace with pinned emergency helplines (112, 181), Quick Exit, structured legal action steps, and live-synced Indian statutes (POSH Act, IT Act &amp; BNS Section 78).</em>
</p>

<br />

### Multilingual Onboarding & Workspace Home

<table>
  <tr>
    <td width="50%" align="center">
      <img src="screenshots/1.png" alt="12-language onboarding flow" width="100%" />
      <br />
      <sub><strong>12-Language Onboarding</strong> — Guided setup tailored by language, region, employment context, and focus area</sub>
    </td>
    <td width="50%" align="center">
      <img src="screenshots/2.png" alt="Abhaya workspace home with guided starter prompts" width="100%" />
      <br />
      <sub><strong>Workspace Home</strong> — Voice input, live language switching, and curated legal starter prompts</sub>
    </td>
  </tr>
</table>

<br />

### Exported Legal Rights & Action Brief (PDFKit)
<p align="center">
  <img src="screenshots/4.png" alt="Two-page downloadable Abhaya PDF Action Brief" width="100%" />
</p>
<p align="center">
  <em>One-click downloadable Action Brief compiling situation summary, applicable Indian statutes with eligibility, ordered next steps, and verified national toll-free helplines (112, 181, 15100, 1930).</em>
</p>

---

## System Architecture

```mermaid
flowchart LR
    U["User<br/>12 Languages & Voice"] --> FE["React + Vite<br/>Editorial Workspace"]
    FE -->|"POST /api/chat"| API["Express API<br/>Guardrails & Statute RAG"]
    API -->|"Stage 1: Chat"| GEM["Google Gemini API"]
    GEM -->|"Reply + Cited Statutes"| FE
    FE -->|"POST /api/pdf"| PDF["Stage 2: JSON Synthesis<br/>& PDFKit Brief Engine"]
    GEM -.->|"Structured Brief"| PDF
    PDF -->|"Export"| DOC["Formatted PDF<br/>Action Brief"]
```

---

## Core Capabilities

| Capability | How It Works |
| :--- | :--- |
| **Two-Stage AI-to-PDF Action Brief** | Stage 1 handles multi-turn legal and welfare chat via Gemini with timeout and fallback protection. On export, Stage 2 synthesizes the conversation into a clean, multi-page **PDFKit Action Brief** with situation summary, cited statutes, ordered next steps, and verified helplines. |
| **Live Statute Citation Sync** | Extracts structured `<cited>` tags directly from model responses so the right-hand **Cited Laws & Schemes** panel updates in real time (*POSH Act, 2013*, *BNS Section 78*, *IT Act*, *Maternity Benefit Act*, *Code on Wages*) and clears automatically on greetings or off-topic turns. |
| **Strict Domain Guardrails** | Deterministic intent detection paired with prompt-level guardrails redirects non-legal queries without hallucinating statutes or enabling invalid PDF exports. |
| **12 Indian Languages + Voice Input** | Live workspace switching across English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, and Odia, with locale-mapped Web Speech API voice input. |
| **Safety & Emergency UX** | One-key **`Esc`** Quick-Exit camouflage screen, ephemeral in-memory threads, always-pinned emergency helplines (`112`, `181`, `15100`), and automatic cybercrime helpline (`1930`) surfacing when relevant. |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Lucide Icons, Custom Editorial CSS, Web Speech API |
| **Backend** | Node.js, Express.js, PDFKit |
| **AI & Grounding** | Google Gemini REST API, Curated Indian Statute JSON Knowledge Base, Structured `<cited>` & JSON Parsing |
| **Storage** | Ephemeral In-Memory Thread Store |

---

## Project Structure

```text
Abhaya/
├── backend/
│   ├── data/
│   │   ├── knowledgeBase.json   # Curated Indian women's statutes & welfare schemes
│   │   └── helplines.json       # Verified national & contextual toll-free helplines
│   ├── routes/
│   │   ├── chat.js              # Multi-turn thread & chat orchestration
│   │   ├── helplines.js         # Emergency & contextual helpline endpoints
│   │   └── pdf.js               # Stage 2 JSON synthesis + PDFKit brief renderer
│   ├── utils/
│   │   ├── openai.js            # Gemini REST client, system prompt & <cited> parser
│   │   └── rag.js               # Intent detection & whole-word statute retrieval
│   ├── .env.example
│   └── server.js
├── screenshots/                 # Product previews & exported PDF Action Brief
└── frontend/
    └── src/
        ├── components/
        │   ├── CamouflageScreen.jsx
        │   ├── HelplineStrip.jsx
        │   ├── Onboarding.jsx
        │   └── Workspace.jsx
        ├── App.jsx
        └── index.css
```

---

## Run Locally

```bash
# 1. Clone the repository
git clone [https://github.com/shambhavi-singh29/Abhaya.git](https://github.com/shambhavi-singh29/Abhaya.git)
cd Abhaya

# 2. Start the backend (http://localhost:8080)
cd backend
npm install
cp .env.example .env   # Add your GEMINI_API_KEY inside backend/.env
npm run dev

# 3. Start the frontend in a new terminal (http://localhost:5173)
cd frontend
npm install
npm run dev
```
