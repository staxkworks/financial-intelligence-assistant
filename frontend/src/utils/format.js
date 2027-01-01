/**
 * Formatting, cleanup, and safe markdown rendering helpers for the financial UI.
 */

export function cleanMetricName(name = '') {
  return String(name).replace(/\s+/g, ' ').trim();
}

export function isPercentMetric(metricName = '') {
  const lower = String(metricName).toLowerCase();
  return lower.includes('(%)') || lower.includes('margin') || lower.includes('growth');
}

export function formatMetricValue(value, metricName = '') {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  if (isPercentMetric(metricName)) {
    return `${num.toLocaleString('en-IN', {
      minimumFractionDigits: Math.abs(num) % 1 === 0 ? 1 : 2,
      maximumFractionDigits: 2,
    })}%`;
  }
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: Math.abs(num) % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function formatSignedDelta(diff, metricName = '') {
  if (diff === null || diff === undefined || Number.isNaN(Number(diff))) {
    return '—';
  }
  const num = Number(diff);
  const sign = num > 0 ? '+' : '';
  if (isPercentMetric(metricName)) {
    return `${sign}${num.toLocaleString('en-IN', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} pp`;
  }
  return `${sign}${num.toLocaleString('en-IN', {
    minimumFractionDigits: Math.abs(num) % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(pct) {
  if (pct === null || pct === undefined || Number.isNaN(Number(pct))) {
    return '—';
  }
  const num = Number(pct);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toLocaleString('en-IN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatCompactNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '0';
  const num = Number(value);
  const abs = Math.abs(num);
  if (abs >= 100000) {
    return `${(num / 1000).toFixed(0)}k`;
  }
  if (abs >= 1000) {
    return `${(num / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  }
  return num.toLocaleString('en-IN', { maximumFractionDigits: 1 });
}

export function getCategoryStyle(category = '') {
  switch (category) {
    case 'Revenue':
      return {
        badge: 'bg-blue-50 text-blue-700 border-blue-200/80',
        dot: 'bg-blue-600',
        bar: '#2563eb',
      };
    case 'Net Profit':
      return {
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        dot: 'bg-emerald-600',
        bar: '#059669',
      };
    case 'Expenses':
      return {
        badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dot: 'bg-amber-500',
        bar: '#d97706',
      };
    case 'Assets':
      return {
        badge: 'bg-violet-50 text-violet-700 border-violet-200/80',
        dot: 'bg-violet-600',
        bar: '#7c3aed',
      };
    default:
      return {
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
        dot: 'bg-slate-500',
        bar: '#475569',
      };
  }
}

export function exportToCsv(filename, columns, rows) {
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val).replace(/\s+/g, ' ').trim();
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = columns.map(escape).join(',');
  const body = rows.map((row) => columns.map((col) => escape(row[col])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
