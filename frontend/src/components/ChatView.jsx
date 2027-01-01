import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import {
  Send,
  Sparkles,
  Calendar,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  RotateCcw,
  FileText,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import MarkdownText from './MarkdownText.jsx';

const YEARS = ['FY2026', 'FY2025', 'FY2024'];

const SAMPLE_PROMPTS = [
  {
    title: 'Revenue & Net Profit',
    query: 'What was the total revenue and net profit for FY2024 and FY2025?',
  },
  {
    title: 'Operating Expenses',
    query: 'How did selling, marketing, and administrative expenses change YoY?',
  },
  {
    title: 'Cash Flow & Liquidity',
    query: 'Summarize cash and cash equivalents and free cash flow highlights.',
  },
  {
    title: 'ESG & Workforce',
    query: 'What are the key employee headcount and sustainability milestones reported?',
  },
];

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Welcome to the **Infosys Financial Intelligence** assistant. Ask any question across Infosys annual reports (`FY2024`–`FY2026`) and receive synthesized answers backed by report, year, and page citations.',
  citations: [],
  isWelcome: true,
};

function CitationBlock({ citations }) {
  const [open, setOpen] = useState(false);
  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-3 pt-2.5 border-t border-ink-200/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:text-brand-800 transition-colors"
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>
          {citations.length} {citations.length === 1 ? 'Source Citation' : 'Source Citations'}
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {open && (
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 animate-fade-up">
          {citations.map((c, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-lg bg-ink-50/90 border border-ink-200/80 px-2.5 py-2 text-xs"
            >
              <FileText className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-ink-800 truncate">
                  {c.source || 'Infosys Annual Report'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-ink-500 font-mono tabular-nums">
                  <span className="px-1.5 py-0.2 rounded bg-white border border-ink-200 text-ink-700">
                    {c.financial_year || 'N/A'}
                  </span>
                  <span>p.{c.page_number ?? 'N/A'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChatView() {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [scopeMode, setScopeMode] = useState('all'); // 'all' | 'single' | 'multi'
  const [selectedYear, setSelectedYear] = useState('FY2026');
  const [selectedYears, setSelectedYears] = useState(['FY2024', 'FY2025', 'FY2026']);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const endRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const toggleMultiYear = (yr) => {
    setSelectedYears((prev) => {
      if (prev.includes(yr)) {
        return prev.length > 1 ? prev.filter((y) => y !== yr) : prev;
      }
      return [...prev, yr].sort().reverse();
    });
  };

  const activeScopeLabel =
    scopeMode === 'all'
      ? 'All Reports'
      : scopeMode === 'single'
      ? selectedYear
      : selectedYears.join(', ');

  const handleCopy = (text, idx) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1600);
  };

  const sendMessage = async (questionText) => {
    const trimmed = (questionText ?? input).trim();
    if (!trimmed || loading) return;

    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setLoading(true);

    const payload = {
      question: trimmed,
      financial_year: scopeMode === 'single' ? selectedYear : null,
      financial_years: scopeMode === 'multi' ? selectedYears : null,
    };

    try {
      const res = await axios.post('/api/chat', payload);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.answer || 'No answer was returned by the assistant.',
          citations: res.data.citations || [],
        },
      ]);
    } catch (err) {
      const detail =
        err.response?.data?.detail || err.message || 'Unable to reach the FastAPI backend.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Could not complete the request: ${detail}`,
          citations: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTextareaChange = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  const hasConversation = messages.length > 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-[calc(100vh-112px)] lg:min-h-[560px]">
      {/* Left Sidebar Panel */}
      <aside className="lg:col-span-3 flex flex-col gap-4 lg:overflow-y-auto nice-scroll pr-0.5">
        {/* Year Filter Card */}
        <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-ink-900">Retrieval Scope</h2>
              <p className="text-[11px] text-ink-500">Filter annual reports by year</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-ink-100/80 border border-ink-200/60 mb-3">
            {[
              { id: 'all', label: 'All' },
              { id: 'single', label: 'Single' },
              { id: 'multi', label: 'Multi' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScopeMode(opt.id)}
                className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                  scopeMode === opt.id
                    ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200/60'
                    : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {scopeMode === 'all' && (
            <p className="text-xs text-ink-500 bg-ink-50 border border-ink-200/60 rounded-xl px-3 py-2.5 leading-relaxed">
              Automatically retrieves evidence across <span className="font-medium text-ink-800">FY2024, FY2025, and FY2026</span> reports using hybrid BM25 + dense vector reranking.
            </p>
          )}

          {scopeMode === 'single' && (
            <div className="space-y-1.5">
              {YEARS.map((yr) => {
                const active = selectedYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                      active
                        ? 'bg-brand-50/80 border-brand-300 text-brand-800'
                        : 'bg-white border-ink-200 text-ink-700 hover:bg-ink-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-mono">
                      <Calendar className="w-3.5 h-3.5 opacity-70" />
                      {yr}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        active ? 'bg-brand-600' : 'bg-ink-200'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}

          {scopeMode === 'multi' && (
            <div className="flex flex-wrap gap-1.5">
              {YEARS.map((yr) => {
                const active = selectedYears.includes(yr);
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => toggleMultiYear(yr)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-all ${
                      active
                        ? 'bg-ink-900 border-ink-900 text-white'
                        : 'bg-white border-ink-200 text-ink-600 hover:border-ink-300'
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}
              <p className="w-full text-[11px] text-ink-400 mt-1">
                Select one or more report years to compare.
              </p>
            </div>
          )}
        </div>

        {/* Suggested Queries */}
        <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <h3 className="text-[13px] font-semibold text-ink-900">Quick Prompts</h3>
          </div>
          <div className="space-y-1.5">
            {SAMPLE_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(item.query)}
                className="w-full text-left p-2.5 rounded-xl border border-transparent hover:border-ink-200 hover:bg-ink-50 transition-all group disabled:opacity-50"
              >
                <div className="text-xs font-medium text-ink-800 group-hover:text-brand-700 transition-colors">
                  {item.title}
                </div>
                <div className="text-[11px] text-ink-500 line-clamp-2 mt-0.5 leading-snug">
                  {item.query}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Report Coverage Note */}
        <div className="hidden lg:block rounded-2xl border border-ink-200/70 bg-gradient-to-br from-ink-900 to-ink-800 text-white p-4 shadow-card">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-brand-200 mb-1">
            Corpus Indexed
          </div>
          <div className="text-sm font-semibold">3 Infosys Annual Reports</div>
          <p className="text-xs text-ink-300 mt-1 leading-relaxed">
            Hybrid BM25 &amp; ChromaDB dense retrieval with cross-encoder reranking and page-level source citations.
          </p>
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <section className="lg:col-span-9 bg-white rounded-2xl border border-ink-200/90 shadow-card flex flex-col overflow-hidden min-h-[520px] lg:min-h-0">
        {/* Chat Sub-Header */}
        <div className="px-5 py-3 border-b border-ink-200/70 bg-ink-50/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-ink-200 text-xs font-medium text-ink-700">
              <Calendar className="w-3.5 h-3.5 text-brand-600" />
              Scope: <span className="font-mono text-ink-900">{activeScopeLabel}</span>
            </span>
            <span className="hidden sm:inline text-xs text-ink-400">
              Grounded in annual report PDFs
            </span>
          </div>
          {hasConversation && (
            <button
              type="button"
              onClick={() => setMessages([INITIAL_MESSAGE])}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-ink-500 hover:text-ink-900 hover:bg-ink-200/60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto nice-scroll px-4 sm:px-6 py-5 space-y-5 bg-subtle-grid">
          {messages.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={idx}
                className={`flex animate-fade-up ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`group relative max-w-[90%] sm:max-w-[78%] ${
                    isUser
                      ? 'bg-ink-900 text-white rounded-2xl rounded-br-md px-4 py-3 shadow-sm'
                      : m.isError
                      ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl rounded-bl-md px-4 py-3'
                      : 'bg-white border border-ink-200/90 text-ink-800 rounded-2xl rounded-bl-md px-4 py-3.5 shadow-card'
                  }`}
                >
                  {isUser ? (
                    <p className="text-[14px] leading-relaxed whitespace-pre-wrap">{m.content}</p>
                  ) : m.isError ? (
                    <div className="flex items-start gap-2.5 text-[13px]">
                      <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                      <span className="leading-relaxed">{m.content}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4 mb-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                          Research Analyst
                        </span>
                        {!m.isWelcome && (
                          <button
                            type="button"
                            onClick={() => handleCopy(m.content, idx)}
                            title="Copy response"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-all"
                          >
                            {copiedIdx === idx ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                      <MarkdownText content={m.content} />
                      <CitationBlock citations={m.citations} />
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Empty-state Starter Cards right below welcome */}
          {!hasConversation && !loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl pt-1 animate-fade-up">
              {SAMPLE_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => sendMessage(item.query)}
                  className="text-left p-3.5 rounded-xl bg-white border border-ink-200/90 hover:border-brand-300 hover:shadow-soft transition-all group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-ink-900 group-hover:text-brand-700">
                      {item.title}
                    </span>
                    <Send className="w-3 h-3 text-ink-300 group-hover:text-brand-600 transition-colors" />
                  </div>
                  <p className="text-xs text-ink-500 leading-snug">{item.query}</p>
                </button>
              ))}
            </div>
          )}

          {/* Typing / Searching Indicator */}
          {loading && (
            <div className="flex justify-start animate-fade-up">
              <div className="bg-white border border-ink-200/90 rounded-2xl rounded-bl-md px-4 py-3 shadow-card flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                </div>
                <span className="text-xs font-medium text-ink-500">
                  Searching annual reports &amp; synthesizing citations…
                </span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-t border-ink-200/80 bg-white">
          <div className="flex items-end gap-2 bg-ink-50 border border-ink-200 rounded-xl px-3 py-2 focus-within:bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 transition-all">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Ask about revenue, net profit, margins, expenses, or cash flows…"
              className="flex-1 bg-transparent resize-none outline-none text-[14px] text-ink-900 placeholder:text-ink-400 leading-relaxed max-h-36 py-1"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-ink-200 disabled:text-ink-400 text-white text-[13px] font-medium transition-colors shrink-0 shadow-sm disabled:shadow-none"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-ink-400">
            <span>Press Enter to send · Shift + Enter for new line</span>
            <span>Verify key figures against cited PDF pages</span>
          </div>
        </form>
      </section>
    </div>
  );
}
