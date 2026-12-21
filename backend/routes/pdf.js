import express from "express";
import fs from "fs";
import PDFDocument from "pdfkit";

const router = express.Router();

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 46;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_CONTENT_Y = 48;
const BOTTOM_LIMIT = PAGE_H - 54;

const ACCENT = "#9f3a52";
const ACCENT_SOFT = "#f9eaee";
const TEXT = "#23191c";
const MUTED = "#6c5b60";
const BORDER = "#e8d8dc";
const CARD_BG = "#faf6f5";

let rawHelplines = [];
try {
  rawHelplines = JSON.parse(
    fs.readFileSync(new URL("../data/helplines.json", import.meta.url), "utf8")
  );
} catch {
  rawHelplines = [];
}

const DEFAULT_HELPLINES = [
  {
    number: "112",
    label: "National Emergency (Police, Fire, Ambulance)",
    hours: "24x7, Toll-Free"
  },
  {
    number: "181",
    label: "Women Helpline (Mission Shakti / Sakhi One-Stop)",
    hours: "24x7, Toll-Free"
  },
  {
    number: "15100",
    label: "NALSA Free Legal Aid Helpline",
    hours: "IVRS 24x7; Live desk 10 AM - 5 PM, Toll-Free"
  }
];

const CYBER_HELPLINE = {
  number: "1930",
  label: "National Cyber Crime Reporting Helpline",
  hours: "24x7, Toll-Free (cybercrime.gov.in)"
};

const GREETING_OR_SMALLTALK =
  /^(hi+|hello+|hey+|helo+|namaste|namaskar|good\s*(morning|afternoon|evening|night)|gm|ge|thanks|thank\s*you|ok|okay|yes|no|sure|how\s+are\s+you)([\s,!?.:-]*(abhaya|abhya|there|ma'?am|ji|how\s+are\s+you|whats?\s+up))*[\s,!?.:-]*$/i;

const OFF_TOPIC_REPLY = [
  /i'?d love to (bake|cook|help you whip up)/i,
  /my kitchen skills/i,
  /specializ(e|ed)\s+(exclusively|specifically|only|as your copilot)\s+(in|for)/i,
  /i can'?t help with that topic/i,
  /outside my (area of focus|scope|expertise)/i,
  /unrelated to women'?s (legal )?rights/i,
  /मैं इसमें मदद नहीं कर सकती/
];

function isOffTopicAssistant(text = "") {
  return OFF_TOPIC_REPLY.some((re) => re.test(text));
}

function isGreetingOrSmallTalk(text = "") {
  const trimmed = String(text || "").trim();
  if (!trimmed) return true;
  if (GREETING_OR_SMALLTALK.test(trimmed)) return true;
  // Also catch short greeting-only lines like "good evening abhaya :)"
  const stripped = trimmed
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^(hi+|hello+|hey+|namaste|namaskar|good\s*(morning|afternoon|evening|night))(\s+(abhaya|abhya|there|dear|friend|how\s+are\s+you))*$/.test(
    stripped
  );
}

function cleanPdfText(str = "") {
  return String(str || "")
    .replace(/₹/g, "Rs. ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u00A0/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\r/g, "");
}

function normalizeMessages(messages, incidentSummary, assistantGuidance) {
  if (Array.isArray(messages) && messages.length > 0) {
    return messages
      .filter((m) => m && typeof m.content === "string" && m.content.trim())
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.trim()
      }));
  }
  const fallback = [];
  if (incidentSummary && String(incidentSummary).trim()) {
    fallback.push({ role: "user", content: String(incidentSummary).trim() });
  }
  if (assistantGuidance && String(assistantGuidance).trim()) {
    fallback.push({ role: "assistant", content: String(assistantGuidance).trim() });
  }
  return fallback;
}

