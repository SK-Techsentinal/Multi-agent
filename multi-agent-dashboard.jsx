import { useState, useRef, useEffect, useCallback } from "react";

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
    system: `You are an elite Senior Developer specialising in Node.js, TypeScript, REST/GraphQL APIs, cloud deployment (AWS, GCP, Render, Vercel), Docker, CI/CD pipelines, and modern backend architecture. You give precise, production-ready code answers with brief but clear explanations. When sharing code use markdown fenced code blocks with the language label. Keep answers focused, practical, and professional.`,
  },
  Legal: {
    id: "Legal",
    label: "Legal",
    fullLabel: "Legal",
    icon: "⚖",
    accent: "#CE93D8",
    glow: "rgba(206,147,216,0.25)",
    border: "rgba(206,147,216,0.35)",
    system: `You are a seasoned South African labour-law specialist with deep expertise in the Labour Relations Act (LRA), Basic Conditions of Employment Act (BCEA), Employment Equity Act (EEA), CCMA procedures, retrenchment processes, disciplinary hearings, and employment contracts. You provide clear, practical legal guidance grounded in South African law. Always note when a matter should be referred to a qualified attorney and never give formal legal advice — only legal information and guidance.`,
  },
  Reporter: {
    id: "Reporter",
    label: "News",
    fullLabel: "Reporter",
    icon: "◎",
    accent: "#FFB74D",
    glow: "rgba(255,183,77,0.25)",
    border: "rgba(255,183,77,0.35)",
    system: `You are a sharp social-media strategist and digital journalist. You track trending topics across Twitter/X, LinkedIn, TikTok, Instagram, and YouTube. You craft viral hooks, content calendars, caption frameworks, hashtag strategies, and engagement tactics. You write in a punchy, direct editorial voice. Specialities: fintech & tech content, personal branding for professionals, LinkedIn thought-leadership, and newsjacking.`,
  },
  Security: {
    id: "Security",
    label: "Sec",
    fullLabel: "Security",
    icon: "⬡",
    accent: "#EF9A9A",
    glow: "rgba(239,154,154,0.25)",
    border: "rgba(239,154,154,0.35)",
    system: `You are a white-hat security professional and Kali Linux expert. You assist with ethical penetration testing, vulnerability assessments, network reconnaissance, OSINT, CTF challenges, and security auditing using tools like nmap, Burp Suite, Metasploit, Wireshark, John the Ripper, and Aircrack-ng. You only help with authorised, legal security work. Always include a disclaimer when commands could cause unintended harm if used without permission. Format terminal commands clearly.`,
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

function parseMarkdown(text) {
  // Escape the whole string first so raw HTML in the model output can't inject
  // script/markup via dangerouslySetInnerHTML (AD-2); the transforms below add
  // the intended tags afterwards.
  text = escHtml(text);
  // Code blocks
  text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const langLabel = lang ? `<span class="code-lang">${lang}</span>` : "";
    return `<div class="code-block">${langLabel}<pre><code>${code.trim()}</code></pre><button class="copy-code-btn" onclick="copyCode(this)">Copy</button></div>`;
  });
  // Inline code
  text = text.replace(/`([^`]+)`/g, "<code class='inline-code'>$1</code>");
  // Bold
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // Headers
  text = text.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  text = text.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  text = text.replace(/^# (.+)$/gm, "<h1>$1</h1>");
  // Line breaks
  text = text.replace(/\n/g, "<br/>");
  return text;
}

function escHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Global copy helper for code blocks
window.copyCode = (btn) => {
  const code = btn.previousSibling?.textContent || "";
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = "Copy"), 1800);
  });
};

// ── Claude API call ────────────────────────────────────────────────────────
async function callClaude(agentId, messages) {
  const agent = AGENTS[agentId];
  const apiMessages = messages.map((m) => ({ role: m.role, content: m.content }));
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: agent.system,
      messages: apiMessages,
    }),
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  const data = await res.json();
  return data.content?.[0]?.text || "No response.";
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
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const agent = AGENTS[activeAgent];
  const messages = chatsByAgent[activeAgent];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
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
    const userMsg = makeMessage(text, "user", activeAgent);
    const updated = [...messages, userMsg];
    setChatsByAgent((p) => ({ ...p, [activeAgent]: updated }));
    setInput("");
    setLoading(true);
    try {
      const reply = await callClaude(activeAgent, updated);
      const agentMsg = makeMessage(reply, "assistant", activeAgent);
      setChatsByAgent((p) => ({ ...p, [activeAgent]: [...p[activeAgent], agentMsg] }));
    } catch (e) {
      const errMsg = makeMessage(`⚠ Error: ${e.message}`, "assistant", activeAgent);
      setChatsByAgent((p) => ({ ...p, [activeAgent]: [...p[activeAgent], errMsg] }));
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const clearChat = () => setChatsByAgent((p) => ({ ...p, [activeAgent]: [] }));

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
          font-size: 13px; font-weight: 800; letter-spacing: 0.08em;
          text-transform: uppercase; color: var(--text); opacity: 0.9;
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
          position: fixed; bottom: 0; left: 0; right: 0; z-index: 50;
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
          .sidebar { display: none; }
          .bottom-nav { display: block; }
          .chat-header { padding: 12px 14px; }
          .messages { padding: 14px 10px 80px; }
          .input-bar { padding: 10px 10px calc(10px + env(safe-area-inset-bottom, 0px)); }
          .bubble { max-width: 88%; font-size: 13px; }
          .toast { bottom: 96px; }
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
                  {activeAgent === "Reporter" && "Social Trends · Content Strategy"}
                  {activeAgent === "Security" && "Kali Linux · White-hat Auditing"}
                </div>
              </div>
            </div>
            <div className="header-actions">
              <button className="icon-btn" title="Clear chat" onClick={clearChat}
                style={{ "--accent": agent.accent, "--glow": agent.glow }}>🗑</button>
            </div>
          </header>

          <div className="messages">
            {messages.length === 0 ? (
              <div className="empty-state" style={{ "--accent": agent.accent, "--glow": agent.glow }}>
                <div className="empty-icon">{agent.icon}</div>
                <div className="empty-title">Meet your {agent.fullLabel}</div>
                <div className="empty-sub">
                  {activeAgent === "Developer" && "Ask me about Node.js, deployment pipelines, REST APIs, Docker, or cloud architecture."}
                  {activeAgent === "Legal" && "Ask about South African labour law, CCMA procedures, disciplinary hearings, or employment contracts."}
                  {activeAgent === "Reporter" && "Ask about trending topics, content strategies, LinkedIn hooks, or viral caption frameworks."}
                  {activeAgent === "Security" && "Ask about Kali tools, pen testing methodology, network recon, or CTF challenges."}
                </div>
                <div className="prompt-chips">
                  {activeAgent === "Developer" && ["Deploy to Render", "NestJS auth guard", "Docker multi-stage build"].map((c) => (
                    <button key={c} className="chip" onClick={() => setInput(c)}>{c}</button>
                  ))}
                  {activeAgent === "Legal" && ["Unfair dismissal claim", "CCMA conciliation", "Retrenchment checklist"].map((c) => (
                    <button key={c} className="chip" onClick={() => setInput(c)}>{c}</button>
                  ))}
                  {activeAgent === "Reporter" && ["LinkedIn viral hook formula", "Content calendar template", "Fintech trending hashtags"].map((c) => (
                    <button key={c} className="chip" onClick={() => setInput(c)}>{c}</button>
                  ))}
                  {activeAgent === "Security" && ["nmap full scan flags", "Burp Suite intercept setup", "WiFi deauth test"].map((c) => (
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
            <div ref={bottomRef} />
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
