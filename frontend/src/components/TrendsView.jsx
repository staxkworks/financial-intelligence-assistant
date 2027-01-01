import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import {
  cleanMetricName,
  formatCompactNumber,
  formatMetricValue,
  formatPercent,
  formatSignedDelta,
  getCategoryStyle,
  isPercentMetric,
} from '../utils/format.js';

const SERIES_COLORS = ['#94a3b8', '#2563eb', '#0f172a', '#059669'];

function GroupedBarChart({ chartData, category }) {
  const [hovered, setHovered] = useState(null);

  const { metrics, years, maxVal, lookup } = useMemo(() => {
    const filtered = chartData.filter(
      (d) =>
        d.Category === category &&
        !isPercentMetric(d.Metric) &&
        d.Value !== null &&
        d.Value !== undefined
    );
    const metricSet = new Map();
    const yearSet = new Set();
    const map = new Map();
    let max = 0;

    filtered.forEach((d) => {
      const mClean = cleanMetricName(d.Metric);
      const yr = String(d.Financial_Year);
      const val = Number(d.Value);
      if (Number.isNaN(val)) return;
      metricSet.set(mClean, true);
      yearSet.add(yr);
      const key = `${mClean}__${yr}`;
      map.set(key, val);
      if (val > max) max = val;
    });

    return {
      metrics: Array.from(metricSet.keys()),
      years: Array.from(yearSet).sort(),
      maxVal: max > 0 ? max * 1.15 : 100,
      lookup: map,
    };
  }, [chartData, category]);

  if (metrics.length === 0 || years.length === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-ink-400 text-sm">
        <BarChart3 className="w-7 h-7 mb-2 opacity-50" />
        No absolute numeric series available for charting in {category}.
      </div>
    );
  }

  const W = 760;
  const H = 290;
  const padL = 62;
  const padR = 24;
  const padT = 20;
  const padB = 64;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const ticks = 4;
  const groupW = innerW / metrics.length;
  const barGap = 8;
  const maxBarW = 46;
  const barW = Math.min(maxBarW, (groupW * 0.62 - barGap * (years.length - 1)) / years.length);

  const wrapLabel = (label, maxChars = 16) => {
    const words = label.split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
      if (lines.length === 2) break;
    }
    if (lines.length < 2 && current) lines.push(current);
    // Truncate only the second line if it overflows or words remained
    const joined = lines.join(' ');
    if (joined.length < label.length && lines.length > 0) {
      const last = lines[lines.length - 1];
      lines[lines.length - 1] =
        last.length > maxChars - 1 ? `${last.slice(0, maxChars - 2)}…` : `${last}…`;
    }
    return lines;
  };

  const showDirectLabels = metrics.length <= 3;

  return (
    <div className="relative">
      {/* Legend */}
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div className="text-xs text-ink-500">
          Grouped comparison by financial year <span className="text-ink-400">(₹ crore)</span>
        </div>
        <div className="flex items-center gap-4">
          {years.map((yr, yi) => (
            <div key={yr} className="flex items-center gap-1.5 text-xs font-medium text-ink-700">
              <span
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: SERIES_COLORS[yi % SERIES_COLORS.length] }}
              />
              <span className="font-mono">FY {yr}</span>
            </div>
          ))}
        </div>
      </div>

      {/* SVG Chart */}
      <div className="w-full overflow-x-auto nice-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px] h-auto select-none">
          {/* Horizontal Gridlines & Y-Axis Labels */}
          {Array.from({ length: ticks + 1 }).map((_, idx) => {
            const ratio = idx / ticks;
            const y = padT + innerH - ratio * innerH;
            const val = maxVal * ratio;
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
                <text
                  x={padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-ink-400 text-[10px] font-mono"
                >
                  {formatCompactNumber(val)}
                </text>
              </g>
            );
          })}

          {/* Grouped Bars */}
          {metrics.map((m, mi) => {
            const totalBarsW = years.length * barW + (years.length - 1) * barGap;
            const groupStart = padL + mi * groupW + (groupW - totalBarsW) / 2;
            const groupCenter = padL + mi * groupW + groupW / 2;
            const isGroupHovered = hovered?.metric === m;

            return (
              <g key={m}>
                {/* Subtle hover backdrop */}
                {isGroupHovered && (
                  <rect
                    x={padL + mi * groupW + 6}
                    y={padT}
                    width={groupW - 12}
                    height={innerH}
                    rx={8}
                    fill="#eff6ff"
                    opacity={0.75}
                  />
                )}

                {years.map((yr, yi) => {
                  const val = lookup.get(`${m}__${yr}`) ?? 0;
                  const barH = Math.max((val / maxVal) * innerH, 2);
                  const x = groupStart + yi * (barW + barGap);
                  const y = padT + innerH - barH;
                  const color = SERIES_COLORS[yi % SERIES_COLORS.length];

                  return (
                    <g
                      key={yr}
                      className="cursor-pointer"
                      onMouseEnter={() =>
                        setHovered({
                          metric: m,
                          year: yr,
                          value: val,
                          x: x + barW / 2,
                          y,
                        })
                      }
                      onMouseLeave={() => setHovered(null)}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={5}
                        fill={color}
                        opacity={hovered && !isGroupHovered ? 0.55 : 1}
                        className="transition-opacity duration-150"
                      />
                      {showDirectLabels && (
                        <text
                          x={x + barW / 2}
                          y={y - 6}
                          textAnchor="middle"
                          className="fill-ink-500 text-[9.5px] font-mono font-medium"
                        >
                          {formatCompactNumber(val)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* X-Axis label (wrapped cleanly up to 2 lines) */}
                <text
                  x={groupCenter}
                  y={padT + innerH + 18}
                  textAnchor="middle"
                  className="fill-ink-600 text-[10.5px] font-medium"
                >
                  {wrapLabel(m, Math.max(15, Math.floor(groupW / 6.8))).map((line, li) => (
                    <tspan key={li} x={groupCenter} dy={li === 0 ? 0 : 13}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Hover Tooltip Bar */}
      <div className="mt-2 min-h-[28px] flex items-center justify-center">
        {hovered ? (
          <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-ink-900 text-white text-xs shadow-sm animate-fade-up">
            <span className="font-medium truncate max-w-[260px]">{hovered.metric}</span>
            <span className="text-ink-400">·</span>
            <span className="font-mono text-brand-200">FY {hovered.year}</span>
            <span className="text-ink-400">·</span>
            <span className="font-mono font-semibold tabular-nums">
              ₹ {formatMetricValue(hovered.value, hovered.metric)} Cr
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-ink-400">
            Hover any bar to inspect exact reported figures
          </span>
        )}
      </div>
    </div>
  );
}

export default function TrendsView({ data, loading, error, onRetry }) {
  const categories = data?.categories || [];
  const trends = data?.trends || [];
  const chartData = data?.chart_data || [];

  const [chartCategory, setChartCategory] = useState('Revenue');
  const [cardCategory, setCardCategory] = useState('All');
  const [directionFilter, setDirectionFilter] = useState('All');

  const activeChartCat = categories.includes(chartCategory)
    ? chartCategory
    : categories.includes('Revenue')
    ? 'Revenue'
    : categories[0] || 'Revenue';

  const summary = useMemo(() => {
    let inc = 0;
    let dec = 0;
    let stable = 0;
    trends.forEach((t) => {
      if (t.Overall_Trend === 'Increasing') inc += 1;
      else if (t.Overall_Trend === 'Decreasing') dec += 1;
      else stable += 1;
    });
    return { total: trends.length, inc, dec, stable };
  }, [trends]);

  const filteredTrends = useMemo(() => {
    return trends.filter((t) => {
      const catOk = cardCategory === 'All' || t.Category === cardCategory;
      const dirOk = directionFilter === 'All' || t.Overall_Trend === directionFilter;
      return catOk && dirOk;
    });
  }, [trends, cardCategory, directionFilter]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-80 rounded-2xl bg-white border border-ink-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-white border border-ink-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-card">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-ink-900">Unable to load trend analytics</h3>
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
    <div className="space-y-6 animate-fade-up">
      {/* Interactive Chart Card */}
      <section className="bg-white rounded-2xl border border-ink-200/90 shadow-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink-900">
              Year-over-Year Comparison Chart
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              Select a financial category to compare extracted annual report figures
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-ink-100/80 p-1 rounded-xl border border-ink-200/60">
            {categories.map((cat) => {
              const active = activeChartCat === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setChartCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200/60'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <GroupedBarChart chartData={chartData} category={activeChartCat} />
      </section>

      {/* YoY Trend Breakdown Header & Filters */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink-900">YoY Trend Highlights</h3>
            <p className="text-xs text-ink-500">
              <span className="font-medium text-emerald-700">{summary.inc} increasing</span>
              {' · '}
              <span className="font-medium text-rose-700">{summary.dec} decreasing</span>
              {summary.stable > 0 && (
                <>
                  {' · '}
                  <span className="font-medium text-ink-600">{summary.stable} stable</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Direction filter */}
            <div className="flex items-center gap-1 bg-white border border-ink-200 rounded-xl p-1">
              {['All', 'Increasing', 'Decreasing'].map((dir) => (
                <button
                  key={dir}
                  onClick={() => setDirectionFilter(dir)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    directionFilter === dir
                      ? 'bg-ink-900 text-white'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>

            {/* Category dropdown */}
            <select
              value={cardCategory}
              onChange={(e) => setCardCategory(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl border border-ink-200 bg-white text-ink-700 outline-none focus:border-brand-500"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Trend Cards Grid */}
        {filteredTrends.length === 0 ? (
          <div className="bg-white rounded-2xl border border-ink-200 p-10 text-center text-sm text-ink-400">
            No trend cards match the selected filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTrends.map((t, idx) => {
              const name = cleanMetricName(t.Metric);
              const catStyle = getCategoryStyle(t.Category);
              const isUp = t.Overall_Trend === 'Increasing';
              const isDown = t.Overall_Trend === 'Decreasing';

              return (
                <article
                  key={`${t.Category}-${name}-${idx}`}
                  className="bg-white rounded-2xl border border-ink-200/90 shadow-card hover:shadow-soft hover:border-ink-300/90 transition-all p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${catStyle.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
                        {t.Category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                          isUp
                            ? 'bg-emerald-50 text-emerald-700'
                            : isDown
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-ink-100 text-ink-600'
                        }`}
                      >
                        {isUp ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : isDown ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : (
                          <Minus className="w-3 h-3" />
                        )}
                        {t.Overall_Trend}
                      </span>
                    </div>

                    <h4 className="text-[13.5px] font-semibold text-ink-900 leading-snug">
                      {name}
                    </h4>
                  </div>

                  {/* YoY Changes List */}
                  <div className="space-y-1.5">
                    {t.YoY_Changes && t.YoY_Changes.length > 0 ? (
                      t.YoY_Changes.map((y, yi) => {
                        const positive = y.pct_change !== null && y.pct_change > 0;
                        const negative = y.pct_change !== null && y.pct_change < 0;
                        return (
                          <div
                            key={yi}
                            className="flex items-center justify-between gap-2 rounded-xl bg-ink-50/90 border border-ink-200/70 px-3 py-2"
                          >
                            <div>
                              <div className="text-[11px] font-mono font-medium text-ink-600">
                                {y.from} → {y.to}
                              </div>
                              <div className="text-[11px] font-mono text-ink-400 tabular-nums mt-0.5">
                                Δ {formatSignedDelta(y.diff, name)}
                                {!isPercentMetric(name) && ' Cr'}
                              </div>
                            </div>
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums px-2 py-1 rounded-lg ${
                                positive
                                  ? 'bg-emerald-100/80 text-emerald-800'
                                  : negative
                                  ? 'bg-rose-100/80 text-rose-800'
                                  : 'bg-ink-200/70 text-ink-700'
                              }`}
                            >
                              {formatPercent(y.pct_change)}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-xs text-ink-400 italic py-1">
                        Single-year figure only
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