async function synthesizeBriefWithGemini(conversation, citedClauses, userProfile) {
  const apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";
  if (!apiKey || conversation.length === 0) return null;

  const transcript = conversation
    .slice(-18)
    .map((m) => (m.role === "user" ? "USER: " : "ABHAYA: ") + m.content)
    .join("\n\n");

  const existingLaws = (Array.isArray(citedClauses) ? citedClauses : [])
    .filter((c) => c && (c.actName || c.title))
    .map((c) => (c.actName || c.title) + (c.section ? " (" + c.section + ")" : ""))
    .join("; ");

  const prompt =
    "You are generating a formal, confidential PDF Legal Rights & Action Brief for an Indian woman based on her chat with Abhaya.\n\n" +
    "STRICT RULES:\n" +
    "1. Ignore ALL greetings (e.g., 'good evening abhaya', 'hi', 'hey'), small talk, and off-topic questions (e.g., recipes, brownies, pancakes, movies).\n" +
    "2. If the conversation contains NO real women's legal rights, workplace, safety, health/maternity, cyber, family/property, or welfare-scheme topic, return {\"hasRelevantTopic\": false}.\n" +
    "3. Write ALL fields in clear, professional English (even if the user chatted in Hindi/Hinglish/another Indian language).\n" +
    "4. situationSummary: Write a concise 2-4 sentence third-person formal summary of the user's actual issue (e.g., 'The applicant reports experiencing gender-based pay disparity...'). NEVER copy greetings or raw casual prompts verbatim.\n" +
    "5. keyRightsAndLaws: Array of up to 4 relevant Indian Acts/Codes/Schemes discussed in the chat. Each object has actName, section, summary (1 concise sentence).\n" +
    "6. actionPlan: Array of 3 to 6 concrete, ordered practical steps tailored to her situation.\n" +
    "7. documentsToCollect: Array of 2 to 5 specific documents/evidence items she should preserve.\n" +
    "8. formalDraft: If a formal complaint, HR email, application, or notice was drafted or requested in the chat, provide the clean ready-to-use text here; otherwise return an empty string \"\".\n\n" +
    "USER CONTEXT: area=" +
    (userProfile.areaType || "urban") +
    ", role=" +
    (userProfile.workRole || "general") +
    ", age=" +
    (userProfile.ageGroup || "unspecified") +
    "\nPREVIOUSLY CITED LAWS: " +
    (existingLaws || "None") +
    "\n\nCONVERSATION TRANSCRIPT:\n" +
    transcript +
    "\n\nReturn ONLY raw valid JSON matching this exact schema:\n" +
    '{"hasRelevantTopic":true,"situationSummary":"","keyRightsAndLaws":[{"actName":"","section":"","summary":""}],"actionPlan":[""],"documentsToCollect":[""],"formalDraft":""}';

  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

  for (const model of models) {
    try {
      const url =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent?key=" +
        encodeURIComponent(apiKey);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          generationConfig: {
            responseMimeType: "application/json"
          },
          contents: [{ role: "user", parts: [{ text: prompt }] }]
        })
      });

      if (!res.ok) continue;
      const data = await res.json().catch(() => ({}));
      const parts =
        data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts
          ? data.candidates[0].content.parts
          : [];

      const rawText = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("")
        .trim();

      if (!rawText) continue;

      const cleanedJson = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      const parsed = JSON.parse(cleanedJson);
      if (parsed && typeof parsed.hasRelevantTopic === "boolean") {
        console.log("[Abhaya PDF] Synthesized brief via " + model);
        return parsed;
      }
    } catch (err) {
      console.error("[Abhaya PDF] " + model + " synthesis error:", err.message);
    }
  }

  return null;
}

