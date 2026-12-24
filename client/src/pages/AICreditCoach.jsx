import { useEffect, useRef, useState } from "react";
import {
  Bot, Send, Trash2, ShieldCheck,
  User, LoaderCircle, AlertCircle,
  CreditCard, TrendingUp, CircleHelp
} from "lucide-react";
import { API_BASE_URL } from "../utils/api";
import { useWorkspace } from "../context/WorkspaceContext";

const API_URL = `${API_BASE_URL}/api/chat`;
const HEALTH_URL = `${API_BASE_URL}/api/health`;

const SUGGESTIONS = [
  {
    icon: CreditCard,
    label: "Understand credit utilization",
    prompt: "Can you explain credit utilization and how I can improve mine?"
  },
  {
    icon: TrendingUp,
    label: "Improve my credit score",
    prompt: "I want to improve my credit score. Can you help me?"
  },
  {
    icon: CircleHelp,
    label: "Understand payment history",
    prompt: "How does payment history affect my credit score?"
  }
];

export default function AICreditCoach() {
  const {
    clearChatSignal,
    coachMessages: messages,
    setCoachMessages: setMessages,
    coachConversationVersionRef,
    clearCoachConversation
  } = useWorkspace();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ollamaStatus, setOllamaStatus] = useState("checking"); // checking | online | missing-model | offline

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const lastSignalRef = useRef(clearChatSignal);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [messages, loading]);

  // Allow Settings -> Clear chat to reset the session cleanly.
  useEffect(() => {
    if (clearChatSignal !== lastSignalRef.current) {
      lastSignalRef.current = clearChatSignal;
      setInput("");
      setError("");
      setLoading(false);
    }
  }, [clearChatSignal]);

  useEffect(() => {
    let cancelled = false;
    async function checkHealth() {
      try {
        const res = await fetch(HEALTH_URL);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && data.ollama === "connected") {
          setOllamaStatus(data.modelAvailable ? "online" : "missing-model");
        } else {
          setOllamaStatus("offline");
        }
      } catch {
        if (!cancelled) setOllamaStatus("offline");
      }
    }
    checkHealth();
    return () => { cancelled = true; };
  }, []);

  async function sendMessage(text = input) {
    const content = text.trim();

    if (!content || loading) return;

    if (content.length > 4000) {
      setError("Please keep your message below 4,000 characters.");
      return;
    }

    const userMessage = {
      role: "user",
      content
    };

    const updatedMessages = [...messages, userMessage];
    const requestVersion = coachConversationVersionRef.current;

    setMessages(updatedMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: updatedMessages.map(message => ({
            role: message.role,
            content: message.content
          }))
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to get a response from CreditWise AI."
        );
      }

      if (requestVersion !== coachConversationVersionRef.current) return;

      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: data.reply
        }
      ]);

    } catch (err) {
      if (requestVersion !== coachConversationVersionRef.current) return;
      setError(
        err.message || "Unable to connect to the AI service."
      );
    } finally {
      if (requestVersion === coachConversationVersionRef.current) {
        setLoading(false);
        inputRef.current?.focus();
      }
    }
  }

  function clearConversation() {
    if (loading) return;

    clearCoachConversation();
    setInput("");
    setError("");
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const statusLabel =
    ollamaStatus === "online" ? "Ollama Connected" :
    ollamaStatus === "missing-model" ? "Model Missing" :
    ollamaStatus === "offline" ? "Ollama Offline" : "Checking AI…";

  return (
    <div className="coach-page">

      {/* PAGE HEADER */}
      <div className="coach-page-header">
        <div>
          <span className="eyebrow">YOUR PERSONAL CREDIT ASSISTANT</span>
          <h1>AI Credit Coach</h1>
          <p>
            Understand your credit profile and receive
            guidance tailored to your situation.
          </p>
        </div>

        <div className={`coach-status ${ollamaStatus === "offline" || ollamaStatus === "missing-model" ? "offline" : ""}`}>
          <span className="coach-status-dot" />
          {statusLabel}
        </div>
      </div>

      {ollamaStatus === "offline" && (
        <div className="coach-error" style={{ margin: 0 }}>
          <AlertCircle size={16} />
          <span>
            Local Ollama service appears offline. Start Ollama and ensure <code>qwen2.5:3b</code> is available to chat.
          </span>
        </div>
      )}

      {ollamaStatus === "missing-model" && (
        <div className="coach-error" style={{ margin: 0 }}>
          <AlertCircle size={16} />
          <span>
            Ollama is running, but <code>qwen2.5:3b</code> was not detected. Run <code>ollama pull qwen2.5:3b</code> in your terminal.
          </span>
        </div>
      )}

      {/* PRIVACY NOTICE */}
      <div className="coach-privacy-notice">
        <ShieldCheck size={19} />
        <div>
          <strong>Your privacy matters</strong>
          <p>
            This prototype uses locally hosted AI through Ollama.
            Avoid sharing passwords, OTPs, PINs or complete card details.
            Messages are not saved by the backend.
          </p>
        </div>
      </div>

      {/* CHAT WINDOW */}
      <section className="coach-chat-panel">

        <div className="coach-chat-header">
          <div className="coach-avatar">
            <Bot size={22} />
          </div>

          <div className="coach-chat-title">
            <strong>CreditWise Assistant</strong>
            <span>
              <span className="coach-status-dot" />
              Powered by Qwen 2.5 3B
            </span>
          </div>

          <button
            className="coach-clear-button"
            onClick={clearConversation}
            disabled={loading}
            title="Start a new conversation"
          >
            <Trash2 size={16} />
            <span>Clear chat</span>
          </button>
        </div>

        {/* MESSAGES */}
        <div className="coach-messages">

          {messages.map((message, index) => (
            <div
              key={index}
              className={`coach-message-row ${
                message.role === "user" ? "user-message-row" : ""
              }`}
            >
              <div
                className={`coach-message-avatar ${
                  message.role === "user" ? "user-avatar" : ""
                }`}
              >
                {message.role === "user"
                  ? <User size={17} />
                  : <Bot size={17} />
                }
              </div>

              <div
                className={`coach-message ${
                  message.role === "user"
                    ? "user-message"
                    : "assistant-message"
                }`}
              >
                <span className="coach-message-label">
                  {message.role === "user" ? "You" : "CreditWise AI"}
                </span>

                <p>{message.content}</p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="coach-message-row">
              <div className="coach-message-avatar">
                <Bot size={17} />
              </div>

              <div className="coach-message assistant-message">
                <span className="coach-message-label">
                  CreditWise AI
                </span>

                <div className="coach-thinking">
                  <LoaderCircle size={15} className="coach-spinner" />
                  Understanding your situation...
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* ERROR */}
        {error && (
          <div className="coach-error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* SUGGESTIONS */}
        {messages.length === 1 && !loading && (
          <div className="coach-suggestions">
            <span>GET STARTED WITH</span>

            <div className="coach-suggestion-list">
              {SUGGESTIONS.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.label}
                    className="coach-suggestion"
                    onClick={() => sendMessage(item.prompt)}
                  >
                    <Icon size={16} />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* INPUT */}
        <div className="coach-input-area" data-tour-target="coach-input">
          <div className="coach-input-box">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask your CreditWise coach anything..."
              rows={2}
              maxLength={4000}
              disabled={loading}
            />

            <button
              className="coach-send-button"
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              title="Send message"
            >
              {loading
                ? <LoaderCircle size={18} className="coach-spinner" />
                : <Send size={18} />
              }
            </button>
          </div>

          <div className="coach-input-footer">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span>{input.length}/4000</span>
          </div>
        </div>

      </section>

      {/* FOOTER */}
      <div className="coach-disclaimer">
        <ShieldCheck size={15} />
        CreditWise provides educational guidance, not official
        credit bureau scores or professional financial advice.
      </div>

    </div>
  );
}
