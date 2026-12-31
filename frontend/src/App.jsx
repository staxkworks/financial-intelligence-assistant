import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function App() {
  const [tab, setTab] = useState('chat');
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hello! Ask me anything about Infosys annual reports.', citations: [] }]);
  const [q, setQ] = useState('');
  const [load, setLoad] = useState(false);
  const [year, setYear] = useState('All');
  const [comp, setComp] = useState({ pivot_table: [], columns: [] });
  const [trends, setTrends] = useState({ trends: [] });

  useEffect(() => {
    if (tab === 'comp' && !comp.pivot_table.length) axios.get('/api/comparison').then(r => setComp(r.data));
    if (tab === 'trends' && !trends.trends.length) axios.get('/api/trends').then(r => setTrends(r.data));
  }, [tab]);

  const send = async (e) => {
    e.preventDefault();
    if (!q.trim() || load) return;
    const txt = q; setQ('');
    setMsgs(p => [...p, { role: 'user', content: txt }]);
    setLoad(true);
    try {
      const res = await axios.post('/api/chat', { question: txt, financial_year: year !== 'All' ? year : null });
      setMsgs(p => [...p, { role: 'assistant', content: res.data.answer, citations: res.data.citations || [] }]);
    } catch (err) {
      setMsgs(p => [...p, { role: 'assistant', content: `Error: ${err.message}`, citations: [] }]);
    } finally { setLoad(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-indigo-950 text-white p-4 flex justify-between items-center max-w-7xl mx-auto w-full rounded-b-xl">
        <h1 className="text-lg font-bold">Infosys Financial Intelligence</h1>
        <div className="flex space-x-2 bg-indigo-900 p-1 rounded-lg">
          <button onClick={() => setTab('chat')} className={`px-4 py-2 rounded text-sm ${tab === 'chat' ? 'bg-indigo-600' : ''}`}>Chat</button>
          <button onClick={() => setTab('comp')} className={`px-4 py-2 rounded text-sm ${tab === 'comp' ? 'bg-indigo-600' : ''}`}>Tables</button>
          <button onClick={() => setTab('trends')} className={`px-4 py-2 rounded text-sm ${tab === 'trends' ? 'bg-indigo-600' : ''}`}>Trends</button>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto p-4">
        {tab === 'chat' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-[calc(100vh-140px)]">
            <div className="bg-white p-4 rounded-xl shadow-sm border">
              <h3 className="font-semibold mb-2 text-sm">Year Filter</h3>
              <select value={year} onChange={e => setYear(e.target.value)} className="w-full border p-2 rounded text-sm">
                <option value="All">All Years</option>
                <option value="FY2026">FY2026</option>
                <option value="FY2025">FY2025</option>
                <option value="FY2024">FY2024</option>
              </select>
            </div>
            <div className="md:col-span-3 bg-white rounded-xl shadow-sm border flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {msgs.map((m, i) => (
                  <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-xl rounded-2xl p-3 text-sm ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-100 border'}`}>
                      <p className="whitespace-pre-wrap">{m.content}</p>
                      {m.citations?.length > 0 && (
                        <div className="mt-2 pt-2 border-t text-xs">
                          <b>Sources:</b> {m.citations.map((c, ci) => <span key={ci} className="block">• {c.source} ({c.financial_year}, p.{c.page_number})</span>)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {load && <div className="text-sm text-gray-500">Thinking...</div>}
              </div>
              <form onSubmit={send} className="p-3 border-t flex space-x-2">
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about Infosys financials..." className="flex-1 border rounded-lg px-3 py-2 text-sm" />
                <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium">Send</button>
              </form>
            </div>
          </div>
        )}
        {tab === 'comp' && (
          <div className="bg-white p-6 rounded-xl shadow-sm border">
            <h2 className="font-bold text-lg mb-4">Financial Tables</h2>
            <div className="overflow-x-auto border rounded">
              <table className="min-w-full divide-y text-sm">
                <thead className="bg-gray-100"><tr>{comp.columns.map(c => <th key={c} className="p-3 text-left">{c}</th>)}</tr></thead>
                <tbody className="divide-y bg-white">
                  {comp.pivot_table.map((r, i) => (<tr key={i}>{comp.columns.map(c => <td key={c} className="p-3">{r[c] ?? '-'}</td>)}</tr>))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {tab === 'trends' && (
          <div className="bg-white p-6 rounded-xl shadow-sm border">
            <h2 className="font-bold text-lg mb-4">YoY Trends</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {trends.trends.map((t, i) => (
                <div key={i} className="bg-gray-50 border p-4 rounded-xl">
                  <h4 className="font-bold text-sm mb-2">{t.Metric} ({t.Overall_Trend})</h4>
                  {t.YoY_Changes?.map((y, yi) => (
                    <div key={yi} className="text-xs bg-white p-1 rounded border mb-1">{y.from} ➔ {y.to}: <b>{y.pct_change}%</b></div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
