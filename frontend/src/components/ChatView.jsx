/**
 * Domain-agnostic Document Chat view.
 *
 * - Upload or drag-and-drop any PDF directly inside the chat box.
 * - Each uploaded document is stored and queried in complete isolation (`doc_id`).
 * - Starter prompts are generated dynamically from the PDF's derived sections/tables.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Send,
  Sparkles,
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
  Trash2,
  Loader2,
} from 'lucide-react';
import MarkdownText from './MarkdownText.jsx';

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Upload **any PDF** (research paper, contract, manual, or report) using the paperclip button or drag & drop it here. Each document stays completely isolated so answers never mix.',
  citations: [],
  isWelcome: true,
};

function buildDynamicPrompts(doc) {
  if (!doc) return [];
  const prompts = [
    {
      title: 'Executive Summary',
      query: `Summarize the main purpose and key points of "${doc.title || doc.filename}".`,
    },
  ];
  const firstSection = doc.sections?.[0];
  if (firstSection?.title) {
    prompts.push({
      title: `Section: ${firstSection.title.slice(0, 28)}`,
      query: `What are the main details covered in "${firstSection.title}"?`,
    });
  }
  if (doc.table_count > 0) {
    prompts.push({
      title: 'Key Table Data',
      query: 'What are the key facts, figures, or entries shown in the tables of this document?',
    });
  } else {
    prompts.push({
      title: 'Important Details',
      query: 'List the most important dates, obligations, metrics, or requirements mentioned.',
    });
  }
  prompts.push({
    title: 'Key Takeaways',
    query: 'What are the main conclusions, recommendations, or action items stated here?',
  });
  return prompts.slice(0, 4);
}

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
                  {c.section && c.section !== 'General' ? c.section : c.source || 'Document'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-ink-500 font-mono tabular-nums">
                  <span className="truncate max-w-[140px]">{c.source || 'PDF'}</span>
                  <span>·</span>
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

export default function ChatView({
  documents,
  activeDoc,
  onSelectDoc,
  onUploadFile,
  onDeleteDoc,
  uploading,
  uploadError,
}) {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const endRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const dynamicPrompts = useMemo(() => buildDynamicPrompts(activeDoc), [activeDoc]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Reset conversation neatly when switching to a different uploaded document
  useEffect(() => {
    if (activeDoc) {
      setMessages([
        {
          role: 'assistant',
          content: `Loaded **${activeDoc.title || activeDoc.filename}** (${activeDoc.num_pages} pages, ${activeDoc.table_count} tables, by *${activeDoc.entity}*). Ask anything strictly about this document.`,
          citations: [],
          isWelcome: true,
        },
      ]);
    } else {
      setMessages([INITIAL_MESSAGE]);
    }
  }, [activeDoc?.doc_id]);

  const triggerUpload = async (file) => {
    if (!file) return;
    await onUploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1600);
  };

  const sendMessage = async (questionText) => {
    const trimmed = (questionText ?? input).trim();
    if (!trimmed || loading || uploading) return;

    if (!activeDoc) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Please upload a PDF document first so I can search and answer from it.',
          citations: [],
          isError: true,
        },
      ]);
      return;
    }

    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setLoading(true);

    try {
      const res = await axios.post('/api/chat', {
        doc_id: activeDoc.doc_id,
        question: trimmed,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.answer || 'No answer returned.',
          citations: res.data.citations || [],
        },
      ]);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Unable to reach the backend.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Request failed: ${detail}`,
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
      {/* Left Sidebar: Uploaded Documents & Dynamic Prompts */}
      <aside className="lg:col-span-3 flex flex-col gap-4 lg:overflow-y-auto nice-scroll pr-0.5">
        <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-ink-900">Your Documents</h2>
              <p className="text-[11px] text-ink-500">Isolated storage per PDF</p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing PDF…</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload PDF Document</span>
              </>
            )}
          </button>

          {uploadError && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* List of isolated uploaded documents */}
          <div className="mt-3 space-y-1.5">
            {documents.length === 0 ? (
              <p className="text-xs text-ink-400 text-center py-3">
                No PDFs uploaded yet.
              </p>
            ) : (
              documents.map((doc) => {
                const isSelected = activeDoc?.doc_id === doc.doc_id;
                return (
                  <div
                    key={doc.doc_id}
                    onClick={() => onSelectDoc(doc.doc_id)}
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-brand-50/70 border-brand-300'
                        : 'bg-white border-ink-200/70 hover:bg-ink-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-brand-900' : 'text-ink-800'
                        }`}
                      >
                        {doc.title || doc.filename}
                      </div>
                      <div className="text-[11px] text-ink-500 font-mono mt-0.5">
                        {doc.num_pages}p · {doc.table_count} tables
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(doc.doc_id);
                      }}
                      title="Delete document"
                      className="p-1 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Dynamic Suggested Questions (desktop sidebar) */}
        {activeDoc && dynamicPrompts.length > 0 && (
          <div className="hidden lg:block bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              <h3 className="text-[13px] font-semibold text-ink-900">Suggested Questions</h3>
            </div>
            <div className="space-y-1.5">
              {dynamicPrompts.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  disabled={loading || uploading}
                  onClick={() => sendMessage(item.query)}
                  className="w-full text-left p-2.5 rounded-xl border border-transparent hover:border-ink-200 hover:bg-ink-50 transition-all group disabled:opacity-50"
                >
                  <div className="text-xs font-medium text-ink-800 group-hover:text-brand-700 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-ink-500 line-clamp-2 mt-0.5 leading-snug">
                    {item.query}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main Chat Panel */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) triggerUpload(file);
        }}
        className={`relative lg:col-span-9 bg-white rounded-2xl border shadow-card flex flex-col overflow-hidden min-h-[520px] lg:min-h-0 transition-colors ${
          isDragging ? 'border-brand-500 ring-4 ring-brand-500/15' : 'border-ink-200/90'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => triggerUpload(e.target.files?.[0])}
        />

        {isDragging && (
          <div className="absolute inset-0 z-20 bg-brand-50/90 backdrop-blur-sm flex flex-col items-center justify-center border-2 border-dashed border-brand-500 rounded-2xl m-2 pointer-events-none">
            <Upload className="w-10 h-10 text-brand-600 mb-2" />
            <div className="text-sm font-semibold text-brand-900">Drop any PDF document here</div>
            <div className="text-xs text-brand-700 mt-1">
              Text, tables, and structure extracted automatically
            </div>
          </div>
        )}

        {/* Chat Sub-Header */}
        <div className="px-5 py-3 border-b border-ink-200/70 bg-ink-50/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-ink-200 text-xs font-medium text-ink-700 truncate">
              <FileText
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeDoc ? 'text-emerald-600' : 'text-ink-400'
                }`}
              />
              {activeDoc ? (
                <>
                  <span className="truncate max-w-[260px] font-medium text-ink-900">
                    {activeDoc.title || activeDoc.filename}
                  </span>
                  <span className="font-mono text-[11px] text-ink-400">
                    ({activeDoc.num_pages}p)
                  </span>
                </>
              ) : (
                <span className="text-ink-500">No document selected</span>
              )}
            </span>
          </div>

          {hasConversation && activeDoc && (
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    role: 'assistant',
                    content: `Conversation cleared for **${activeDoc.title || activeDoc.filename}**. Ask a new question anytime.`,
                    citations: [],
                    isWelcome: true,
                  },
                ])
              }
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
                          Assistant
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

          {!hasConversation && !loading && activeDoc && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl pt-1 animate-fade-up">
              {dynamicPrompts.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => sendMessage(item.query)}
                  className="text-left p-3.5 rounded-xl bg-white border border-ink-200/90 hover:border-brand-300 hover:shadow-soft transition-all group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-ink-900 group-hover:text-brand-700 truncate">
                      {item.title}
                    </span>
                    <Send className="w-3 h-3 text-ink-300 group-hover:text-brand-600 transition-colors shrink-0" />
                  </div>
                  <p className="text-xs text-ink-500 leading-snug">{item.query}</p>
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex justify-start animate-fade-up">
              <div className="bg-white border border-ink-200/90 rounded-2xl rounded-bl-md px-4 py-3 shadow-card flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-600" />
                </div>
                <span className="text-xs font-medium text-ink-500">
                  Searching document &amp; generating cited answer…
                </span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-t border-ink-200/80 bg-white">
          <div className="flex items-end gap-2 bg-ink-50 border border-ink-200 rounded-xl px-2.5 py-2 focus-within:bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 transition-all">
            <button
              type="button"
              disabled={uploading || loading}
              onClick={() => fileInputRef.current?.click()}
              title="Upload any PDF"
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
                activeDoc
                  ? `Ask anything about "${activeDoc.title || activeDoc.filename}"…`
                  : 'Upload a PDF first, then ask any question…'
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
            <span>Attach or drop any .pdf · Enter to send</span>
            <span>Answers strictly from the selected document</span>
          </div>
        </form>
      </section>
    </div>
  );
}
