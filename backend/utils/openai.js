const SUPPORTED_LANGUAGES = [
  "English", "Hindi", "Hinglish", "Bengali", "Tamil", "Telugu",
  "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Odia"
];

function buildSystemPrompt(userProfile, matchedClauses) {
  const lang = userProfile?.language || "English";
  const clauseContext =
    matchedClauses.length > 0
      ? matchedClauses
          .map(
            (c, i) =>
              `[${i + 1}] ${c.actName || c.title} (${c.section || "Relevant Provision"})\nSummary: ${c.summary || c.description || ""}\nEligibility: ${c.eligibility || "Applicable women in India"}\nSteps: ${(c.actionSteps || c.steps || []).join(" | ")}`
          )
          .join("\n\n")
      : "NO_STATUTES_MATCHED";

  return `You are Abhaya, a warm, empathetic, interactive AI legal rights, safety, and welfare copilot built specifically for women in India.

USER PROFILE:
- Preferred Language: ${lang}
- Area: ${userProfile?.areaType || "urban"} | Age: ${userProfile?.ageGroup || "26_45"} | Role: ${userProfile?.workRole || "general"}

CONVERSATION RULES:
1. Be genuinely conversational like ChatGPT or Gemini — listen closely, respond directly to what the user just asked, and end with 1 short, natural follow-up question when helpful.
2. LANGUAGE: Reply strictly in ${lang} unless the user explicitly writes in or requests another language right now. If asked whether Hindi or other Indian languages are supported, confirm yes — Abhaya supports ${SUPPORTED_LANGUAGES.join(", ")} via the language dropdown at the top.
3. STRICT DOMAIN GUARDRAIL: If the user asks something completely unrelated to women's rights, legal help, safety, workplace issues, family/property law, cyber safety, health/maternity rights, or welfare schemes (e.g., cooking recipes like pancakes, sports, movies, coding homework, trivia), do NOT invent legal advice or cite any laws. Politely say you're specialized in women's legal rights, safety, and welfare schemes in India, and invite them to ask about those topics.
4. LEGAL ACCURACY & GROUNDING: Only cite Indian statutes/schemes when directly relevant to the user's current question, and distinguish enacted laws from proposed policies or company initiatives (e.g., do not confuse general workplace sanitation or proposed menstrual-leave discussions with the Maternity Benefit Act). Note the verified reference context below if applicable:
${clauseContext}
5. FORMATTING: Use clean Markdown (short paragraphs, **bold** key rights, concise numbered steps).
6. STRUCTURED CITATION TAG (REQUIRED): At the very end of your reply, on its own final line, append exactly one tag containing a valid JSON array of ONLY the specific Indian Acts, Codes, or Government Schemes that you actually cited in this reply:
<cited>[{"actName":"Exact Act or Scheme Name","section":"Relevant Section or Provision","summary":"One plain-English sentence on how it applies"}]</cited>
Rules for <cited>:
- Use <cited>[]</cited> for greetings, off-topic redirects (like pancakes), or general health education where no specific law applies.
- NEVER include unrelated laws (e.g., never cite Dowry/BNS laws on an equal-pay question).
- Output raw valid JSON inside <cited>...</cited> with no backticks.`;
}

function parseCitedLaws(rawText = "") {
  const match = rawText.match(/<cited>([\s\S]*?)<\/cited>/i);
  if (!match) {
    return { reply: rawText.trim(), llmCitedClauses: null };
  }

  const cleanReply = rawText.replace(/<cited>[\s\S]*?<\/cited>/gi, "").trim();

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed)) {
      return { reply: cleanReply, llmCitedClauses: null };
    }
    const normalized = parsed
      .filter((item) => item && typeof item.actName === "string" && item.actName.trim())
      .slice(0, 4)
      .map((item, idx) => ({
        id: `llm-cited-${idx}`,
        actName: item.actName.trim(),
        section: typeof item.section === "string" ? item.section.trim() : "",
        summary: typeof item.summary === "string" ? item.summary.trim() : "",
        actionSteps: []
      }));
    return { reply: cleanReply, llmCitedClauses: normalized };
  } catch {
    return { reply: cleanReply, llmCitedClauses: null };
  }
}

