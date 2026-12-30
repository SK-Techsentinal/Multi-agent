import { useState, useRef, useEffect, useCallback } from "react";
import { parseMarkdown } from "./markdown.js";
import { PROMPTS } from "./prompts.js";
import { sampleReply } from "./demo.js";

// Built with `--mode demo`: prewritten replies, no server and no model calls
const DEMO = import.meta.env.MODE === "demo";

// ── Option Set: AgentType ──────────────────────────────────────────────────
const AGENTS = {
  Developer: {
    id: "Developer",
    label: "Dev",
    fullLabel: "Developer",
    icon: "⟨/⟩",
    accent: "#4FC3F7",
    glow: "rgba(79,195,247,0.25)",
    border: "rgba(79,195,247,0.35)",
  },
  Legal: {
    id: "Legal",
    label: "Legal",
    fullLabel: "Legal",
    icon: "⚖",
    accent: "#CE93D8",
    glow: "rgba(206,147,216,0.25)",
    border: "rgba(206,147,216,0.35)",
  },
  Reporter: {
    id: "Reporter",
    label: "News",
    fullLabel: "Reporter",
    icon: "◎",
    accent: "#FFB74D",
    glow: "rgba(255,183,77,0.25)",
    border: "rgba(255,183,77,0.35)",
  },
  Security: {
    id: "Security",
    label: "Sec",
    fullLabel: "Security",
    icon: "⬡",
    accent: "#EF9A9A",
    glow: "rgba(239,154,154,0.25)",
    border: "rgba(239,154,154,0.35)",
  },
};

const AGENT_ORDER = ["Developer", "Legal", "Reporter", "Security"];

// ── Data Type: ChatMessage ─────────────────────────────────────────────────
function makeMessage(content, role, agentType) {
  return { content, role, agentType, timestamp: new Date() };
}

// ── Helpers ────────────────────────────────────────────────────────────────
function formatTime(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Copy button inside code blocks (one click handler for all of them)
function handleCodeCopy(e) {
  const btn = e.target.closest?.(".copy-code-btn");
  if (!btn) return;
  const code = btn.previousElementSibling?.textContent || "";
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = "Copy"), 1800);
  });
}

// ── API call (through our own server, which holds the key) ─────────────────
async function askAgent(agentId, messages, signal) {
  if (DEMO) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return sampleReply(messages.at(-1).content);
  }
  // Error notices are for the screen only; never send them back to the model
  const history = messages.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content }));
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agent: agentId, messages: history }),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data.reply;
}

// ── Typing indicator ───────────────────────────────────────────────────────
function TypingDots({ color }) {
  return (
    <span className="typing-dots">
      {[0, 1, 2].map((i) => (
        <span key={i} className="dot" style={{ background: color, animationDelay: `${i * 0.18}s` }} />
      ))}
    </span>
  );
}