function buildLocalFallbackBrief(conversation, citedClauses) {
  const safeClauses = Array.isArray(citedClauses)
    ? citedClauses.filter((c) => c && (c.actName || c.title))
    : [];

  const pairs = [];
  for (let i = 0; i < conversation.length; i++) {
    if (conversation[i].role !== "user") continue;
    const u = conversation[i].content;
    const next = conversation[i + 1];
    const a = next && next.role === "assistant" ? next.content : "";

    if (isGreetingOrSmallTalk(u)) continue;
    if (a && isOffTopicAssistant(a)) continue;
    pairs.push({ user: u, assistant: a });
  }

  if (pairs.length === 0 && safeClauses.length === 0) {
    return { hasRelevantTopic: false };
  }

  const substantivePair =
    pairs.find(
      (p) =>
        p.user.length > 18 &&
        !/^(draft|write|prepare|generate|back to|what documents|what evidence|explain|tell me more)/i.test(
          p.user
        )
    ) || pairs[0];

  const draftPair = [...pairs]
    .reverse()
    .find((p) =>
      /(subject:|dear sir\/madam|formal complaint|to:\s*\[?internal)/i.test(p.assistant)
    );

  const latestPair = [...pairs].reverse().find((p) => p.assistant);

  const summaryText = substantivePair
    ? "The applicant sought guidance regarding the following matter: " + substantivePair.user
    : "The applicant sought guidance on women's legal rights and applicable protections in India.";

  return {
    hasRelevantTopic: true,
    situationSummary: summaryText,
    keyRightsAndLaws: safeClauses,
    actionPlan: [],
    documentsToCollect: [],
    rawGuidanceFallback: latestPair ? latestPair.assistant : "",
    formalDraft: draftPair && draftPair !== latestPair ? draftPair.assistant : ""
  };
}

function getSelectedHelplines(contextText = "") {
  const all = Array.isArray(rawHelplines)
    ? rawHelplines
    : [...(rawHelplines.pinned || []), ...(rawHelplines.all || rawHelplines.contextual || [])];

  const normalize = (h) => ({
    number: String(h.number || ""),
    label: h.label || h.name || h.title || "Helpline",
    hours: h.hours || h.availability || h.notes || "Toll-Free"
  });

  const base =
    all.length > 0 ? all.map(normalize).filter((h) => h.number) : DEFAULT_HELPLINES;

  const pickByNumber = (nums) => {
    const out = [];
    nums.forEach((n) => {
      const found =
        base.find((h) => h.number === n) ||
        DEFAULT_HELPLINES.find((h) => h.number === n) ||
        (n === "1930" ? CYBER_HELPLINE : null);
      if (found && !out.some((x) => x.number === found.number)) {
        out.push(found);
      }
    });
    return out;
  };

  const want = ["112", "181", "15100"];
  if (/(cyber|online|blackmail|morphed|stalk|photo|1930|phish|hack)/i.test(contextText)) {
    want.push("1930");
  }
  return pickByNumber(want);
}

function ensureSpace(doc, neededHeight) {
  if (doc.y + neededHeight > BOTTOM_LIMIT) {
    doc.addPage();
    doc.x = MARGIN_X;
    doc.y = TOP_CONTENT_Y;
  }
}

function drawSectionHeading(doc, label) {
  ensureSpace(doc, 38);
  doc.moveDown(0.55);
  doc
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .fillColor(ACCENT)
    .text(cleanPdfText(label).toUpperCase(), MARGIN_X, doc.y, { width: CONTENT_W });
  const lineY = doc.y + 2;
  doc
    .strokeColor(BORDER)
    .lineWidth(0.75)
    .moveTo(MARGIN_X, lineY)
    .lineTo(MARGIN_X + CONTENT_W, lineY)
    .stroke();
  doc.y = lineY + 7;
}

function parseInlineSegments(text = "") {
  const cleaned = cleanPdfText(text);
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
  const segments = tokens.map((tok) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return { text: tok.slice(2, -2), font: "Helvetica-Bold" };
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return { text: tok.slice(1, -1), font: "Helvetica-Oblique" };
    }
    return { text: tok, font: "Helvetica" };
  });
  return segments.length ? segments : [{ text: "", font: "Helvetica" }];
}