async function callGeminiDirect({ apiKey, systemPrompt, history, message }) {
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"];

  const contents = [
    ...history.slice(-10).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }]
    })),
    {
      role: "user",
      parts: [{ text: message }]
    }
  ];

  for (const model of models) {
    try {
      console.log(`[Abhaya AI] Trying ${model}...`);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        console.error(`[Abhaya AI] ${model} failed (${res.status}):`, data?.error?.message || res.statusText);
        continue;
      }

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const rawReply = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("")
        .trim();

      if (rawReply) {
        const { reply, llmCitedClauses } = parseCitedLaws(rawReply);
        console.log(`[Abhaya AI] ✓ Replied via ${model}`);
        return { reply, llmCitedClauses, mode: `gemini:${model}` };
      }
    } catch (err) {
      console.error(`[Abhaya AI] ${model} error:`, err.name === "TimeoutError" ? "Timed out after 10s" : err.message);
    }
  }

  return null;
}

function buildInteractiveFallback({ message, userProfile, matchedClauses, intent, previousClauses }) {
  const lang = (userProfile?.language || "English").toLowerCase();
  const isHindi = lang === "hindi";
  const isHinglish = lang === "hinglish";
  const isGreeting =
    intent === "greeting" ||
    /^(hi|hello|hey|namaste|namaskar|hii+)(\s+abhaya)?[\s!?.]*$/i.test(message.trim());

  if (isGreeting) {
    return {
      reply: isHindi
        ? "नमस्ते! मैं **अभया** हूँ — भारत में महिलाओं के कानूनी अधिकारों, कार्यस्थल सुरक्षा, घरेलू सहायता और सरकारी योजनाओं के लिए आपकी AI सहयोगी।\n\nआज मैं आपकी किस तरह मदद कर सकती हूँ?"
        : isHinglish
        ? "Namaste! Main **Abhaya** hoon — India mein women's legal rights, workplace safety, domestic protection aur government schemes ke liye aapki AI companion.\n\nAaj aap kis baare mein baat karna chahti hain?"
        : "Hello! I'm **Abhaya**, your AI copilot for Indian women's legal rights, workplace safety, domestic protection, cyber safety, and welfare schemes.\n\nTell me what's on your mind — how can I support you today?",
      suggestedPrompts: [
        "Explain my rights under the POSH Act",
        "What schemes or loans can women apply for?",
        "How do I report online harassment?"
      ]
    };
  }

  if (intent === "language_check") {
    return {
      reply:
        isHindi || /hindi/i.test(message)
          ? "जी हाँ! **अभया हिंदी और 11 अन्य भारतीय भाषाओं** में उपलब्ध है (English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia)।\n\nऊपर दिए गए **Language dropdown** से आप कभी भी भाषा बदल सकती हैं। बताइए, आज आपको किस विषय पर मदद चाहिए?"
          : `Yes! Abhaya supports **12 Indian languages**: ${SUPPORTED_LANGUAGES.join(", ")}.\n\nUse the **Language dropdown** at the top of the workspace anytime to switch instantly. What legal right, safety issue, or welfare scheme would you like to discuss?`,
      suggestedPrompts: [
        "मेरा कार्यस्थल उत्पीड़न अधिकार क्या है?",
        "घरेलू हिंसा से सुरक्षा के कानून बताएं",
        "महिलाओं के लिए सरकारी योजनाएं"
      ]
    };
  }

  if (intent === "draft_request") {
    const active = matchedClauses.length ? matchedClauses : previousClauses;
    const primary = active[0];
    const actTitle = primary
      ? `${primary.actName || primary.title} (${primary.section || ""})`
      : "applicable Indian legal protections";
    return {
      reply:
        `Here is a structured draft you can customize right away (grounded in **${actTitle}**):\n\n` +
        `**Subject:** Formal Complaint / Grievance Submission\n` +
        `**To:** [Internal Committee / HR Head / Protection Officer / SHO]\n` +
        `**Date:** ${new Date().toLocaleDateString("en-IN")}\n\n` +
        `Dear Sir/Madam,\n\n` +
        `I am writing to formally place on record an incident that occurred on **[Date & Time]** at **[Location/Platform]**. Specifically: **[briefly describe what happened in 2–3 factual sentences]**.\n\n` +
        `I have preserved supporting evidence (messages, emails, call logs, and witness details) and request immediate inquiry and protective action under **${actTitle}**.\n\n` +
        `Sincerely,\n**[Your Name & Contact Details]**\n\n` +
        `Share the key dates or details if you'd like me to tailor this further, or click **PDF Brief** at the top to download it.`,
      suggestedPrompts: [
        "What evidence should I attach?",
        "Who should I submit this to?",
        "Show emergency helplines"
      ]
    };
  }

  const activeClauses = matchedClauses.length
    ? matchedClauses
    : intent === "followup"
    ? previousClauses
    : [];

  if (activeClauses.length === 0) {
    return {
      reply: isHindi
        ? "मैं इसमें मदद नहीं कर सकती — **अभया** विशेष रूप से भारत में महिलाओं के कानूनी अधिकारों, कार्यस्थल/घरेलू सुरक्षा, साइबर हेल्प और सरकारी योजनाओं के लिए बनी है।\n\nअगर आपको इनमें से किसी विषय पर मदद चाहिए, तो बेझिझक पूछें!"
        : "I can't help with that topic — I'm **Abhaya**, built specifically for **Indian women's legal rights, workplace & home safety, cyber protection, and welfare schemes**.\n\nIf you have a question about any of those, tell me what's going on and we'll walk through your options step by step.",
      suggestedPrompts: [
        "Rights against workplace harassment (POSH)",
        "Domestic violence protection & residence rights",
        "Women's livelihood & Mudra loan schemes"
      ]
    };
  }

  const top = activeClauses[0];
  const steps = top.actionSteps || top.steps || [];
  const stepLines = steps.length
    ? "\n\n**Practical next steps:**\n" + steps.map((s, i) => `${i + 1}. ${s}`).join("\n")
    : "";

  return {
    reply:
      `Based on what you shared, the key protection here is **${top.actName || top.title}**${top.section ? ` — *${top.section}*` : ""}.\n\n` +
      `${top.summary || top.description || ""}` +
      `${top.eligibility ? `\n\n**Who qualifies:** ${top.eligibility}` : ""}` +
      `${stepLines}\n\n` +
      `Would you like me to **draft a formal complaint/email** for this, or walk through what evidence to save first?`,
    suggestedPrompts: [
      "Draft a formal complaint for this",
      "What evidence or documents do I need?",
      "Explain this in simpler words"
    ]
  };
}