// ── Message bubble ─────────────────────────────────────────────────────────
function MessageBubble({ msg, agent, onCopy }) {
  const isUser = msg.role === "user";
  return (
    <div className={`msg-row ${isUser ? "msg-user" : "msg-agent"}`}>
      {!isUser && (
        <div className="agent-avatar" style={{ background: agent.glow, border: `1px solid ${agent.border}`, color: agent.accent }}>
          {agent.icon}
        </div>
      )}
      <div className={`bubble ${isUser ? "bubble-user" : "bubble-agent"}`}
        style={!isUser ? { borderColor: agent.border, boxShadow: `0 2px 20px ${agent.glow}` } : {}}>
        <div className="bubble-content" dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.content) }} />
        <div className="bubble-footer">
          <span className="ts">{formatTime(msg.timestamp)}</span>
          {msg.sample && <span className="sample-tag">Sample reply</span>}
          {!isUser && (
            <button className="copy-msg-btn" title="Copy message" onClick={() => onCopy(msg.content)}>
              ⎘
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [activeAgent, setActiveAgent] = useState("Developer");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatsByAgent, setChatsByAgent] = useState({ Developer: [], Legal: [], Reporter: [], Security: [] });
  const [input, setInput] = useState("");
  const [loadingByAgent, setLoadingByAgent] = useState({});
  const [copied, setCopied] = useState(false);
  const messagesRef = useRef(null);
  const textareaRef = useRef(null);
  const requestsRef = useRef({});

  const agent = AGENTS[activeAgent];
  const messages = chatsByAgent[activeAgent];
  const loading = Boolean(loadingByAgent[activeAgent]);

  useEffect(() => {
    // Scroll the message list only. scrollIntoView would also move the whole page,
    // which can push the header off screen on phones and tablets.
    const box = messagesRef.current;
    if (box) box.scrollTo({ top: messages.length ? box.scrollHeight : 0, behavior: "smooth" });
  }, [messages, loading]);

  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const agentId = activeAgent;
    const updated = [...messages, makeMessage(text, "user", agentId)];
    const append = (msg) => setChatsByAgent((p) => ({ ...p, [agentId]: [...p[agentId], msg] }));
    const controller = new AbortController();
    requestsRef.current[agentId] = controller;
    setChatsByAgent((p) => ({ ...p, [agentId]: updated }));
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setLoadingByAgent((p) => ({ ...p, [agentId]: true }));
    try {
      const reply = await askAgent(agentId, updated, controller.signal);
      if (!controller.signal.aborted) append({ ...makeMessage(reply, "assistant", agentId), sample: DEMO });
    } catch (e) {
      if (!controller.signal.aborted) {
        append({ ...makeMessage(`⚠ Error: ${e.message}`, "assistant", agentId), error: true });
      }
    } finally {
      if (requestsRef.current[agentId] === controller) {
        setLoadingByAgent((p) => ({ ...p, [agentId]: false }));
      }
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); handleSend(); }
  };

  const clearChat = () => {
    requestsRef.current[activeAgent]?.abort();
    setLoadingByAgent((p) => ({ ...p, [activeAgent]: false }));
    setChatsByAgent((p) => ({ ...p, [activeAgent]: [] }));
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Syne:wght@400;600;800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg-deep: #0D1B2A;
          --bg-mid: #1B263B;
          --bg-panel: #415A77;
          --glass: rgba(27,38,59,0.72);
          --glass2: rgba(65,90,119,0.45);
          --text: #E0E8F0;
          --muted: #778DA9;
          --border: rgba(119,141,169,0.22);
          --accent: ${agent.accent};
          --glow: ${agent.glow};
          --radius: 14px;
          --sidebar-w: 220px;
          --font-body: 'Syne', sans-serif;
          --font-mono: 'JetBrains Mono', monospace;
        }

        html, body, #root { height: 100%; width: 100%; }
        body {
          background: var(--bg-deep);
          background-image:
            radial-gradient(ellipse 80% 60% at 20% 0%, rgba(65,90,119,0.35) 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 80% 100%, rgba(27,38,59,0.6) 0%, transparent 55%);
          color: var(--text);
          font-family: var(--font-body);
          overflow: hidden;
        }

        /* ── Layout ── */
        .app {
          display: flex;
          height: 100vh;
          height: 100dvh; /* the visible height, allowing for browser bars */
          width: 100vw;
          overflow: hidden;
          transition: all 0.3s ease;
        }

        /* ── Sidebar ── */
        .sidebar {
          width: var(--sidebar-w);
          min-width: var(--sidebar-w);
          height: 100%;
          display: flex;
          flex-direction: column;
          background: var(--glass);
          backdrop-filter: blur(10px);
          border-right: 1px solid var(--border);
          transition: width 0.3s cubic-bezier(.4,0,.2,1), min-width 0.3s cubic-bezier(.4,0,.2,1), opacity 0.2s;
          overflow: hidden;
          z-index: 20;
        }
        .sidebar.collapsed { width: 64px; min-width: 64px; }

        .sidebar-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 16px 16px;
          border-bottom: 1px solid var(--border);
          gap: 10px;
        }
        .sidebar-logo {
          display: flex; align-items: center; gap: 10px; overflow: hidden; white-space: nowrap;
        }
        .logo-mark {
          width: 32px; height: 32px; min-width: 32px;
          background: linear-gradient(135deg, var(--bg-panel), var(--bg-mid));
          border: 1px solid var(--border);
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px; font-weight: 800; font-family: var(--font-mono);
          color: var(--accent); letter-spacing: -1px;
        }
        .logo-text {
          font-size: 12px; font-weight: 800; color: var(--text); opacity: 0.9;
        }
        .toggle-btn {
          background: transparent; border: none; cursor: pointer;
          color: var(--muted); font-size: 16px; padding: 4px 6px;
          border-radius: 6px; transition: color 0.2s, background 0.2s;
          min-height: 44px; min-width: 32px; display: flex; align-items: center; justify-content: center;
        }
        .toggle-btn:hover { color: var(--text); background: var(--glass2); }

        .sidebar-nav { flex: 1; padding: 12px 8px; display: flex; flex-direction: column; gap: 4px; }

        .nav-label {
          font-size: 10px; font-weight: 600; letter-spacing: 0.12em; color: var(--muted);
          text-transform: uppercase; padding: 8px 8px 4px; white-space: nowrap; overflow: hidden;
        }

        .agent-btn {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 10px;
          border-radius: 10px; border: 1px solid transparent;
          background: transparent; cursor: pointer; transition: all 0.2s;
          color: var(--muted); text-align: left; width: 100%; min-height: 44px;
          white-space: nowrap; overflow: hidden;
        }
        .agent-btn:hover { background: var(--glass2); color: var(--text); }
        .agent-btn.active {
          background: var(--glass2);
          border-color: var(--border);
          color: var(--text);
        }
        .agent-icon {
          width: 32px; height: 32px; min-width: 32px;
          border-radius: 8px; display: flex; align-items: center; justify-content: center;
          font-size: 14px; font-family: var(--font-mono); transition: all 0.2s;
          background: var(--bg-mid); border: 1px solid var(--border);
        }
        .agent-btn.active .agent-icon { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 10px var(--glow); }
        .agent-info { display: flex; flex-direction: column; overflow: hidden; }
        .agent-name { font-size: 13px; font-weight: 600; color: inherit; }
        .agent-badge {
          font-size: 10px; font-family: var(--font-mono); color: var(--muted);
          white-space: nowrap;
        }
        .badge-dot {
          display: inline-block; width: 6px; height: 6px; border-radius: 50%;
          background: var(--accent); margin-right: 4px; vertical-align: middle;
        }
        .sidebar-footer {
          padding: 12px 8px; border-top: 1px solid var(--border);
          font-size: 10px; color: var(--muted); text-align: center; white-space: nowrap; overflow: hidden;
          font-family: var(--font-mono);
        }

        /* ── Chat area ── */
        .chat-area {
          flex: 1; display: flex; flex-direction: column; height: 100%; overflow: hidden;
          min-width: 0;
        }

        .chat-header {
          padding: 16px 20px;
          background: var(--glass);
          backdrop-filter: blur(10px);
          border-bottom: 1px solid var(--border);
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-shrink: 0;
        }
        .header-left { display: flex; align-items: center; gap: 12px; }
        .header-agent-icon {
          width: 40px; height: 40px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; font-family: var(--font-mono);
          background: var(--glow); border: 1px solid var(--accent);
          color: var(--accent); box-shadow: 0 0 16px var(--glow);
        }
        .header-title { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; }
        .header-sub { font-size: 11px; color: var(--muted); font-family: var(--font-mono); margin-top: 2px; }
        .header-actions { display: flex; gap: 8px; }
        .icon-btn {
          background: var(--glass2); border: 1px solid var(--border); border-radius: 8px;
          color: var(--muted); cursor: pointer; font-size: 14px; min-height: 44px; min-width: 44px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s;
        }
        .icon-btn:hover { color: var(--text); border-color: var(--accent); box-shadow: 0 0 10px var(--glow); }

        .demo-banner {
          padding: 8px 16px; font-size: 12px; text-align: center; flex-shrink: 0;
          background: rgba(255,183,77,0.14); color: #FFB74D; border-bottom: 1px solid var(--border);
        }
        .sample-tag {
          font-size: 10px; font-family: var(--font-mono); color: #FFB74D;
          border: 1px solid rgba(255,183,77,0.4); border-radius: 10px; padding: 1px 8px;
        }

        /* ── Messages ── */
        .messages {
          flex: 1; overflow-y: auto; padding: 20px 16px;
          display: flex; flex-direction: column; gap: 16px;
          scroll-behavior: smooth;
        }
        .messages::-webkit-scrollbar { width: 4px; }
        .messages::-webkit-scrollbar-track { background: transparent; }
        .messages::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

        .empty-state {
          flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 16px; color: var(--muted); text-align: center; padding: 32px;
          animation: fadeIn 0.4s ease;
        }
        .empty-icon {
          width: 72px; height: 72px; border-radius: 18px;
          background: var(--glow); border: 1px solid var(--accent);
          display: flex; align-items: center; justify-content: center;
          font-size: 30px; font-family: var(--font-mono);
          color: var(--accent); box-shadow: 0 0 30px var(--glow);
        }
        .empty-title { font-size: 20px; font-weight: 700; color: var(--text); }
        .empty-sub { font-size: 13px; max-width: 280px; line-height: 1.6; }
        .prompt-chips { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 8px; }
        .chip {
          background: var(--glass2); border: 1px solid var(--border); border-radius: 20px;
          padding: 8px 14px; font-size: 12px; color: var(--muted); cursor: pointer;
          transition: all 0.2s; min-height: 36px; display: flex; align-items: center;
        }
        .chip:hover { border-color: var(--accent); color: var(--text); box-shadow: 0 0 8px var(--glow); }

        .msg-row { display: flex; gap: 10px; align-items: flex-end; animation: slideUp 0.3s ease; }
        .msg-user { flex-direction: row-reverse; }
        .agent-avatar {
          width: 32px; height: 32px; min-width: 32px; border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          font-size: 13px; font-family: var(--font-mono); font-weight: 700;
          flex-shrink: 0;
        }
        .bubble {
          max-width: 78%; padding: 12px 14px; border-radius: 14px;
          font-size: 14px; line-height: 1.65;
        }
        .bubble-agent {
          background: var(--glass); border: 1px solid;
          backdrop-filter: blur(10px); border-radius: 14px 14px 14px 4px;
        }
        .bubble-user {
          background: linear-gradient(135deg, var(--bg-panel), var(--bg-mid));
          border: 1px solid var(--border); border-radius: 14px 14px 4px 14px;
          color: var(--text);
        }
        .bubble-content { word-break: break-word; }
        .bubble-footer {
          display: flex; align-items: center; justify-content: space-between;
          margin-top: 8px; gap: 8px;
        }
        .ts { font-size: 10px; color: var(--muted); font-family: var(--font-mono); }
        .copy-msg-btn {
          background: transparent; border: none; cursor: pointer;
          color: var(--muted); font-size: 14px; padding: 2px 4px;
          border-radius: 4px; transition: color 0.2s; min-height: 24px;
          line-height: 1;
        }
        .copy-msg-btn:hover { color: var(--accent); }

        /* ── Code blocks ── */
        .bubble-content h1, .bubble-content h2, .bubble-content h3 {
          font-family: var(--font-body); font-weight: 700; margin: 10px 0 6px;
          color: var(--text);
        }
        .bubble-content h1 { font-size: 17px; }
        .bubble-content h2 { font-size: 15px; }
        .bubble-content h3 { font-size: 14px; }
        .bubble-content strong { color: var(--text); }

        .code-block {
          background: rgba(13,27,42,0.9); border: 1px solid var(--border);
          border-radius: 8px; margin: 10px 0; overflow: hidden; position: relative;
        }
        .code-lang {
          display: block; padding: 4px 12px;
          font-size: 10px; font-family: var(--font-mono);
          color: var(--accent); background: rgba(255,255,255,0.04);
          border-bottom: 1px solid var(--border); letter-spacing: 0.08em; text-transform: uppercase;
        }
        .code-block pre {
          padding: 12px; overflow-x: auto; margin: 0;
        }
        .code-block code {
          font-family: var(--font-mono); font-size: 12px; color: #90CAF9; line-height: 1.6;
        }
        .inline-code {
          font-family: var(--font-mono); font-size: 12px; color: var(--accent);
          background: rgba(255,255,255,0.07); border-radius: 4px; padding: 1px 5px;
        }
        .copy-code-btn {
          position: absolute; top: 6px; right: 8px;
          background: var(--glass2); border: 1px solid var(--border);
          color: var(--muted); font-size: 11px; padding: 3px 8px; border-radius: 5px;
          cursor: pointer; font-family: var(--font-mono); transition: all 0.2s;
          min-height: 24px;
        }
        .copy-code-btn:hover { color: var(--text); border-color: var(--accent); }

        .typing-row { display: flex; gap: 10px; align-items: flex-end; }
        .typing-bubble {
          background: var(--glass); border: 1px solid var(--border);
          backdrop-filter: blur(10px); border-radius: 14px 14px 14px 4px;
          padding: 14px 16px; display: flex; align-items: center; gap: 4px;
        }
        .typing-dots { display: flex; gap: 4px; align-items: center; }
        .dot {
          width: 6px; height: 6px; border-radius: 50%;
          animation: bounce 0.9s infinite;
          opacity: 0.7;
        }

        /* ── Input bar ── */
        .input-bar {
          padding: 12px 16px;
          background: var(--glass);
          backdrop-filter: blur(10px);
          border-top: 1px solid var(--border);
          display: flex; gap: 10px; align-items: flex-end;
          flex-shrink: 0;
        }
        .input-wrap {
          flex: 1; background: var(--bg-deep); border: 1px solid var(--border);
          border-radius: 12px; display: flex; align-items: flex-end;
          transition: border-color 0.2s, box-shadow 0.2s;
          overflow: hidden;
        }
        .input-wrap:focus-within {
          border-color: var(--accent);
          box-shadow: 0 0 14px var(--glow);
        }
        textarea {
          flex: 1; background: transparent; border: none; outline: none;
          color: var(--text); font-family: var(--font-body); font-size: 14px;
          resize: none; padding: 12px 14px;
          min-height: 44px; max-height: 140px; line-height: 1.5;
        }
        textarea::placeholder { color: var(--muted); }
        .send-btn {
          min-width: 44px; min-height: 44px; border-radius: 10px;
          background: var(--accent); border: none; color: var(--bg-deep);
          font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center;
          transition: all 0.2s; font-weight: 700; flex-shrink: 0;
          box-shadow: 0 0 16px var(--glow);
        }
        .send-btn:hover:not(:disabled) { transform: scale(1.05); box-shadow: 0 0 24px var(--glow); }
        .send-btn:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

        /* ── Bottom Nav (Mobile) ── */
        .bottom-nav {
          display: none;
          flex-shrink: 0; z-index: 50;
          background: var(--glass);
          backdrop-filter: blur(10px);
          border-top: 1px solid var(--border);
          padding: 8px 0 env(safe-area-inset-bottom, 8px);
        }
        .bottom-nav-inner { display: flex; justify-content: space-around; }
        .bottom-nav-btn {
          display: flex; flex-direction: column; align-items: center; gap: 3px;
          background: transparent; border: none; cursor: pointer;
          min-height: 44px; min-width: 64px; padding: 4px 8px;
          border-radius: 10px; color: var(--muted); transition: all 0.2s;
        }
        .bottom-nav-btn.active { color: var(--accent); }
        .bottom-nav-btn .bnav-icon { font-size: 20px; font-family: var(--font-mono); }
        .bottom-nav-btn .bnav-label { font-size: 10px; font-weight: 600; letter-spacing: 0.04em; }

        /* ── Toast ── */
        .toast {
          position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%) translateY(10px);
          background: var(--accent); color: var(--bg-deep); padding: 10px 20px;
          border-radius: 30px; font-size: 13px; font-weight: 700;
          opacity: 0; transition: all 0.3s; z-index: 999; white-space: nowrap;
          pointer-events: none;
        }
        .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        /* ── Animations ── */
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; } to { opacity: 1; }
        }
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.7; }
          40% { transform: translateY(-6px); opacity: 1; }
        }

        /* ── Responsive: Mobile ── */
        @media (max-width: 680px) {
          .app { flex-direction: column; }
          .chat-area { min-height: 0; }
          .sidebar { display: none; }
          .bottom-nav { display: block; }
          .chat-header { padding: 12px 14px; }
          .messages { padding: 14px 10px; }
          .input-bar { padding: 10px; }
          .bubble { max-width: 88%; font-size: 13px; }
          .toast { bottom: 140px; }
        }
      `}</style>

      <div className="app">
        {/* ── Desktop Sidebar ── */}
        <aside className={`sidebar ${sidebarOpen ? "" : "collapsed"}`}>
          <div className="sidebar-header">
            <div className="sidebar-logo">
              <div className="logo-mark">M∇</div>
              {sidebarOpen && <span className="logo-text">MultiAgent</span>}
            </div>
            <button className="toggle-btn" onClick={() => setSidebarOpen((p) => !p)} title="Toggle sidebar">
              {sidebarOpen ? "◂" : "▸"}
            </button>
          </div>

          <nav className="sidebar-nav">
            {sidebarOpen && <div className="nav-label">Agents</div>}
            {AGENT_ORDER.map((id) => {
              const a = AGENTS[id];
              const msgCount = chatsByAgent[id].length;
              return (
                <button
                  key={id}
                  className={`agent-btn ${activeAgent === id ? "active" : ""}`}
                  onClick={() => setActiveAgent(id)}
                  style={activeAgent === id ? { "--accent": a.accent, "--glow": a.glow } : {}}
                >
                  <div className="agent-icon" style={activeAgent === id ? { borderColor: a.accent, color: a.accent, boxShadow: `0 0 10px ${a.glow}` } : {}}>
                    {a.icon}
                  </div>
                  {sidebarOpen && (
                    <div className="agent-info">
                      <span className="agent-name">{a.fullLabel}</span>
                      <span className="agent-badge">
                        {msgCount > 0 && <span className="badge-dot" style={{ background: a.accent }} />}
                        {msgCount > 0 ? `${Math.ceil(msgCount / 2)} msg${msgCount > 2 ? "s" : ""}` : "Ready"}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </nav>

          {sidebarOpen && (
            <div className="sidebar-footer">v1.0 · 4 Agents Active</div>
          )}
        </aside>

        {/* ── Chat Area ── */}
        <main className="chat-area">
          <header className="chat-header" style={{ "--accent": agent.accent, "--glow": agent.glow, "--border": agent.border }}>
            <div className="header-left">
              <div className="header-agent-icon">{agent.icon}</div>
              <div>
                <div className="header-title" style={{ color: agent.accent }}>{agent.fullLabel}</div>
                <div className="header-sub">
                  {activeAgent === "Developer" && "Node.js · Cloud · APIs"}
                  {activeAgent === "Legal" && "SA Labour Law · CCMA · LRA"}
                  {activeAgent === "Reporter" && "Social Media · Content Strategy"}
                  {activeAgent === "Security" && "Kali Linux · White-hat Auditing"}
                </div>
              </div>
            </div>
            <div className="header-actions">
              <button className="icon-btn" title="Clear chat" onClick={clearChat}
                style={{ "--accent": agent.accent, "--glow": agent.glow }}>🗑</button>
            </div>
          </header>

          {DEMO && (
            <div className="demo-banner" role="note">Demo: replies are prewritten samples. No AI model is called.</div>
          )}

          <div className="messages" ref={messagesRef} onClick={handleCodeCopy}>
            {messages.length === 0 ? (
              <div className="empty-state" style={{ "--accent": agent.accent, "--glow": agent.glow }}>
                <div className="empty-icon">{agent.icon}</div>
                <div className="empty-title">Meet your {agent.fullLabel}</div>
                <div className="empty-sub">
                  {activeAgent === "Developer" && "Ask me about Node.js, deployment pipelines, REST APIs, Docker, or cloud architecture."}
                  {activeAgent === "Legal" && "Ask about South African labour law, CCMA procedures, disciplinary hearings, or employment contracts."}
                  {activeAgent === "Reporter" && "Ask about content strategies, LinkedIn hooks, hashtags, or viral caption frameworks."}
                  {activeAgent === "Security" && "Ask about Kali tools, pen testing methodology, network recon, or CTF challenges."}
                </div>
                <div className="prompt-chips">
                  {PROMPTS[activeAgent].map((c) => (
                    <button key={c} className="chip" onClick={() => setInput(c)}>{c}</button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, i) => (
                <MessageBubble key={i} msg={msg} agent={agent} onCopy={copyToClipboard} />
              ))
            )}
            {loading && (
              <div className="typing-row">
                <div className="agent-avatar" style={{ background: agent.glow, border: `1px solid ${agent.border}`, color: agent.accent }}>
                  {agent.icon}
                </div>
                <div className="typing-bubble" style={{ borderColor: agent.border }}>
                  <TypingDots color={agent.accent} />
                </div>
              </div>
            )}
          </div>

          <div className="input-bar" style={{ "--accent": agent.accent, "--glow": agent.glow }}>
            <div className="input-wrap">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
                }}
                onKeyDown={handleKey}
                placeholder={`Message ${agent.fullLabel}…`}
                rows={1}
                disabled={loading}
              />
            </div>
            <button className="send-btn" onClick={handleSend} disabled={loading || !input.trim()}
              style={{ background: agent.accent, boxShadow: `0 0 16px ${agent.glow}` }}>
              {loading ? "…" : "↑"}
            </button>
          </div>
        </main>

        {/* ── Mobile Bottom Nav ── */}
        <nav className="bottom-nav">
          <div className="bottom-nav-inner">
            {AGENT_ORDER.map((id) => {
              const a = AGENTS[id];
              return (
                <button
                  key={id}
                  className={`bottom-nav-btn ${activeAgent === id ? "active" : ""}`}
                  onClick={() => setActiveAgent(id)}
                  style={activeAgent === id ? { color: a.accent } : {}}
                >
                  <span className="bnav-icon">{a.icon}</span>
                  <span className="bnav-label">{a.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* ── Copy Toast ── */}
      <div className={`toast ${copied ? "show" : ""}`} style={{ background: agent.accent, color: "#0D1B2A" }}>
        ✓ Copied to clipboard
      </div>
    </>
  );
}
