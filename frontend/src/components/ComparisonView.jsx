import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Table2,
  Layers,
  CalendarRange,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  cleanMetricName,
  formatMetricValue,
  formatPercent,
  getCategoryStyle,
  exportToCsv,
  isPercentMetric,
} from '../utils/format.js';

export default function ComparisonView({ data, loading, error, onRetry }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'Category', direction: 'asc' });

  const columns = data?.columns || [];
  const rawRows = data?.pivot_table || [];
  const categories = data?.categories || [];

  const yearColumns = useMemo(
    () =>
      columns
        .filter((c) => /^\d{4}$/.test(String(c)))
        .sort((a, b) => Number(a) - Number(b)),
    [columns]
  );

  const prevYear = yearColumns.length >= 2 ? yearColumns[yearColumns.length - 2] : null;
  const latestYear = yearColumns.length >= 1 ? yearColumns[yearColumns.length - 1] : null;

  const enrichedRows = useMemo(() => {
    return rawRows.map((row) => {
      let yoyPct = null;
      if (prevYear && latestYear) {
        const prev = Number(row[prevYear]);
        const curr = Number(row[latestYear]);
        if (!Number.isNaN(prev) && !Number.isNaN(curr) && prev !== 0) {
          yoyPct = ((curr - prev) / Math.abs(prev)) * 100;
        }
      }
      return {
        ...row,
        _cleanMetric: cleanMetricName(row.Metric),
        _yoyPct: yoyPct,
      };
    });
  }, [rawRows, prevYear, latestYear]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = enrichedRows.filter((row) => {
      const catOk = selectedCategory === 'All' || row.Category === selectedCategory;
      const qOk =
        !q ||
        row._cleanMetric.toLowerCase().includes(q) ||
        String(row.Category || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!sortConfig.key) return list;
    return [...list].sort((a, b) => {
      const dir = sortConfig.direction === 'asc' ? 1 : -1;
      const k = sortConfig.key;
      const va = k === 'Metric' ? a._cleanMetric : k === '_yoyPct' ? a._yoyPct : a[k];
      const vb = k === 'Metric' ? b._cleanMetric : k === '_yoyPct' ? b._yoyPct : b[k];
      if (va === null || va === undefined || Number.isNaN(va)) return 1;
      if (vb === null || vb === undefined || Number.isNaN(vb)) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [enrichedRows, selectedCategory, query, sortConfig]);

  const toggleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: yearColumns.includes(key) || key === '_yoyPct' ? 'desc' : 'asc' }
    );
  };

  const handleExport = () => {
    const exportRows = filteredRows.map((r) => ({ ...r, Metric: r._cleanMetric }));
    exportToCsv('infosys_financial_comparison.csv', columns, exportRows);
  };

  // Summary metrics
  const kpiRevenue = useMemo(
    () =>
      enrichedRows.find(
        (r) => r.Category === 'Revenue' && r._cleanMetric.toLowerCase() === 'revenue'
      ),
    [enrichedRows]
  );
  const kpiProfit = useMemo(
    () =>
      enrichedRows.find(
        (r) =>
          r.Category === 'Net Profit' && r._cleanMetric.toLowerCase().includes('profit for the year')
      ),
    [enrichedRows]
  );

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-ink-200" />
          ))}
        </div>
        <div className="h-96 rounded-2xl bg-white border border-ink-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-card">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">Unable to load financial tables</h3>
        <p className="text-sm text-ink-500 mt-1 max-w-md mx-auto">{error}</p>
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ink-900 text-white text-sm font-medium hover:bg-ink-800 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Extracted Metrics"
          value={String(rawRows.length)}
          meta={`${categories.length} financial categories`}
          icon={Table2}
          accent="blue"
        />
        <KpiCard
          label="Years Covered"
          value={yearColumns.length ? yearColumns.join(' – ') : '—'}
          meta="Structured annual report data"
          icon={CalendarRange}
          accent="violet"
        />
        <KpiCard
          label={kpiRevenue && latestYear ? `Revenue (${latestYear})` : 'Categories'}
          value={
            kpiRevenue && latestYear
              ? `₹ ${formatMetricValue(kpiRevenue[latestYear], kpiRevenue.Metric)} Cr`
              : String(categories.length)
          }
          delta={kpiRevenue?._yoyPct}
          meta={prevYear ? `vs FY${prevYear}` : 'Multi-year pivot'}
          icon={Layers}
          accent="emerald"
        />
        <KpiCard
          label={kpiProfit && latestYear ? `Net Profit (${latestYear})` : 'Filtered Rows'}
          value={
            kpiProfit && latestYear
              ? `₹ ${formatMetricValue(kpiProfit[latestYear], kpiProfit.Metric)} Cr`
              : String(filteredRows.length)
          }
          delta={kpiProfit?._yoyPct}
          meta={prevYear ? `vs FY${prevYear}` : 'Currently visible'}
          icon={Layers}
          accent="amber"
        />
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-ink-200/80 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink-900">
                Multi-Year Financial Comparison
              </h2>
              <p className="text-xs text-ink-500 mt-0.5">
                Reported values in ₹ crore unless labeled as percentage (%)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search metrics…"
                  className="w-full pl-9 pr-3 py-2 text-[13px] rounded-xl border border-ink-200 bg-ink-50/70 focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none transition-all"
                />
              </div>
              <button
                onClick={handleExport}
                disabled={filteredRows.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-[13px] font-medium text-ink-700 disabled:opacity-40 transition-colors shrink-0"
              >
                <Download className="w-4 h-4 text-ink-500" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center flex-wrap gap-1.5">
            {['All', ...categories].map((cat) => {
              const active = selectedCategory === cat;
              const style = getCategoryStyle(cat);
              const count =
                cat === 'All'
                  ? rawRows.length
                  : rawRows.filter((r) => r.Category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    active
                      ? 'bg-ink-900 text-white border-ink-900 shadow-sm'
                      : 'bg-white text-ink-600 border-ink-200 hover:border-ink-300 hover:text-ink-900'
                  }`}
                >
                  {cat !== 'All' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : style.dot}`}
                    />
                  )}
                  <span>{cat}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? 'text-ink-300' : 'text-ink-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto nice-scroll">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-ink-50/90 border-b border-ink-200 text-left">
                {columns.map((col) => {
                  const isNumeric = yearColumns.includes(col);
                  const active = sortConfig.key === col;
                  return (
                    <th
                      key={col}
                      onClick={() => toggleSort(col)}
                      className={`px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-500 cursor-pointer select-none hover:text-ink-900 transition-colors whitespace-nowrap ${
                        isNumeric ? 'text-right' : 'text-left'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          isNumeric ? 'justify-end' : ''
                        }`}
                      >
                        {isNumeric ? `FY ${col}` : col}
                        {active ? (
                          sortConfig.direction === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-brand-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-brand-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-ink-300" />
                        )}
                      </span>
                    </th>
                  );
                })}
                {prevYear && latestYear && (
                  <th
                    onClick={() => toggleSort('_yoyPct')}
                    className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-500 text-right cursor-pointer select-none hover:text-ink-900 transition-colors whitespace-nowrap"
                  >
                    <span className="inline-flex items-center justify-end gap-1.5">
                      YoY Change
                      {sortConfig.key === '_yoyPct' ? (
                        sortConfig.direction === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-brand-600" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-brand-600" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-ink-300" />
                      )}
                    </span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 text-[13.5px]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (prevYear && latestYear ? 1 : 0)}
                    className="px-5 py-14 text-center text-sm text-ink-400"
                  >
                    No metrics match your current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const style = getCategoryStyle(row.Category);
                  const pctMetric = isPercentMetric(row._cleanMetric);
                  return (
                    <tr
                      key={`${row.Category}-${row._cleanMetric}-${idx}`}
                      className="hover:bg-brand-50/35 transition-colors"
                    >
                      {columns.map((col) => {
                        if (col === 'Category') {
                          return (
                            <td key={col} className="px-5 py-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${style.badge}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                                {row[col]}
                              </span>
                            </td>
                          );
                        }
                        if (col === 'Metric') {
                          return (
                            <td
                              key={col}
                              className="px-5 py-3.5 font-medium text-ink-900 max-w-md leading-snug"
                            >
                              {row._cleanMetric}
                            </td>
                          );
                        }
                        return (
                          <td
                            key={col}
                            className={`px-5 py-3.5 text-right font-mono text-[13px] tabular-nums whitespace-nowrap ${
                              col === latestYear
                                ? 'font-semibold text-ink-900'
                                : 'text-ink-600'
                            }`}
                          >
                            {!pctMetric && row[col] !== null && row[col] !== undefined && (
                              <span className="text-ink-400 mr-0.5 text-[11px]">₹</span>
                            )}
                            {formatMetricValue(row[col], row._cleanMetric)}
                          </td>
                        );
                      })}
                      {prevYear && latestYear && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {row._yoyPct !== null ? (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-xs font-semibold tabular-nums ${
                                row._yoyPct > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : row._yoyPct < 0
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-ink-100 text-ink-600'
                              }`}
                            >
                              {formatPercent(row._yoyPct)}
                            </span>
                          ) : (
                            <span className="text-ink-300">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer summary */}
        <div className="px-5 py-3 border-t border-ink-200/70 bg-ink-50/40 flex items-center justify-between text-xs text-ink-500">
          <span>
            Showing <strong className="text-ink-800">{filteredRows.length}</strong> of{' '}
            <strong className="text-ink-800">{rawRows.length}</strong> metrics
          </span>
          <span className="hidden sm:inline">Click any column header to sort</span>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, meta, delta, icon: Icon, accent }) {
  const accentMap = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  };

  return (
    <div className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-500">{label}</span>
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${accentMap[accent]}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <div className="text-xl font-semibold tracking-tight text-ink-900 font-mono tabular-nums truncate">
          {value}
        </div>
        {delta !== null && delta !== undefined && (
          <span
            className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
              delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {formatPercent(delta)}
          </span>
        )}
      </div>
      <div className="text-[11px] text-ink-400 mt-1">{meta}</div>
    </div>
  );
}