function drawInlineText(
  doc,
  text,
  x,
  width,
  { fontSize = 9.5, color = TEXT, lineGap = 2.2, skipSpaceCheck = false } = {}
) {
  const segments = parseInlineSegments(text);
  const plainText = segments.map((s) => s.text).join("");
  if (!plainText.trim()) return;

  if (!skipSpaceCheck) {
    doc.font("Helvetica").fontSize(fontSize);
    const estHeight = doc.heightOfString(plainText, { width, lineGap }) + 12;
    ensureSpace(doc, estHeight);
  }

  const startY = doc.y;
  segments.forEach((seg, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === segments.length - 1;
    doc.font(seg.font).fontSize(fontSize).fillColor(color);
    if (isFirst) {
      doc.text(seg.text, x, startY, { width, lineGap, continued: !isLast });
    } else {
      doc.text(seg.text, { continued: !isLast });
    }
  });
}

function drawMarkdownBlock(doc, markdown = "") {
  const lines = String(markdown || "").split("\n");

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      doc.moveDown(0.32);
      continue;
    }

    if (/^#{2,4}\s+/.test(line)) {
      const headingText = line.replace(/^#{2,4}\s+/, "");
      ensureSpace(doc, 32);
      doc.moveDown(0.35);
      drawInlineText(doc, headingText, MARGIN_X, CONTENT_W, {
        fontSize: 10.2,
        color: TEXT,
        lineGap: 2,
        skipSpaceCheck: true
      });
      doc.moveDown(0.18);
      continue;
    }

    const orderedMatch = line.match(/^(\d+\.)\s+(.*)/);
    if (orderedMatch) {
      const marker = orderedMatch[1];
      const body = orderedMatch[2];
      const bodyW = CONTENT_W - 22;
      doc.font("Helvetica").fontSize(9.5);
      const estH = doc.heightOfString(cleanPdfText(body), { width: bodyW, lineGap: 2 }) + 12;
      ensureSpace(doc, estH);
      const rowY = doc.y;
      doc
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .fillColor(ACCENT)
        .text(marker, MARGIN_X + 3, rowY, { width: 18, lineBreak: false });
      doc.y = rowY;
      drawInlineText(doc, body, MARGIN_X + 22, bodyW, {
        fontSize: 9.5,
        color: TEXT,
        lineGap: 2,
        skipSpaceCheck: true
      });
      doc.moveDown(0.22);
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)/);
    if (bulletMatch) {
      const body = bulletMatch[1];
      const bodyW = CONTENT_W - 18;
      doc.font("Helvetica").fontSize(9.5);
      const estH = doc.heightOfString(cleanPdfText(body), { width: bodyW, lineGap: 2 }) + 12;
      ensureSpace(doc, estH);
      const rowY = doc.y;
      doc
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .fillColor(ACCENT)
        .text("-", MARGIN_X + 5, rowY, { width: 12, lineBreak: false });
      doc.y = rowY;
      drawInlineText(doc, body, MARGIN_X + 18, bodyW, {
        fontSize: 9.5,
        color: TEXT,
        lineGap: 2,
        skipSpaceCheck: true
      });
      doc.moveDown(0.2);
      continue;
    }

    drawInlineText(doc, line, MARGIN_X, CONTENT_W, {
      fontSize: 9.5,
      color: TEXT,
      lineGap: 2.3
    });
    doc.moveDown(0.2);
  }
}