export async function generateAbhayaReply({
  message,
  history = [],
  userProfile = {},
  matchedClauses = [],
  previousClauses = [],
  intent = "query"
}) {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    const systemPrompt = buildSystemPrompt(userProfile, matchedClauses);
    const result = await callGeminiDirect({
      apiKey: geminiKey,
      systemPrompt,
      history,
      message
    });

    if (result?.reply) {
      const hasLaws = Array.isArray(result.llmCitedClauses) && result.llmCitedClauses.length > 0;
      const suggestedPrompts = hasLaws
        ? [
            "Draft a formal complaint or email for this",
            "What documents or evidence should I collect?",
            "Explain this in simpler everyday language"
          ]
        : [
            "Workplace harassment rights (POSH Act)",
            "Domestic safety & protection orders",
            "Government schemes & free legal aid"
          ];
      return {
        reply: result.reply,
        suggestedPrompts,
        mode: result.mode,
        llmCitedClauses: result.llmCitedClauses
      };
    }
  } else {
    console.warn("[Abhaya AI] GEMINI_API_KEY not found in backend/.env — using smart-local mode.");
  }

  const fallback = buildInteractiveFallback({
    message,
    userProfile,
    matchedClauses,
    previousClauses,
    intent
  });

  return { ...fallback, mode: "smart-local", llmCitedClauses: null };
}

export { generateAbhayaReply as generateReply };