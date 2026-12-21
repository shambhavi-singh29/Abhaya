import express from "express";
import {
  detectIntent,
  retrieveRelevantClauses,
  getHelplinesForTopic
} from "../utils/rag.js";
import { generateAbhayaReply } from "../utils/openai.js";

const router = express.Router();

const threads = new Map();

function getOrCreateThread(threadId) {
  if (!threads.has(threadId)) {
    threads.set(threadId, {
      threadId,
      title: "New Conversation",
      messages: [],
      citedClauses: [],
      updatedAt: new Date().toISOString()
    });
  }
  return threads.get(threadId);
}

function listThreads(req, res) {
  const list = [...threads.values()]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map((t) => ({
      threadId: t.threadId,
      title: t.title,
      messageCount: t.messages.length,
      updatedAt: t.updatedAt
    }));
  res.json({ threads: list });
}

function getThread(req, res) {
  const thread = threads.get(req.params.threadId);
  if (!thread) {
    return res.json({
      threadId: req.params.threadId,
      title: "New Conversation",
      messages: [],
      citedClauses: []
    });
  }
  res.json(thread);
}

function deleteThread(req, res) {
  threads.delete(req.params.threadId);
  res.json({ deleted: true });
}

async function handleChat(req, res) {
  try {
    const {
      threadId = `thread-${Date.now()}`,
      message = "",
      userProfile = {}
    } = req.body || {};

    const trimmed = message.trim();
    if (!trimmed) {
      return res.status(400).json({ error: "Message is required." });
    }

    const thread = getOrCreateThread(threadId);
    const intent = detectIntent(trimmed);

    let matchedClauses = [];
    if (!["greeting", "language_check", "meta"].includes(intent)) {
      matchedClauses = retrieveRelevantClauses(trimmed, userProfile);
    }

    const fallbackClauses =
      matchedClauses.length > 0
        ? matchedClauses
        : ["followup", "draft_request"].includes(intent)
        ? thread.citedClauses
        : [];

    const { reply, suggestedPrompts, mode, llmCitedClauses } = await generateAbhayaReply({
      message: trimmed,
      history: thread.messages,
      userProfile,
      matchedClauses: fallbackClauses,
      previousClauses: thread.citedClauses,
      intent
    });

    // Prefer Gemini's actual cited laws when available; otherwise use fixed RAG results
    const finalClauses = llmCitedClauses !== null ? llmCitedClauses : fallbackClauses;

    if (thread.messages.length === 0) {
      thread.title = trimmed.length > 42 ? `${trimmed.slice(0, 42)}...` : trimmed;
    }

    thread.messages.push({ role: "user", content: trimmed });
    thread.messages.push({ role: "assistant", content: reply });
    thread.citedClauses = finalClauses;
    thread.updatedAt = new Date().toISOString();

    res.json({
      threadId: thread.threadId,
      title: thread.title,
      reply,
      citedClauses: finalClauses,
      suggestedPrompts,
      helplines: finalClauses.length > 0 ? getHelplinesForTopic(finalClauses, trimmed) : [],
      mode
    });
  } catch (err) {
    console.error("Chat route error:", err);
    res.status(500).json({ error: "Something went wrong generating a response." });
  }
}

router.post("/", handleChat);
router.post("/chat", handleChat);

router.get("/threads", listThreads);
router.get("/chat/threads", listThreads);

router.get("/threads/:threadId", getThread);
router.get("/chat/threads/:threadId", getThread);

router.delete("/threads/:threadId", deleteThread);
router.delete("/chat/threads/:threadId", deleteThread);

export default router;