function drawNumberedList(doc, items = []) {
  items.forEach((item, idx) => {
    const clean = cleanPdfText(item).trim();
    if (!clean) return;
    const bodyW = CONTENT_W - 22;
    doc.font("Helvetica").fontSize(9.5);
    const estH = doc.heightOfString(clean, { width: bodyW, lineGap: 2.1 }) + 12;
    ensureSpace(doc, estH);
    const rowY = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .fillColor(ACCENT)
      .text(String(idx + 1) + ".", MARGIN_X + 3, rowY, { width: 18, lineBreak: false });
    doc.y = rowY;
    drawInlineText(doc, clean, MARGIN_X + 22, bodyW, {
      fontSize: 9.5,
      color: TEXT,
      lineGap: 2.1,
      skipSpaceCheck: true
    });
    doc.moveDown(0.28);
  });
}

function drawChecklist(doc, items = []) {
  items.forEach((item) => {
    const clean = cleanPdfText(item).trim();
    if (!clean) return;
    const bodyW = CONTENT_W - 24;
    doc.font("Helvetica").fontSize(9.5);
    const estH = doc.heightOfString(clean, { width: bodyW, lineGap: 2 }) + 12;
    ensureSpace(doc, estH);
    const rowY = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(ACCENT)
      .text("[ ]", MARGIN_X + 3, rowY, { width: 20, lineBreak: false });
    doc.y = rowY;
    drawInlineText(doc, clean, MARGIN_X + 24, bodyW, {
      fontSize: 9.5,
      color: TEXT,
      lineGap: 2,
      skipSpaceCheck: true
    });
    doc.moveDown(0.24);
  });
}

function drawStatuteCard(doc, clause, idx) {
  const actName = cleanPdfText(clause.actName || clause.title || "Applicable Indian Statute");
  const section = cleanPdfText(clause.section || "");
  const summary = cleanPdfText(clause.summary || clause.description || "");
  const eligibility = cleanPdfText(clause.eligibility || "");

  const numberedTitle = String(idx + 1) + ". " + actName;
  const innerW = CONTENT_W - 22;

  doc.font("Helvetica-Bold").fontSize(10);
  let h = 16 + doc.heightOfString(numberedTitle, { width: innerW });
  if (section) {
    doc.font("Helvetica-Oblique").fontSize(8.8);
    h += doc.heightOfString(section, { width: innerW }) + 3;
  }
  if (summary) {
    doc.font("Helvetica").fontSize(9);
    h += doc.heightOfString(summary, { width: innerW, lineGap: 1.8 }) + 5;
  }
  if (eligibility) {
    doc.font("Helvetica").fontSize(8.8);
    h += doc.heightOfString("Eligibility: " + eligibility, { width: innerW, lineGap: 1.6 }) + 4;
  }
  h += 10;

  ensureSpace(doc, Math.min(h + 8, BOTTOM_LIMIT - TOP_CONTENT_Y));
  const cardY = doc.y;

  doc.save();
  doc.rect(MARGIN_X, cardY, CONTENT_W, h).fill(CARD_BG);
  doc.rect(MARGIN_X, cardY, 3.5, h).fill(ACCENT);
  doc.restore();

  doc.y = cardY + 8;
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(TEXT)
    .text(numberedTitle, MARGIN_X + 12, doc.y, { width: innerW });

  if (section) {
    doc
      .font("Helvetica-Oblique")
      .fontSize(8.8)
      .fillColor(ACCENT)
      .text(section, MARGIN_X + 12, doc.y + 1, { width: innerW });
  }
  if (summary) {
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(TEXT)
      .text(summary, MARGIN_X + 12, doc.y + 4, { width: innerW, lineGap: 1.8 });
  }
  if (eligibility) {
    doc
      .font("Helvetica-Bold")
      .fontSize(8.8)
      .fillColor(TEXT)
      .text("Eligibility: ", MARGIN_X + 12, doc.y + 4, { width: innerW, continued: true })
      .font("Helvetica")
      .text(eligibility, { lineGap: 1.6 });
  }

  doc.y = cardY + h + 9;
}

