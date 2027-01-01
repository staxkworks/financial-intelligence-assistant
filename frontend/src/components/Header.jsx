/**
 * Top navigation header component.
 * Displays generic branding, tab switcher (Chat / Tables / Overview),
 * and live backend API connection status.
 */

import React from 'react';
import { FileSearch, MessageSquareText, Table2, LayoutDashboard } from 'lucide-react';

const TABS = [
  { id: 'chat', label: 'Document Chat', shortLabel: 'Chat', icon: MessageSquareText },
  { id: 'tables', label: 'Extracted Tables', shortLabel: 'Tables', icon: Table2 },
  { id: 'overview', label: 'Document Overview', shortLabel: 'Overview', icon: LayoutDashboard },
];

export default function Header({ tab, setTab, apiStatus }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-200/80 bg-white/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Generic app branding */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ink-900 via-ink-800 to-brand-700 text-white flex items-center justify-center shadow-sm shrink-0">
            <FileSearch className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold tracking-tight text-ink-900 truncate">
                Document Intelligence
              </h1>
              <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase bg-brand-50 text-brand-700 border border-brand-200/70">
                Any PDF
              </span>
            </div>
            <p className="hidden md:block text-xs text-ink-500 truncate">
              Upload any PDF and ask grounded questions with page citations
            </p>
          </div>
        </div>

        {/* Center segmented tabs */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center bg-ink-100/90 p-1 rounded-xl border border-ink-200/70"
        >
          {TABS.map(({ id, label, shortLabel, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`relative flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                  active
                    ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200/70'
                    : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? 'text-brand-600' : 'text-ink-400'}`}
                  strokeWidth={active ? 2.2 : 1.9}
                />
                <span className="hidden md:inline">{label}</span>
                <span className="md:hidden">{shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Backend status pill */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-ink-500 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium ${
              apiStatus === 'online'
                ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-700'
                : apiStatus === 'offline'
                ? 'bg-rose-50/70 border-rose-200/80 text-rose-700'
                : 'bg-ink-50 border-ink-200 text-ink-500'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiStatus === 'online'
                  ? 'bg-emerald-500'
                  : apiStatus === 'offline'
                  ? 'bg-rose-500'
                  : 'bg-ink-400 animate-pulse'
              }`}
            />
            {apiStatus === 'online'
              ? 'API Connected'
              : apiStatus === 'offline'
              ? 'API Offline'
              : 'Connecting'}
          </span>
        </div>
      </div>
    </header>
  );
}
