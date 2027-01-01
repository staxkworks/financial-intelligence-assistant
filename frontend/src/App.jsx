import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Header from './components/Header.jsx';
import ChatView from './components/ChatView.jsx';
import ComparisonView from './components/ComparisonView.jsx';
import TrendsView from './components/TrendsView.jsx';

export default function App() {
  const [tab, setTab] = useState('chat');
  const [apiStatus, setApiStatus] = useState('connecting');

  const [compData, setCompData] = useState({ pivot_table: [], columns: [], categories: [] });
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState(null);
  const [compLoaded, setCompLoaded] = useState(false);

  const [trendsData, setTrendsData] = useState({ trends: [], chart_data: [], categories: [] });
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState(null);
  const [trendsLoaded, setTrendsLoaded] = useState(false);

  const fetchComparison = useCallback(async () => {
    setCompLoading(true);
    setCompError(null);
    try {
      const res = await axios.get('/api/comparison', { timeout: 10000 });
      setCompData(res.data);
      setCompLoaded(true);
      setApiStatus('online');
    } catch (err) {
      setCompError(err.response?.data?.detail || err.message || 'Backend request failed.');
      setApiStatus('offline');
    } finally {
      setCompLoading(false);
    }
  }, []);

  const fetchTrends = useCallback(async () => {
    setTrendsLoading(true);
    setTrendsError(null);
    try {
      const res = await axios.get('/api/trends', { timeout: 10000 });
      setTrendsData(res.data);
      setTrendsLoaded(true);
      setApiStatus('online');
    } catch (err) {
      setTrendsError(err.response?.data?.detail || err.message || 'Backend request failed.');
      setApiStatus('offline');
    } finally {
      setTrendsLoading(false);
    }
  }, []);

  // Probe API health and preload comparison data on mount
  useEffect(() => {
    fetchComparison();
  }, [fetchComparison]);

  // Lazy-load trends when opening the Trends tab (avoid infinite retry on error)
  useEffect(() => {
    if (tab === 'trends' && !trendsLoaded && !trendsLoading && !trendsError) {
      fetchTrends();
    }
  }, [tab, trendsLoaded, trendsLoading, trendsError, fetchTrends]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] text-ink-900">
      <Header tab={tab} setTab={setTab} apiStatus={apiStatus} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {tab === 'chat' && <ChatView />}
        {tab === 'comp' && (
          <ComparisonView
            data={compData}
            loading={compLoading}
            error={compError}
            onRetry={fetchComparison}
          />
        )}
        {tab === 'trends' && (
          <TrendsView
            data={trendsData}
            loading={trendsLoading}
            error={trendsError}
            onRetry={fetchTrends}
          />
        )}
      </main>
    </div>
  );
}
