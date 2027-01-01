/**
 * Document Overview & Analytics view.
 * Dynamically displays metadata, word density per page (interactive SVG bar chart),
 * and detected sections/outline for ANY uploaded PDF.
 */

import React, { useState } from 'react';
import {
  FileText,
  BookOpen,
  Table2,
  AlignLeft,
  User,
  Layers,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { formatNumber, formatCompactNumber } from '../utils/format.js';

function PageDensityChart({ pageStats }) {
  const [hovered, setHovered] = useState(null);

  if (!pageStats || pageStats.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-ink-400">
        No page statistics available.
      </div>
    );
  }

  // Cap visible bars to first 40 pages to keep the chart crisp on very large PDFs
  const stats = pageStats.slice(0, 40);
  const maxWords = Math.max(...stats.map((p) => p.word_count || 0), 10);
  const W = 760;
  const H = 240;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 36;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const slotW = innerW / stats.length;
  const barW = Math.min(34, Math.max(6, slotW * 0.68));

  return (
    <div>
      <div className="w-full overflow-x-auto nice-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[460px] h-auto select-none">
          {[0, 0.5, 1].map((ratio, idx) => {
            const y = padT + innerH - ratio * innerH;
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={y}
                  y2={y}
                  stroke={idx === 0 ? '#cbd5e1' : '#e2e8f0'}
                  strokeDasharray={idx === 0 ? undefined : '3 4'}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-ink-400 text-[10px] font-mono">
                  {formatCompactNumber(Math.round(maxWords * ratio))}
                </text>
              </g>
            );
          })}

          {stats.map((p, idx) => {
            const barH = Math.max((p.word_count / maxWords) * innerH, 3);
            const x = padL + idx * slotW + (slotW - barW) / 2;
            const y = padT + innerH - barH;
            const active = hovered?.page_number === p.page_number;

            return (
              <g
                key={p.page_number}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(p)}
                onMouseLeave={() => setHovered(null)}
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={active ? '#1d4ed8' : p.table_count > 0 ? '#059669' : '#2563eb'}
                  opacity={hovered && !active ? 0.55 : 0.95}
                />
                {(stats.length <= 20 || idx % Math.ceil(stats.length / 12) === 0) && (
                  <text
                    x={x + barW / 2}
                    y={padT + innerH + 18}
                    textAnchor="middle"
                    className="fill-ink-500 text-[10px] font-mono"
                  >
                    p{p.page_number}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 min-h-[26px] flex items-center justify-center">
        {hovered ? (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-ink-900 text-white text-xs font-mono">
            <span>Page {hovered.page_number}</span>
            <span className="text-ink-400">·</span>
            <span>{formatNumber(hovered.word_count)} words</span>
            <span className="text-ink-400">·</span>
            <span>{hovered.table_count} tables</span>
          </div>
        ) : (
          <span className="text-[11px] text-ink-400">
            Green bars indicate pages containing extracted tables
            {pageStats.length > 40 ? ` (showing first 40 of ${pageStats.length} pages)` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

export default function TrendsView({ activeDoc, data, loading, error, onRetry }) {
  if (!activeDoc) {
    return (
      <div className="bg-white rounded-2xl border border-ink-200 p-12 text-center shadow-card">
        <FileText className="w-8 h-8 text-ink-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">No document selected</h3>
        <p className="text-sm text-ink-500 mt-1">
          Upload any PDF in the Document Chat tab to view its structure and derived metadata.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-ink-200" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-ink-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-card">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">Unable to load overview</h3>
        <p className="text-sm text-ink-500 mt-1">{error}</p>
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ink-900 text-white text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  const overview = data || activeDoc;
  const sections = overview.sections || [];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Derived Metadata Header */}
      <section className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-5">
        <h2 className="text-lg font-semibold tracking-tight text-ink-900">
          {overview.title || overview.filename}
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-brand-600" />
            {overview.entity || 'Unknown Author / Organization'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <FileText className="w-3.5 h-3.5 text-ink-400" />
            {overview.filename}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-ink-400" />
            Index: {overview.vector_indexed ? 'Vector + Keyword (isolated)' : 'Keyword (isolated)'}
          </span>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Pages" value={formatNumber(overview.num_pages)} icon={FileText} />
        <StatCard label="Total Words" value={formatNumber(overview.word_count)} icon={AlignLeft} />
        <StatCard label="Extracted Tables" value={formatNumber(overview.table_count)} icon={Table2} />
        <StatCard label="Detected Sections" value={formatNumber(sections.length)} icon={BookOpen} />
      </div>

      {/* Words per Page Chart */}
      <section className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-5">
        <h3 className="text-base font-semibold text-ink-900 mb-1">Content Density by Page</h3>
        <p className="text-xs text-ink-500 mb-4">Word count extracted per page across the document</p>
        <PageDensityChart pageStats={overview.page_stats} />
      </section>

      {/* Detected Sections */}
      <section className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-5">
        <h3 className="text-base font-semibold text-ink-900 mb-3">Detected Sections / Outline</h3>
        {sections.length === 0 ? (
          <p className="text-sm text-ink-400">No table of contents or headings detected in this PDF.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {sections.map((s, idx) => (
              <div
                key={`${s.title}-${idx}`}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-ink-50/80 border border-ink-200/70"
              >
                <span className="text-[13px] font-medium text-ink-800 truncate">{s.title}</span>
                <span className="font-mono text-[11px] text-ink-500 bg-white border border-ink-200 px-2 py-0.5 rounded-md shrink-0">
                  p.{s.page_number}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-500">{label}</span>
        <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-ink-900 font-mono tabular-nums">
        {value}
      </div>
    </div>
  );
}
