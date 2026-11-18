import React, { useState, useEffect, useCallback } from 'react';
import Sidebar, { LAYERS } from './components/Sidebar';
import Header from './components/Header';
import BronzeView from './components/BronzeView';
import SilverView from './components/SilverView';
import GoldView from './components/GoldView';
import AiView from './components/AiView';
import WebAppView from './components/WebAppView';
import ErrorModal from './components/ErrorModal';

export default function App() {
  const [currentLayer, setCurrentLayer] = useState('bronze');
  const [currentSub, setCurrentSub] = useState('telemetry');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedError, setSelectedError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [countdown, setCountdown] = useState(5);

  // Data states
  const [bronzeSummary, setBronzeSummary] = useState(null);
  const [bronzeRuns, setBronzeRuns] = useState([]);
  const [bronzeErrors, setBronzeErrors] = useState([]);
  const [bronzePartitions, setBronzePartitions] = useState([]);
  const [silverData, setSilverData] = useState(null);
  const [goldData, setGoldData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [webAppData, setWebAppData] = useState(null);

  const fetchLayerData = useCallback(async () => {
    try {
      setIsRefreshing(true);
      // Fetch all layer summaries in parallel
      const [bSummaryRes, bRunsRes, bErrorsRes, bPartsRes, sRes, gRes, aRes, wRes] = await Promise.allSettled([
        fetch('/api/bronze/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/bronze/runs?limit=25').then(r => r.ok ? r.json() : []),
        fetch('/api/bronze/errors?limit=50').then(r => r.ok ? r.json() : []),
        fetch('/api/bronze/partitions').then(r => r.ok ? r.json() : []),
        fetch('/api/silver/summary').then(r => r.ok ? r.json() : fetch('/api/layers/silver/summary').then(r2 => r2.ok ? r2.json() : null)),
        fetch('/api/layers/gold/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/layers/ai/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/layers/webapp/summary').then(r => r.ok ? r.json() : null),
      ]);

      if (bSummaryRes.status === 'fulfilled' && bSummaryRes.value) setBronzeSummary(bSummaryRes.value);
      if (bRunsRes.status === 'fulfilled' && bRunsRes.value) setBronzeRuns(bRunsRes.value);
      if (bErrorsRes.status === 'fulfilled' && bErrorsRes.value) setBronzeErrors(bErrorsRes.value);
      if (bPartsRes.status === 'fulfilled' && bPartsRes.value) setBronzePartitions(bPartsRes.value);
      if (sRes.status === 'fulfilled' && sRes.value) setSilverData(sRes.value);
      if (gRes.status === 'fulfilled' && gRes.value) setGoldData(gRes.value);
      if (aRes.status === 'fulfilled' && aRes.value) setAiData(aRes.value);
      if (wRes.status === 'fulfilled' && wRes.value) setWebAppData(wRes.value);
    } catch (err) {
      console.error('Error fetching telemetry:', err);
    } finally {
      setIsRefreshing(false);
      setCountdown(5);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchLayerData();
  }, [fetchLayerData]);

  // 5s Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          fetchLayerData();
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [fetchLayerData]);

  // Resolve error action
  const handleResolveError = async (errorId) => {
    try {
      const res = await fetch(`/api/bronze/errors/${errorId}/resolve`, {
        method: 'POST'
      });
      if (res.ok) {
        await fetchLayerData();
      }
    } catch (err) {
      console.error('Failed to resolve error:', err);
    }
  };

  const handleSelectNav = (layerId, subId) => {
    setCurrentLayer(layerId);
    setCurrentSub(subId);
    setSidebarOpen(false); // Close on mobile after selection
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col antialiased">
      {/* Sidebar Navigation */}
      <Sidebar 
        currentLayer={currentLayer}
        currentSub={currentSub}
        onSelect={handleSelectNav}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        stats={{
          unresolvedErrors: bronzeErrors.filter(e => !e.resolved).length
        }}
      />

      {/* Main Content Area (Offset for desktop sidebar) */}
      <div className="lg:pl-72 flex-1 flex flex-col min-w-0">
        <Header 
          currentLayer={currentLayer}
          currentSub={currentSub}
          onToggleSidebar={() => setSidebarOpen(prev => !prev)}
          onRefresh={fetchLayerData}
          isRefreshing={isRefreshing}
          countdown={countdown}
        />

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {currentLayer === 'bronze' && (
            <BronzeView 
              currentSub={currentSub}
              summary={bronzeSummary}
              runs={bronzeRuns}
              errors={bronzeErrors}
              partitions={bronzePartitions}
              onSelectError={setSelectedError}
              onResolveError={handleResolveError}
            />
          )}

          {currentLayer === 'silver' && (
            <SilverView 
              currentSub={currentSub}
              data={silverData}
            />
          )}

          {currentLayer === 'gold' && (
            <GoldView 
              currentSub={currentSub}
              data={goldData}
            />
          )}

          {currentLayer === 'ai' && (
            <AiView 
              currentSub={currentSub}
              data={aiData}
            />
          )}

          {currentLayer === 'webapp' && (
            <WebAppView 
              currentSub={currentSub}
              data={webAppData}
            />
          )}
        </main>
      </div>

      {/* Error Trace Diagnostics Modal */}
      <ErrorModal 
        error={selectedError}
        onClose={() => setSelectedError(null)}
        onResolve={handleResolveError}
      />
    </div>
  );
}
