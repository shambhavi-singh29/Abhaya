import { useEffect, useRef, useState } from "react";
import { Download, Mic, Plus, RotateCcw, Send, Trash2 } from "lucide-react";
import { LANGUAGES } from "./Onboarding";

const API = "http://localhost:8080/api";

const VOICE_LANG_MAP = {
  English: "en-IN",
  Hindi: "hi-IN",
  Hinglish: "hi-IN",
  Bengali: "bn-IN",
  Tamil: "ta-IN",
  Telugu: "te-IN",
  Marathi: "mr-IN",
  Gujarati: "gu-IN",
  Kannada: "kn-IN",
  Malayalam: "ml-IN",
  Punjabi: "pa-IN",
  Odia: "or-IN"
};

const STARTER_PROMPTS = [
  "What are my rights against workplace harassment under the POSH Act?",
  "Am I eligible for 26 weeks of paid maternity leave?",
  "Someone is threatening me with morphed photos online — what should I do?",
  "What government loans or schemes can women entrepreneurs apply for?"
];

function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessage({ content = "" }) {
  const lines = content.split("\n");
  const blocks = [];
  let listType = null;
  let listItems = [];

  const flushList = (key) => {
    if (!listItems.length) return;
    if (listType === "ol") {
      blocks.push(
        <ol key={`ol-${key}`}>
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${key}`}>
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith("### ") || line.startsWith("## ")) {
      flushList(idx);
      blocks.push(<h3 key={`h-${idx}`}>{renderInline(line.replace(/^#{2,3}\s+/, ""))}</h3>);
      return;
    }

    if (line.startsWith("#### ")) {
      flushList(idx);
      blocks.push(<h4 key={`h4-${idx}`}>{renderInline(line.replace(/^####\s+/, ""))}</h4>);
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.*)/);
    if (orderedMatch) {
      if (listType && listType !== "ol") flushList(idx);
      listType = "ol";
      listItems.push(orderedMatch[1]);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)/);
    if (bulletMatch) {
      if (listType && listType !== "ul") flushList(idx);
      listType = "ul";
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(idx);
    blocks.push(<p key={`p-${idx}`}>{renderInline(line)}</p>);
  });

  flushList("end");
  return <>{blocks}</>;
}

export default function Workspace({
  threadId,
  profile,
  onChangeProfile,
  onNewChat,
  onSelectThread,
  onResetSetup
}) {
  const [threads, setThreads] = useState([]);
  const [messages, setMessages] = useState([]);
  const [clauses, setClauses] = useState([]);
  const [briefClauses, setBriefClauses] = useState([]);
  const [briefNotice, setBriefNotice] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [aiMode, setAiMode] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [recording, setRecording] = useState(false);
  const bottomRef = useRef(null);

  const fetchThreads = async () => {
    try {
      const res = await fetch(`${API}/chat/threads`);
      const data = await res.json();
      setThreads(data.threads || []);
    } catch {
      // ignore if backend is restarting
    }
  };

  useEffect(() => {
    fetchThreads();
  }, []);

  useEffect(() => {
    let ignore = false;
    setBriefNotice("");
    async function loadThread() {
      try {
        const res = await fetch(`${API}/chat/threads/${threadId}`);
        const data = await res.json();
        if (!ignore) {
          const loadedClauses = data.citedClauses || [];
          setMessages(data.messages || []);
          setClauses(loadedClauses);
          setBriefClauses(loadedClauses);
          setSuggestions([]);
        }
      } catch {
        if (!ignore) {
          setMessages([]);
          setClauses([]);
          setBriefClauses([]);
        }
      }
    }
    loadThread();
    return () => {
      ignore = true;
    };
  }, [threadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    setBriefNotice("");
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setSuggestions([]);
    setLoading(true);

    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId,
          message: trimmed,
          userProfile: profile
        })
      });
      const data = await res.json();
      const nextClauses = Array.isArray(data.citedClauses) ? data.citedClauses : [];

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || data.error || "No response received."
        }
      ]);
      // Right panel stays strictly synced to the latest message
      setClauses(nextClauses);
      // Preserve last valid cited laws so PDF Brief skips off-topic detours
      if (nextClauses.length > 0) setBriefClauses(nextClauses);
      setSuggestions(Array.isArray(data.suggestedPrompts) ? data.suggestedPrompts : []);
      if (data.mode) setAiMode(data.mode);
      fetchThreads();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Could not reach the backend at http://localhost:8080. Make sure the backend terminal is running."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteThread = async (e, id) => {
    e.stopPropagation();
    try {
      await fetch(`${API}/chat/threads/${id}`, { method: "DELETE" });
      setThreads((prev) => prev.filter((t) => t.threadId !== id));
      if (id === threadId) onNewChat();
    } catch {
      // ignore
    }
  };

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("Voice input works best in Chrome or Edge.");
      return;
    }
    const rec = new SR();
    rec.lang = VOICE_LANG_MAP[profile.language] || "en-IN";
    setRecording(true);
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setRecording(false);
      sendMessage(transcript);
    };
    rec.onerror = () => setRecording(false);
    rec.onend = () => setRecording(false);
    rec.start();
  };

  const downloadPdf = async () => {
    if (messages.length === 0 || downloadingPdf) return;
    setBriefNotice("");
    setDownloadingPdf(true);

    try {
      const res = await fetch(`${API}/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile: profile,
          messages,
          citedClauses: briefClauses
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setBriefNotice(
          errData.error ||
            "Ask a legal, safety, or welfare question first before exporting an Action Brief."
        );
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "abhaya-action-brief.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setBriefNotice("Could not generate the PDF Brief. Check that the backend is running.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const badgeLabel = aiMode.startsWith("gemini")
    ? "Gemini Live"
    : aiMode.startsWith("groq")
    ? "Groq Live"
    : aiMode.startsWith("openai")
    ? "OpenAI Live"
    : "Interactive AI";

  return (
    <div className="chat-layout">
      {/* Left Sidebar: Chat History */}
      <aside className="sidebar">
        <button type="button" className="btn-primary new-chat-btn" onClick={onNewChat}>
          <Plus size={16} /> New Chat
        </button>

        <div className="sidebar-label">Recent Conversations</div>
        <div className="thread-list">
          {threads.length === 0 ? (
            <div style={{ fontSize: 12.5, color: "var(--muted)", padding: "4px 6px" }}>
              Your conversations appear here.
            </div>
          ) : (
            threads.map((t) => (
              <div
                key={t.threadId}
                role="button"
                tabIndex={0}
                className={`thread-item ${t.threadId === threadId ? "active" : ""}`}
                onClick={() => onSelectThread(t.threadId)}
                onKeyDown={(e) => e.key === "Enter" && onSelectThread(t.threadId)}
              >
                <span className="thread-title">{t.title}</span>
                <button
                  type="button"
                  className="thread-delete"
                  aria-label="Delete chat"
                  onClick={(e) => handleDeleteThread(e, t.threadId)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Center: Interactive Chat Workspace */}
      <main className="chat-main">
        <div className="chat-topbar">
          <div className="brand-title">
            <span>Abhaya</span>
            <span className="mode-badge">{badgeLabel}</span>
          </div>

          <div className="topbar-controls">
            <select
              className="lang-select"
              aria-label="Select language"
              value={profile.language}
              onChange={(e) =>
                onChangeProfile({
                  ...profile,
                  language: e.target.value,
                  dialectLabel: e.target.value
                })
              }
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-secondary"
              onClick={downloadPdf}
              disabled={messages.length === 0 || downloadingPdf}
              style={{ opacity: messages.length === 0 || downloadingPdf ? 0.5 : 1 }}
            >
              <Download size={14} /> {downloadingPdf ? "Building..." : "PDF Brief"}
            </button>

            <button type="button" className="btn-secondary" onClick={onResetSetup}>
              <RotateCcw size={14} /> Profile
            </button>
          </div>
        </div>

        {briefNotice && (
          <div
            style={{
              background: "var(--accent-soft)",
              borderBottom: "1px solid var(--border)",
              color: "var(--accent)",
              fontSize: 13,
              padding: "8px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12
            }}
          >
            <span>{briefNotice}</span>
            <button
              type="button"
              onClick={() => setBriefNotice("")}
              style={{
                background: "none",
                border: "none",
                color: "var(--accent)",
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="messages-scroll">
          {messages.length === 0 ? (
            <div className="welcome-box">
              <h1>How can Abhaya support you today?</h1>
              <p>
                Ask naturally in <strong>{profile.language}</strong> (or switch between 12 Indian
                languages above) about workplace rights, domestic safety, cyber protection,
                maternity leave, or women&apos;s welfare schemes.
              </p>
              <div className="starter-grid">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="starter-card"
                    onClick={() => sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((m, i) => (
                <div key={i} className={`msg-row ${m.role}`}>
                  <div className="msg-bubble">
                    {m.role === "assistant" ? (
                      <FormattedMessage content={m.content} />
                    ) : (
                      m.content
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="msg-row assistant">
                  <div className="msg-bubble" style={{ color: "var(--muted)" }}>
                    Thinking...
                  </div>
                </div>
              )}

              {!loading && suggestions.length > 0 && (
                <div className="followup-chips">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="chip-btn"
                      onClick={() => sendMessage(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        <div className="composer-wrap">
          <form
            className="composer-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <button
              type="button"
              className={`icon-btn ${recording ? "recording" : ""}`}
              onClick={startVoice}
              title={`Speak in ${profile.language}`}
              aria-label="Voice input"
            >
              <Mic size={18} />
            </button>

            <input
              className="composer-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask Abhaya in ${profile.language}...`}
            />

            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !input.trim()}
              style={{ opacity: loading || !input.trim() ? 0.55 : 1 }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </main>

      {/* Right Panel: Cited Laws */}
      <aside className="laws-panel">
        <h3>Cited Laws &amp; Schemes</h3>
        {clauses.length === 0 ? (
          <p className="empty-laws">
            Relevant Indian Acts, sections, and welfare schemes will appear here automatically
            when you ask a legal or welfare question.
          </p>
        ) : (
          clauses.map((c, idx) => (
            <div key={c.id || idx} className="law-card">
              <strong>{c.actName || c.title}</strong>
              {c.section && <span>{c.section}</span>}
            </div>
          ))
        )}
      </aside>
    </div>
  );
}