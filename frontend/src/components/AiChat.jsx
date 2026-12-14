import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, FileText, Sparkles } from 'lucide-react';
import { fetchAdvisory, sendChatMessage } from '../api';

const QUICK_PROMPTS = [
  'Pull full manual for active segment',
  'Who should we escalate to?',
  'Show tolerances & load limits',
];

export default function AiChat({
  segmentId,
  anomalyScore = -0.42,
  shapSummary = '',
  topChannels = [14, 15],
  isDamage,
  isDark = true,
  fullHeight
}) {
  const [advisory,   setAdvisory]   = useState(null);
  const [advLoading, setAdvLoading] = useState(false);
  const [messages,   setMessages]   = useState([
    {
      sender: 'ai',
      tag: 'SYS',
      text: 'AI Inspector online. ChromaDB vector database synchronized with 11 Z24 SIMCES failure scenarios and 10 civil inspection manuals (IRC-SP-35, IRC:83, IRC:112, FHWA). Ready for inquiries.',
    }
  ]);
  const [input,     setInput]     = useState('');
  const [sending,   setSending]   = useState(false);
  const threadRef = useRef(null);

  // Fetch contextual advisory memo when segment or diagnostics change
  useEffect(() => {
    let alive = true;
    setAdvLoading(true);
    fetchAdvisory(
      segmentId,
      anomalyScore,
      shapSummary,
      topChannels,
      isDamage ? 'Critical threshold breach predicted in next sequential horizon' : null
    )
      .then(res => {
        if (alive) {
          setAdvisory(res);
          setAdvLoading(false);
        }
      })
      .catch(() => {
        if (alive) setAdvLoading(false);
      });
    return () => { alive = false; };
  }, [segmentId, anomalyScore, shapSummary, isDamage]);

  // Keep thread scrolled to latest inquiry
  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const submitMessage = async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const historySnapshot = messages.slice(-6).map(({ sender, text: msgText }) => ({
      sender,
      text: msgText,
    }));

    const telemetryContext = {
      segment_id: segmentId,
      anomaly_score: anomalyScore,
      is_damage: isDamage,
      top_channels: topChannels,
      shap_summary: shapSummary,
      matched_benchmark: advisory?.matched_benchmark || null,
    };

    setInput('');
    setMessages(prev => [...prev, { sender: 'user', tag: 'ENG', text }]);
    setSending(true);

    try {
      const res = await sendChatMessage(text, historySnapshot, telemetryContext);
      setMessages(prev => [...prev, { sender: 'ai', tag: 'RAG', text: res.reply }]);
    } catch {
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          tag: 'ERR',
          text: 'RAG advisory service unreachable. Verify that backend FastAPI server is listening on port 8000.'
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await submitMessage(input);
  };

  const containerHeight = fullHeight ? 'h-[580px]' : 'h-[360px]';

  return (
    <div className={`bg-surface border border-border-subtle rounded-swiss shadow-swiss flex flex-col ${containerHeight} overflow-hidden`}>

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2.5 flex items-center justify-between bg-subtle/30 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-signal-info" />
          <h3 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
            AI Structural Inspector & RAG Advisory
          </h3>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
          <span className="border border-signal-info text-signal-info px-1.5 py-0.5 rounded-swiss bg-signal-info-subtle">
            CHROMA-DB
          </span>
          <span className="border border-border-strong text-text-secondary px-1.5 py-0.5 rounded-swiss bg-subtle">
            GROQ / RAG
          </span>
        </div>
      </div>

      {/* ── Synthesized RAG Advisory Memo ─────────────────────────────────── */}
      <div className="border-b border-border-subtle flex-shrink-0 max-h-36 overflow-y-auto bg-subtle/20 p-3 sm:p-4">
        {advLoading ? (
          <div className="flex items-center gap-2 font-mono text-xs text-text-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-signal-warning animate-swiss-pulse" />
            <span>Retrieving civil engineering benchmarks from ChromaDB...</span>
          </div>
        ) : advisory ? (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-signal-warning" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-text-primary">
                Technical Advisory Memo · Segment #{segmentId}
              </span>
            </div>
            <p className="font-mono text-xs text-text-secondary leading-relaxed whitespace-pre-line">
              {advisory.advisory_text}
            </p>
          </div>
        ) : (
          <p className="font-mono text-xs text-text-muted">
            Select an operational scenario to synthesize contextual advisory protocols.
          </p>
        )}
      </div>

      {/* ── Interactive Message Stream ────────────────────────────────────── */}
      <div
        ref={threadRef}
        className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 font-mono text-xs"
      >
        {messages.map((m, i) => {
          const isUser = m.sender === 'user';
          const isErr  = m.tag === 'ERR';

          return (
            <div
              key={i}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 text-[10px] font-bold">
                <span
                  className={
                    isErr
                      ? 'text-signal-critical'
                      : isUser
                      ? 'text-signal-warning'
                      : 'text-signal-info'
                  }
                >
                  [{m.tag}]
                </span>
                <span className="text-text-muted font-normal">
                  {isUser ? 'Civil Engineer' : 'Structural Informatics Agent'}
                </span>
              </div>

              <div
                className={`p-3 rounded-swiss max-w-[88%] sm:max-w-[80%] leading-relaxed border whitespace-pre-line ${
                  isUser
                    ? 'bg-subtle border-signal-warning text-text-primary'
                    : isErr
                    ? 'bg-signal-critical-subtle border-signal-critical text-signal-critical'
                    : 'bg-surface border-border-subtle text-text-secondary shadow-swiss'
                }`}
              >
                {m.text}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 font-mono text-xs text-text-muted pt-1">
            <span className="text-signal-info font-bold">[RAG]</span>
            <span>Querying IRC-SP-35 knowledge base</span>
            <span className="animate-terminal-blink">▌</span>
          </div>
        )}
      </div>

      {/* ── Quick-Action Prompt Chips ─────────────────────────────────────── */}
      <div className="border-t border-border-subtle px-3 pt-2 pb-1 bg-subtle/20 flex flex-wrap gap-1.5 flex-shrink-0">
        {QUICK_PROMPTS.map(prompt => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => submitMessage(prompt)}
            className="px-2 py-1 rounded-swiss border border-border-subtle bg-surface hover:bg-elevated hover:border-signal-warning text-text-secondary hover:text-text-primary font-mono text-[10px] font-medium transition-colors disabled:opacity-40 focus-visible:ring-1 focus-visible:ring-signal-warning outline-none"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* ── Chat Input Console ────────────────────────────────────────────── */}
      <form
        onSubmit={handleSend}
        className="border-t border-border-subtle p-3 bg-surface flex gap-2 flex-shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask: 'What inspection protocol applies to 20mm differential pier settlement?'"
          disabled={sending}
          className="flex-1 bg-subtle border border-border-subtle rounded-swiss px-3 py-2 font-mono text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-signal-warning focus-visible:ring-1 focus-visible:ring-signal-warning transition-colors"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="bg-signal-warning hover:opacity-90 disabled:opacity-40 text-black px-4 py-2 rounded-swiss font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all focus-visible:ring-2 focus-visible:ring-signal-warning outline-none shadow-swiss"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
