/**
 * Generic formatting and CSV export helpers for any uploaded PDF document.
 */

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0';
  }
  return Number(value).toLocaleString();
}

export function formatCompactNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '0';
  const num = Number(value);
  const abs = Math.abs(num);
  if (abs >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${(num / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return String(num);
}

export function safeFilename(name = 'document') {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'document';
}

export function exportTableToCsv(filename, headers, rows) {
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val).replace(/\s+/g, ' ').trim();
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escape).join(',');
  const bodyLines = rows.map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([`${headerLine}\n${bodyLines}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
