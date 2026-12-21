import fs from "fs";

const rawKb = JSON.parse(
  fs.readFileSync(new URL("../data/knowledgeBase.json", import.meta.url), "utf8")
);
const KB = Array.isArray(rawKb)
  ? rawKb
  : rawKb.clauses || rawKb.laws || rawKb.items || [];

const rawHelplines = JSON.parse(
  fs.readFileSync(new URL("../data/helplines.json", import.meta.url), "utf8")
);

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "am", "be", "to", "of", "in",
  "on", "at", "for", "with", "from", "by", "about", "as", "into", "like", "how",
  "what", "when", "where", "why", "who", "which", "can", "could", "would",
  "should", "do", "does", "did", "i", "me", "my", "you", "your", "we", "our",
  "they", "this", "that", "these", "those", "it", "its", "available", "make",
  "tell", "give", "please", "want", "need", "know", "get", "have", "has", "had",
  "male", "female", "man", "men", "woman", "women", "actually", "office"
]);

const DOMAIN_HINTS = [
  "posh", "harass", "harassment", "workplace", "boss", "colleague", "domestic",
  "violence", "husband", "in-laws", "dowry", "dahej", "abuse", "beating",
  "marpeet", "gharelu", "hinsa", "maternity", "pregnant", "pregnancy", "leave",
  "salary", "wage", "wages", "pay", "equal", "cyber", "stalking", "blackmail",
  "morphed", "photo", "online", "troll", "doxx", "scheme", "yojana", "mudra",
  "loan", "shg", "lakhpati", "legal", "lawyer", "advocate", "police", "fir",
  "complaint", "court", "divorce", "alimony", "maintenance", "custody",
  "property", "inheritance", "rape", "assault", "molest", "safety", "helpline",
  "ncw", "nalsa", "rights", "mahila", "kanoon", "shoshan", "naukri", "vetan",
  "shadi", "talaq", "protection", "order", "remuneration"
];

function escapeRegex(str = "") {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWholePhrase(text = "", phrase = "") {
  const clean = phrase.trim().toLowerCase();
  if (!clean) return false;
  if (/^[a-z0-9\s-]+$/i.test(clean)) {
    return new RegExp(`(?<![a-z0-9])${escapeRegex(clean)}(?![a-z0-9])`, "i").test(text);
  }
  return text.includes(clean);
}

function tokenize(text = "") {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function detectIntent(message = "") {
  const m = message.trim().toLowerCase();

  if (/^(hi|hello|hey|namaste|namaskar|hii+|good\s*(morning|afternoon|evening))(\s+abhaya)?[\s!?.]*$/i.test(m)) {
    return "greeting";
  }

  if (
    /(available in|support|speak|talk in|reply in|translate|change language|languages)/i.test(m) &&
    /(hindi|hinglish|bengali|tamil|telugu|marathi|gujarati|kannada|malayalam|punjabi|odia|urdu|english|language|bhasha)/i.test(m)
  ) {
    return "language_check";
  }

  if (/(who are you|what can you do|how do you work|help me understand this app)/i.test(m)) {
    return "meta";
  }

  if (/(draft|write|prepare|generate).*(complaint|email|letter|application|notice|fir|report)/i.test(m)) {
    return "draft_request";
  }

  if (/^(yes|yeah|ok|okay|sure|tell me more|more details|explain simply|simpler|what next|next steps|who do i call|documents needed)/i.test(m)) {
    return "followup";
  }

  return "query";
}

export function retrieveRelevantClauses(query = "", userProfile = {}) {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const lowerQuery = query.toLowerCase();
  const hasDomainSignal = DOMAIN_HINTS.some((h) => hasWholePhrase(lowerQuery, h));
  if (!hasDomainSignal) return [];

  const scored = KB.map((clause) => {
    let score = 0;
    const keywords = (clause.keywords || clause.tags || []).map((k) =>
      String(k).toLowerCase().trim()
    );
    const titleText = `${clause.actName || clause.title || ""} ${clause.section || ""}`.toLowerCase();

    for (const kw of keywords) {
      if (kw.length > 2 && !STOPWORDS.has(kw) && hasWholePhrase(lowerQuery, kw)) {
        score += 5;
      }
    }

    for (const tok of tokens) {
      if (keywords.some((k) => k === tok)) score += 4;
      if (hasWholePhrase(titleText, tok)) score += 3;
    }

    if (score > 0 && userProfile.topic && clause.topic === userProfile.topic) {
      score += 1;
    }

    return { clause, score };
  });

  return scored
    .filter((item) => item.score >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.clause);
}

export function getHelplinesForTopic(clauses = [], query = "") {
  const all = Array.isArray(rawHelplines)
    ? rawHelplines
    : [...(rawHelplines.pinned || []), ...(rawHelplines.all || rawHelplines.contextual || [])];
  const lower = query.toLowerCase();

  if (/(cyber|online|blackmail|photo|stalk|account)/i.test(lower)) {
    return all.filter((h) => ["1930", "181", "112"].includes(String(h.number)));
  }
  if (/(legal aid|lawyer|advocate|free lawyer)/i.test(lower)) {
    return all.filter((h) => ["15100", "181", "112"].includes(String(h.number)));
  }
  return all.slice(0, 3);
}

export function getAllHelplines() {
  return rawHelplines;
}

export function getPinnedHelplines() {
  return Array.isArray(rawHelplines) ? rawHelplines.slice(0, 3) : rawHelplines.pinned || [];
}

export function getKnowledgeBase() {
  return KB;
}

export {
  retrieveRelevantClauses as retrieveClauses,
  getHelplinesForTopic as recommendHelplines
};