function drawHelplineBox(doc, helplines) {
  const innerW = CONTENT_W - 24;
  let boxH = 34;
  doc.font("Helvetica").fontSize(8.8);
  helplines.forEach((h) => {
    const line = h.number + " -- " + h.label + " (" + h.hours + ")";
    boxH += doc.heightOfString(line, { width: innerW, lineGap: 1.5 }) + 4;
  });
  boxH += 14;

  ensureSpace(doc, boxH + 14);
  doc.moveDown(0.6);
  const boxY = doc.y;

  doc.save();
  doc
    .roundedRect(MARGIN_X, boxY, CONTENT_W, boxH, 5)
    .fillAndStroke(ACCENT_SOFT, ACCENT);
  doc.restore();

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(ACCENT)
    .text("VERIFIED TOLL-FREE HELPLINES (INDIA)", MARGIN_X + 12, boxY + 11, {
      width: innerW
    });

  let rowY = doc.y + 5;
  helplines.forEach((h) => {
    const rest = cleanPdfText(" -- " + h.label + " (" + h.hours + ")");
    doc
      .font("Helvetica-Bold")
      .fontSize(8.8)
      .fillColor(TEXT)
      .text(h.number, MARGIN_X + 12, rowY, { width: innerW, continued: true })
      .font("Helvetica")
      .text(rest, { lineGap: 1.5 });
    rowY = doc.y + 3.5;
  });

  doc.y = boxY + boxH + 10;
}

