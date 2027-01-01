/**
 * Extracted Tables view for the currently selected PDF.
 * Works dynamically with tables from ANY document (research papers, manuals,
 * contracts, reports, etc.) with search and CSV export.
 */

import React, { useMemo, useState, useEffect } from 'react';
import { Search, Download, Table2, AlertCircle, RefreshCw } from 'lucide-react';
import { exportTableToCsv, safeFilename } from '../utils/format.js';

export default function ComparisonView({ activeDoc, data, loading, error, onRetry }) {
  const tables = data?.tables || [];
  const [selectedId, setSelectedId] = useState(tables[0]?.id || '');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setSelectedId(tables[0]?.id || '');
    setQuery('');
  }, [activeDoc?.doc_id, tables.length]);

  const activeTable = useMemo(
    () => tables.find((t) => t.id === selectedId) || tables[0] || null,
    [tables, selectedId]
  );

  const filteredRows = useMemo(() => {
    if (!activeTable) return [];
    const q = query.trim().toLowerCase();
    if (!q) return activeTable.rows || [];
    return (activeTable.rows || []).filter((row) =>
      row.some((cell) => String(cell || '').toLowerCase().includes(q))
    );
  }, [activeTable, query]);

  if (!activeDoc) {
    return (
      <div className="bg-white rounded-2xl border border-ink-200 p-12 text-center shadow-card">
        <Table2 className="w-8 h-8 text-ink-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">No document selected</h3>
        <p className="text-sm text-ink-500 mt-1">
          Upload a PDF in the Document Chat tab to inspect its extracted tables.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-20 rounded-2xl bg-white border border-ink-200" />
        <div className="h-80 rounded-2xl bg-white border border-ink-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-card">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">Unable to load extracted tables</h3>
        <p className="text-sm text-ink-500 mt-1">{error}</p>
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-ink-200 p-12 text-center shadow-card">
        <Table2 className="w-8 h-8 text-ink-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">No structured tables detected</h3>
        <p className="text-sm text-ink-500 mt-1 max-w-md mx-auto">
          No bordered tables were detected in <strong>{activeDoc.title || activeDoc.filename}</strong>.
          You can still ask questions about all text content in the chat tab.
        </p>
      </div>
    );
  }

  const handleExport = () => {
    if (!activeTable) return;
    const fname = `${safeFilename(activeDoc.title || activeDoc.filename)}_${activeTable.id}.csv`;
    exportTableToCsv(fname, activeTable.headers, filteredRows);
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-ink-200/80 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink-900">
                Extracted Tables
              </h2>
              <p className="text-xs text-ink-500 mt-0.5">
                {tables.length} {tables.length === 1 ? 'table' : 'tables'} extracted from{' '}
                <strong className="text-ink-700">{activeDoc.title || activeDoc.filename}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter rows…"
                  className="w-full pl-9 pr-3 py-2 text-[13px] rounded-xl border border-ink-200 bg-ink-50/70 focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none"
                />
              </div>
              <button
                onClick={handleExport}
                disabled={filteredRows.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-[13px] font-medium text-ink-700 disabled:opacity-40 shrink-0"
              >
                <Download className="w-4 h-4 text-ink-500" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            </div>
          </div>

          {/* Table selector chips */}
          <div className="flex flex-wrap gap-1.5">
            {tables.map((t) => {
              const active = activeTable?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    active
                      ? 'bg-ink-900 text-white border-ink-900 shadow-sm'
                      : 'bg-white text-ink-600 border-ink-200 hover:border-ink-300'
                  }`}
                >
                  {t.name}
                  <span className={`ml-1.5 font-mono text-[10px] ${active ? 'text-ink-300' : 'text-ink-400'}`}>
                    {t.row_count}r
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Table */}
        <div className="overflow-x-auto nice-scroll">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-ink-50/90 border-b border-ink-200">
                {activeTable?.headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-600 whitespace-nowrap"
                  >
                    {h || `Column ${hi + 1}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-[13px]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeTable?.headers.length || 1}
                    className="px-4 py-12 text-center text-sm text-ink-400"
                  >
                    No rows match your search filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-brand-50/30 transition-colors">
                    {activeTable.headers.map((_, ci) => (
                      <td key={ci} className="px-4 py-3 text-ink-800 tabular-nums">
                        {row[ci] || '—'}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-ink-200/70 bg-ink-50/40 text-xs text-ink-500">
          Showing <strong className="text-ink-800">{filteredRows.length}</strong> of{' '}
          <strong className="text-ink-800">{activeTable?.row_count || 0}</strong> rows · Source page{' '}
          <strong className="font-mono text-ink-800">{activeTable?.page_number}</strong>
        </div>
      </div>
    </div>
  );
}
