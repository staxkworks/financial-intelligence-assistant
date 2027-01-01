/**
 * Research Chat view component.
 *
 * Lets the user:
 * 1. Upload or drag-and-drop ANY annual report PDF right inside the chat box.
 * 2. Ask questions about the uploaded report (or fall back to the default corpus).
 * 3. View formatted answers with expandable page-number citations.
 */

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
  Paperclip,
  Upload,
  X,
  Loader2,
} from 'lucide-react';
import MarkdownText from './MarkdownText.jsx';

// Year filter options when querying the default pre-indexed Infosys corpus
const YEARS = ['FY2026', 'FY2025', 'FY2024'];

// Starter prompts that work for any company's annual report
const SAMPLE_PROMPTS = [
  {
    title: 'Revenue & Net Profit',
    query: 'What were the total revenue and net profit reported, and how did they change?',
  },
  {
    title: 'Operating Expenses',
    query: 'Break down the major operating expenses and cost trends in this report.',
  },
  {
    title: 'Cash Flow & Liquidity',
    query: 'Summarize cash and cash equivalents, operating cash flow, and debt highlights.',
  },
  {
    title: 'Risks & Strategic Outlook',
    query: 'What are the key business risks and strategic priorities highlighted by management?',
  },
];

// Default greeting message shown when a new chat starts
const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Attach any **annual report PDF** using the paperclip button (or drag & drop it here) and ask any financial question. If no PDF is attached, I will search the default Infosys reports.',
  citations: [],
  isWelcome: true,
};

