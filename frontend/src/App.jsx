/**
 * Main application shell.
 * Manages uploaded documents, active `doc_id`, tab switching, and lazy-loading
 * of per-document tables and overview analytics.
 */

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Header from './components/Header.jsx';
import ChatView from './components/ChatView.jsx';
import ComparisonView from './components/ComparisonView.jsx';
import TrendsView from './components/TrendsView.jsx';

export default function App() {
  const [tab, setTab] = useState('chat');
  const [apiStatus, setApiStatus] = useState('connecting');

  // Uploaded documents state (each PDF is strictly isolated by doc_id)
  const [documents, setDocuments] = useState([]);
  const [activeDocId, setActiveDocId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  // Per-document tables state
  const [tablesData, setTablesData] = useState(null);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [tablesError, setTablesError] = useState(null);

  // Per-document overview state
  const [overviewData, setOverviewData] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState(null);

  const activeDoc = documents.find((d) => d.doc_id === activeDocId) || null;

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await axios.get('/api/documents', { timeout: 8000 });
      const list = res.data.documents || [];
      setDocuments(list);
      setApiStatus('online');
      setActiveDocId((curr) => (curr && list.some((d) => d.doc_id === curr) ? curr : list[0]?.doc_id || null));
    } catch {
      setApiStatus('offline');
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const fetchTables = useCallback(async (docId) => {
    if (!docId) return;
    setTablesLoading(true);
    setTablesError(null);
    try {
      const res = await axios.get(`/api/documents/${docId}/tables`, { timeout: 10000 });
      setTablesData(res.data);
    } catch (err) {
      setTablesError(err.response?.data?.detail || err.message || 'Failed to load tables.');
    } finally {
      setTablesLoading(false);
    }
  }, []);

  const fetchOverview = useCallback(async (docId) => {
    if (!docId) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await axios.get(`/api/documents/${docId}`, { timeout: 10000 });
      setOverviewData(res.data);
    } catch (err) {
      setOverviewError(err.response?.data?.detail || err.message || 'Failed to load overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  // Refresh derived views whenever the active document changes
  useEffect(() => {
    setTablesData(null);
    setOverviewData(null);
    setTablesError(null);
    setOverviewError(null);
  }, [activeDocId]);

  useEffect(() => {
    if (tab === 'tables' && activeDocId && !tablesData && !tablesLoading && !tablesError) {
      fetchTables(activeDocId);
    }
    if (tab === 'overview' && activeDocId && !overviewData && !overviewLoading && !overviewError) {
      fetchOverview(activeDocId);
    }
  }, [tab, activeDocId, tablesData, tablesLoading, tablesError, overviewData, overviewLoading, overviewError, fetchTables, fetchOverview]);

  const handleUploadFile = async (file) => {
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Please select a valid .pdf file.');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const newDoc = res.data;
      setDocuments((prev) => [newDoc, ...prev.filter((d) => d.doc_id !== newDoc.doc_id)]);
      setActiveDocId(newDoc.doc_id);
      setApiStatus('online');
    } catch (err) {
      setUploadError(err.response?.data?.detail || err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    try {
      await axios.delete(`/api/documents/${docId}`);
    } catch {
      // Remove locally even if already deleted on server
    }
    setDocuments((prev) => {
      const remaining = prev.filter((d) => d.doc_id !== docId);
      if (activeDocId === docId) {
        setActiveDocId(remaining[0]?.doc_id || null);
      }
      return remaining;
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] text-ink-900">
      <Header tab={tab} setTab={setTab} apiStatus={apiStatus} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {tab === 'chat' && (
          <ChatView
            documents={documents}
            activeDoc={activeDoc}
            onSelectDoc={setActiveDocId}
            onUploadFile={handleUploadFile}
            onDeleteDoc={handleDeleteDoc}
            uploading={uploading}
            uploadError={uploadError}
          />
        )}
        {tab === 'tables' && (
          <ComparisonView
            activeDoc={activeDoc}
            data={tablesData}
            loading={tablesLoading}
            error={tablesError}
            onRetry={() => fetchTables(activeDocId)}
          />
        )}
        {tab === 'overview' && (
          <TrendsView
            activeDoc={activeDoc}
            data={overviewData}
            loading={overviewLoading}
            error={overviewError}
            onRetry={() => fetchOverview(activeDocId)}
          />
        )}
      </main>
    </div>
  );
}