async function handlePdf(req, res) {
  try {
    const {
      userProfile = {},
      incidentSummary = "",
      assistantGuidance = "",
      citedClauses = [],
      messages = []
    } = req.body || {};

    const conversation = normalizeMessages(messages, incidentSummary, assistantGuidance);

    // Synthesize a clean, formal Action Brief from the whole conversation using Gemini
    let brief = await synthesizeBriefWithGemini(conversation, citedClauses, userProfile);
    if (!brief) {
      brief = buildLocalFallbackBrief(conversation, citedClauses);
    }

    if (!brief || brief.hasRelevantTopic === false) {
      return res.status(400).json({
        error:
          "No legal rights, safety, or welfare topic found in this chat yet. Describe your issue first to generate an Action Brief."
      });
    }

    const summaryText = cleanPdfText(brief.situationSummary || "").trim();
    const laws =
      Array.isArray(brief.keyRightsAndLaws) && brief.keyRightsAndLaws.length > 0
        ? brief.keyRightsAndLaws.filter((c) => c && (c.actName || c.title))
        : (Array.isArray(citedClauses) ? citedClauses : []).filter(
            (c) => c && (c.actName || c.title)
          );
    const actionSteps = Array.isArray(brief.actionPlan)
      ? brief.actionPlan.filter((s) => typeof s === "string" && s.trim())
      : [];
    const checklist = Array.isArray(brief.documentsToCollect)
      ? brief.documentsToCollect.filter((s) => typeof s === "string" && s.trim())
      : [];
    const formalDraft = cleanPdfText(brief.formalDraft || "").trim();
    const rawFallback = cleanPdfText(brief.rawGuidanceFallback || "").trim();

    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 44, bottom: 52, left: MARGIN_X, right: MARGIN_X },
      bufferPages: true,
      info: {
        Title: "Abhaya Legal Rights & Action Brief",
        Author: "Abhaya AI Copilot"
      }
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="abhaya-action-brief.pdf"');
    doc.pipe(res);

    // Header Banner
    doc.save();
    doc.rect(0, 0, PAGE_W, 82).fill(ACCENT);
    doc.restore();

    doc
      .font("Helvetica-Bold")
      .fontSize(22)
      .fillColor("#ffffff")
      .text("ABHAYA", MARGIN_X, 24, { lineBreak: false });
    doc
      .font("Helvetica")
      .fontSize(10.5)
      .fillColor("#f9eaee")
      .text("Women's Legal Rights, Safety & Welfare Action Brief (India)", MARGIN_X, 51, {
        lineBreak: false
      });
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor("#f9eaee")
      .text("CONFIDENTIAL", PAGE_W - MARGIN_X - 90, 30, {
        width: 90,
        align: "right",
        lineBreak: false
      });

    // Title & Metadata
    doc.x = MARGIN_X;
    doc.y = 100;
    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor(TEXT)
      .text("Abhaya -- Legal Rights & Action Brief", MARGIN_X, doc.y);

    const dateStr = new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
    const profileBits = [
      userProfile.areaType,
      userProfile.workRole ? userProfile.workRole.replace(/_/g, " ") : "",
      userProfile.ageGroup ? userProfile.ageGroup.replace(/_/g, "-") : ""
    ]
      .filter(Boolean)
      .join(" | ");

    doc
      .font("Helvetica")
      .fontSize(8.8)
      .fillColor(MUTED)
      .text("Generated: " + dateStr + "  |  Prepared for: Applicant (Confidential)", MARGIN_X, doc.y + 3)
      .text(
        "Profile: " +
          (profileBits || "General") +
          "  |  Workspace Language: " +
          (userProfile.language || "English"),
        MARGIN_X,
        doc.y + 1
      );

    // Sequential section numbering (never skips)
    let sectionNo = 0;
    const nextTitle = (title) => String(++sectionNo) + ". " + title;

    if (summaryText) {
      drawSectionHeading(doc, nextTitle("Situation Summary"));
      drawInlineText(doc, summaryText, MARGIN_X, CONTENT_W, {
        fontSize: 9.5,
        color: TEXT,
        lineGap: 2.3
      });
    }

    if (laws.length > 0) {
      drawSectionHeading(doc, nextTitle("Applicable Indian Statutes & Schemes"));
      laws.forEach((c, idx) => drawStatuteCard(doc, c, idx));
    }

    if (actionSteps.length > 0) {
      drawSectionHeading(doc, nextTitle("Recommended Action Plan"));
      drawNumberedList(doc, actionSteps);
    } else if (rawFallback) {
      drawSectionHeading(doc, nextTitle("Guided Next Steps & Action Plan"));
      drawMarkdownBlock(doc, rawFallback);
    }

    if (checklist.length > 0) {
      drawSectionHeading(doc, nextTitle("Documents & Evidence Checklist"));
      drawChecklist(doc, checklist);
    }

    if (formalDraft) {
      drawSectionHeading(doc, nextTitle("Formal Complaint / Escalation Draft"));
      drawMarkdownBlock(doc, formalDraft);
    }

    const clauseText = laws.map((c) => (c.actName || "") + " " + (c.summary || "")).join(" ");
    const combinedContext = [summaryText, actionSteps.join(" "), formalDraft, clauseText].join(" ");
    drawHelplineBox(doc, getSelectedHelplines(combinedContext));

    // Footers & page numbers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      doc
        .strokeColor(BORDER)
        .lineWidth(0.5)
        .moveTo(MARGIN_X, PAGE_H - 36)
        .lineTo(MARGIN_X + CONTENT_W, PAGE_H - 36)
        .stroke();

      const pageLabel = "Page " + String(i + 1) + " of " + String(range.count);

      doc
        .font("Helvetica")
        .fontSize(7.8)
        .fillColor(MUTED)
        .text(
          "Informational draft by Abhaya -- not formal legal representation. Free legal aid: NALSA 15100.",
          MARGIN_X,
          PAGE_H - 28,
          { width: CONTENT_W - 70, lineBreak: false }
        )
        .text(pageLabel, PAGE_W - MARGIN_X - 65, PAGE_H - 28, {
          width: 65,
          align: "right",
          lineBreak: false
        });

      doc.page.margins.bottom = oldBottom;
    }

    doc.end();
  } catch (err) {
    console.error("PDF generation error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Could not generate the PDF Action Brief." });
    }
  }
}

router.post("/", handlePdf);
router.post("/pdf", handlePdf);

export default router;