/**
 * Collapsible source citation cards displayed under assistant answers.
 */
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
                  {c.source || 'Annual Report'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-ink-500 font-mono tabular-nums">
                  <span className="px-1.5 py-0.2 rounded bg-white border border-ink-200 text-ink-700">
                    {c.financial_year || 'PDF'}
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
  // Chat messages and input state
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Uploaded annual report state: { doc_id, filename, num_pages, num_chunks } or null
  const [uploadedDoc, setUploadedDoc] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Optional year filter (used only when no custom PDF is uploaded)
  const [selectedYear, setSelectedYear] = useState('All');

  // UI helpers
  const [copiedIdx, setCopiedIdx] = useState(null);
  const endRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  // Auto-scroll to the latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /**
   * Upload a PDF file to `/api/upload` and set it as the active report for Q&A.
   */
  const handleFileUpload = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Please select a valid `.pdf` annual report file.',
          citations: [],
          isError: true,
        },
      ]);
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const doc = res.data;
      setUploadedDoc(doc);

      // Confirm upload right inside the chat feed
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Loaded **${doc.filename}** (${doc.num_pages} pages, ${doc.num_chunks} searchable chunks). Ask me anything about this annual report!`,
          citations: [],
        },
      ]);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Upload failed.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Could not upload PDF: ${detail}`,
          citations: [],
          isError: true,
        },
      ]);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /**
   * Detach the currently uploaded PDF and return to the default corpus.
   */
  const handleDetachDoc = async () => {
    if (!uploadedDoc) return;
    const oldId = uploadedDoc.doc_id;
    setUploadedDoc(null);
    try {
      await axios.delete(`/api/documents/${oldId}`);
    } catch {
      // Ignore cleanup errors if server restarted
    }
  };

  // Drag-and-drop handlers for the chat panel
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  };

  // Copy assistant message text
  const handleCopy = (text, idx) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1600);
  };

  /**
   * Send a question to `/api/chat`.
   * Passes `doc_id` if a custom PDF is attached; otherwise uses year filter.
   */
  const sendMessage = async (questionText) => {
    const trimmed = (questionText ?? input).trim();
    if (!trimmed || loading || uploading) return;

    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setLoading(true);

    const payload = {
      question: trimmed,
      doc_id: uploadedDoc ? uploadedDoc.doc_id : null,
      financial_year: !uploadedDoc && selectedYear !== 'All' ? selectedYear : null,
    };

    try {
      const res = await axios.post('/api/chat', payload);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.answer || 'No answer was returned.',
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
      {/* Left Sidebar: Active Document & Quick Prompts */}
      <aside className="lg:col-span-3 flex flex-col gap-4 lg:overflow-y-auto nice-scroll pr-0.5">
        {/* Upload / Active Report Card */}
        <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-ink-900">Annual Report Source</h2>
              <p className="text-[11px] text-ink-500">Upload any PDF or use default</p>
            </div>
          </div>

          {/* Upload button */}
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Reading PDF…</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>{uploadedDoc ? 'Replace Annual Report PDF' : 'Upload Annual Report PDF'}</span>
              </>
            )}
          </button>

          {/* Show active uploaded PDF details or fallback year filter */}
          {uploadedDoc ? (
            <div className="mt-3 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-emerald-900 truncate">
                  {uploadedDoc.filename}
                </div>
                <div className="text-[11px] text-emerald-700 font-mono mt-0.5">
                  {uploadedDoc.num_pages} pages · active
                </div>
              </div>
              <button
                type="button"
                onClick={handleDetachDoc}
                title="Remove uploaded PDF"
                className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <label className="block text-[11px] font-medium text-ink-500 mb-1.5">
                Default Infosys Corpus Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 text-xs font-medium text-ink-800 outline-none focus:border-brand-500"
              >
                <option value="All">All Years (FY2024–FY2026)</option>
                {YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Suggested Queries (shown in sidebar on desktop; welcome cards handle mobile) */}
        <div className="hidden lg:block bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <h3 className="text-[13px] font-semibold text-ink-900">Quick Prompts</h3>
          </div>
          <div className="space-y-1.5">
            {SAMPLE_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                disabled={loading || uploading}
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
      </aside>

      {/* Main Chat Panel (supports drag-and-drop PDF upload anywhere inside) */}
      <section
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative lg:col-span-9 bg-white rounded-2xl border shadow-card flex flex-col overflow-hidden min-h-[520px] lg:min-h-0 transition-colors ${
          isDragging ? 'border-brand-500 ring-4 ring-brand-500/15' : 'border-ink-200/90'
        }`}
      >
        {/* Hidden file input triggered by paperclip or sidebar upload button */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />

        {/* Drag-and-drop overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-20 bg-brand-50/90 backdrop-blur-sm flex flex-col items-center justify-center border-2 border-dashed border-brand-500 rounded-2xl m-2 pointer-events-none">
            <Upload className="w-10 h-10 text-brand-600 mb-2" />
            <div className="text-sm font-semibold text-brand-900">
              Drop your annual report PDF here
            </div>
            <div className="text-xs text-brand-700 mt-1">
              Instant page extraction for Q&amp;A
            </div>
          </div>
        )}

        {/* Chat Sub-Header */}
        <div className="px-5 py-3 border-b border-ink-200/70 bg-ink-50/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-ink-200 text-xs font-medium text-ink-700 truncate">
              {uploadedDoc ? (
                <>
                  <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate max-w-[220px] font-medium text-ink-900">
                    {uploadedDoc.filename}
                  </span>
                  <span className="font-mono text-[11px] text-ink-400">
                    ({uploadedDoc.num_pages}p)
                  </span>
                </>
              ) : (
                <>
                  <Calendar className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                  <span>
                    Default Corpus:{' '}
                    <span className="font-mono text-ink-900">{selectedYear}</span>
                  </span>
                </>
              )}
            </span>
          </div>

          {hasConversation && (
            <button
              type="button"
              onClick={() => setMessages([INITIAL_MESSAGE])}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-ink-500 hover:text-ink-900 hover:bg-ink-200/60 transition-colors shrink-0"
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

          {/* Starter prompt cards shown before conversation begins */}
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

          {/* Animated searching indicator */}
          {loading && (
            <div className="flex justify-start animate-fade-up">
              <div className="bg-white border border-ink-200/90 rounded-2xl rounded-bl-md px-4 py-3 shadow-card flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                </div>
                <span className="text-xs font-medium text-ink-500">
                  {uploadedDoc
                    ? `Searching ${uploadedDoc.filename} & generating answer…`
                    : 'Searching annual reports & generating answer…'}
                </span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Composer with Built-in PDF Attach Button */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-t border-ink-200/80 bg-white">
          {/* Active PDF chip inside the chat box */}
          {uploadedDoc && (
            <div className="mb-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200 text-xs text-brand-800">
              <FileText className="w-3.5 h-3.5 text-brand-600" />
              <span className="font-medium truncate max-w-[240px]">{uploadedDoc.filename}</span>
              <span className="text-brand-500 font-mono">{uploadedDoc.num_pages}p</span>
              <button
                type="button"
                onClick={handleDetachDoc}
                title="Detach PDF"
                className="p-0.5 rounded hover:bg-brand-100 text-brand-600"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 bg-ink-50 border border-ink-200 rounded-xl px-2.5 py-2 focus-within:bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 transition-all">
            {/* Paperclip button right inside the chat box */}
            <button
              type="button"
              disabled={uploading || loading}
              onClick={() => fileInputRef.current?.click()}
              title="Attach any annual report PDF"
              className="p-2 rounded-lg text-ink-500 hover:text-brand-700 hover:bg-brand-50 transition-colors shrink-0 disabled:opacity-40"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder={
                uploadedDoc
                  ? `Ask anything about ${uploadedDoc.filename}…`
                  : 'Attach a PDF or ask about revenue, profit, cash flows…'
              }
              className="flex-1 bg-transparent resize-none outline-none text-[14px] text-ink-900 placeholder:text-ink-400 leading-relaxed max-h-36 py-1"
            />

            <button
              type="submit"
              disabled={!input.trim() || loading || uploading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-ink-200 disabled:text-ink-400 text-white text-[13px] font-medium transition-colors shrink-0 shadow-sm disabled:shadow-none"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-ink-400">
            <span>Attach or drop any .pdf annual report · Enter to send</span>
            <span>Verify key figures against cited PDF pages</span>
          </div>
        </form>
      </section>
    </div>
  );
}
