import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import OverviewView from './components/OverviewView';
import BronzeView from './components/BronzeView';
import SilverView from './components/SilverView';
import GoldView from './components/GoldView';
import AiView from './components/AiView';
import WebAppView from './components/WebAppView';
import InfrastructureView from './components/InfrastructureView';
import OrchestrationView from './components/OrchestrationView';
import AdminSqlRunner from './components/AdminSqlRunner';
import AdminJupyterHub from './components/AdminJupyterHub';
import AdminAiStudio from './components/AdminAiStudio';
import AdminMlflowTracker from './components/AdminMlflowTracker';
import AdminTerminal from './components/AdminTerminal';
import BiVisualizer from './components/BiVisualizer';
import MarketChatbot from './components/MarketChatbot';
import ErrorModal from './components/ErrorModal';
import LoginView from './components/LoginView';

export default function App() {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('lakehouse_token') || '');
  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = localStorage.getItem('lakehouse_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [userRole, setUserRole] = useState(() => {
    try {
      const saved = localStorage.getItem('lakehouse_user');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed?.role === 'admin' ? 'admin' : 'general';
    } catch {
      return 'general';
    }
  });
  const [currentLayer, setCurrentLayer] = useState(() => (userRole === 'admin' ? 'overview' : 'bi_visualizer'));
  const [currentSub, setCurrentSub] = useState('telemetry');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedError, setSelectedError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [countdown, setCountdown] = useState(5);

  // Layer-specific data states
  const [bronzeSummary, setBronzeSummary] = useState(null);
  const [bronzePartitions, setBronzePartitions] = useState([]);
  const [silverData, setSilverData] = useState(null);
  const [goldData, setGoldData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [webAppData, setWebAppData] = useState(null);

  // Current active layer runs, errors, and stats
  const [layerRuns, setLayerRuns] = useState([]);
  const [layerErrors, setLayerErrors] = useState([]);
  const [statsByLayer, setStatsByLayer] = useState({});

  // Fetch summaries and stats across all layers
  const fetchGlobalSummaries = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const layers = ['bronze', 'silver', 'gold', 'ai', 'webapp'];

      const [bSummary, sData, gData, aData, wData, partitions, ...statsList] = await Promise.all([
        fetch('/api/bronze/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/silver/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/layers/gold/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/layers/ai/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/layers/webapp/summary').then(r => r.ok ? r.json() : null),
        fetch('/api/bronze/partitions').then(r => r.ok ? r.json() : []),
        ...layers.map(l => fetch(`/api/observability/stats?layer=${l}`).then(r => r.ok ? r.json() : { total_errors: 0, unresolved_errors: 0, resolved_errors: 0 }))
      ]);

      if (bSummary) setBronzeSummary(bSummary);
      if (sData) setSilverData(sData);
      if (gData) setGoldData(gData);
      if (aData) setAiData(aData);
      if (wData) setWebAppData(wData);
      if (partitions) setBronzePartitions(partitions);

      const statsMap = {};
      layers.forEach((l, idx) => {
        statsMap[l] = statsList[idx] || { total_errors: 0, unresolved_errors: 0, resolved_errors: 0 };
      });
      setStatsByLayer(statsMap);
    } catch (err) {
      console.error('Error fetching lakehouse summaries:', err);
    } finally {
      setIsRefreshing(false);
      setCountdown(5);
    }
  }, []);

  // Fetch runs and errors strictly scoped to the active layer
  const fetchCurrentLayerData = useCallback(async (layer) => {
    const validLayers = ['bronze', 'silver', 'gold', 'ai', 'webapp'];
    if (!validLayers.includes(layer)) {
      setLayerRuns([]);
      setLayerErrors([]);
      return;
    }
    try {
      const [runsRes, errorsRes] = await Promise.all([
        fetch(`/api/observability/runs?layer=${layer}&limit=25`).then(r => r.ok ? r.json() : []),
        fetch(`/api/observability/errors?layer=${layer}&limit=50`).then(r => r.ok ? r.json() : [])
      ]);
      setLayerRuns(runsRes);
      setLayerErrors(errorsRes);
    } catch (e) {
      console.error(`Error fetching runs/errors for layer ${layer}:`, e);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchGlobalSummaries();
  }, [fetchGlobalSummaries]);

  // When active layer changes, load runs & errors
  useEffect(() => {
    fetchCurrentLayerData(currentLayer);
  }, [currentLayer, fetchCurrentLayerData]);

  // 5s Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          fetchGlobalSummaries();
          fetchCurrentLayerData(currentLayer);
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [fetchGlobalSummaries, fetchCurrentLayerData, currentLayer]);

  // Toggle Error Status (Active <-> Resolved)
  const handleToggleErrorStatus = async (errorId) => {
    try {
      setLayerErrors(prev => prev.map(err => {
        if (err.error_id === errorId) {
          return { ...err, resolved: !err.resolved };
        }
        return err;
      }));

      const res = await fetch(`/api/observability/errors/${errorId}/toggle-status`, {
        method: 'POST'
      });
      if (res.ok) {
        fetchGlobalSummaries();
        fetchCurrentLayerData(currentLayer);
      }
    } catch (err) {
      console.error('Failed to toggle error status:', err);
    }
  };

  const handleSelectNav = (layerId, subId) => {
    setCurrentLayer(layerId);
    setCurrentSub(subId || 'telemetry');
    setSidebarOpen(false);
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setSidebarOpen(prev => !prev);
    } else {
      setSidebarCollapsed(prev => !prev);
    }
  };

  const handleLoginSuccess = (token, user) => {
    localStorage.setItem('lakehouse_token', token);
    localStorage.setItem('lakehouse_user', JSON.stringify(user));
    setAuthToken(token);
    setAuthUser(user);
    if (user.role === 'admin') {
      setUserRole('admin');
      setCurrentLayer('overview');
      setCurrentSub('default');
    } else {
      setUserRole('general');
      setCurrentLayer('bi_visualizer');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('lakehouse_token');
    localStorage.removeItem('lakehouse_user');
    setAuthToken('');
    setAuthUser(null);
  };

  const handleRunLayerStep = async (stepId, stepName) => {
    try {
      const res = await fetch(`/api/orchestration/run-step/${stepId}`, {
        method: 'POST',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (res.ok) {
        fetchGlobalSummaries();
        fetchCurrentLayerData(currentLayer);
      }
    } catch (err) {
      console.error(`Failed to run ${stepName}:`, err);
    }
  };

  const handleOpenOrchestration = () => {
    setCurrentLayer('orchestration');
    setCurrentSub('dag');
  };

  const handleToggleRole = () => {
    if (authUser?.role !== 'admin') return;
    if (userRole === 'admin') {
      setUserRole('general');
      setCurrentLayer('bi_visualizer');
    } else {
      setUserRole('admin');
      setCurrentLayer('overview');
      setCurrentSub('default');
    }
  };

  if (!authToken || !authUser) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      {/* Sidebar Navigation */}
      <Sidebar
        userRole={userRole}
        currentLayer={currentLayer}
        currentSub={currentSub}
        onSelect={handleSelectNav}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
        statsByLayer={statsByLayer}
      />

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'}`}>
        <Header
          userRole={userRole}
          authUser={authUser}
          onToggleRole={handleToggleRole}
          onLogout={handleLogout}
          currentLayer={currentLayer}
          currentSub={currentSub}
          onToggleSidebar={handleToggleSidebar}
          onRefresh={() => {
            fetchGlobalSummaries();
            fetchCurrentLayerData(currentLayer);
          }}
          isRefreshing={isRefreshing}
          countdown={countdown}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {/* ADMIN SIDE VIEWS */}
          {userRole === 'admin' && (
            <>
              {currentLayer === 'overview' && (
                <OverviewView
                  bronzeSummary={bronzeSummary}
                  silverData={silverData}
                  goldData={goldData}
                  aiData={aiData}
                  statsByLayer={statsByLayer}
                  onNavigate={handleSelectNav}
                />
              )}

              {currentLayer === 'bronze' && (
                <BronzeView
                  currentSub={currentSub}
                  summary={bronzeSummary}
                  runs={layerRuns}
                  errors={layerErrors}
                  partitions={bronzePartitions}
                  onSelectError={setSelectedError}
                  onToggleStatus={handleToggleErrorStatus}
                  onRunStep={handleRunLayerStep}
                  onOpenOrchestration={handleOpenOrchestration}
                />
              )}

              {currentLayer === 'silver' && (
                <SilverView
                  currentSub={currentSub}
                  data={silverData}
                  runs={layerRuns}
                  errors={layerErrors}
                  onSelectError={setSelectedError}
                  onToggleStatus={handleToggleErrorStatus}
                  onRunStep={handleRunLayerStep}
                  onOpenOrchestration={handleOpenOrchestration}
                />
              )}

              {currentLayer === 'gold' && (
                <GoldView
                  currentSub={currentSub}
                  data={goldData}
                  runs={layerRuns}
                  errors={layerErrors}
                  onSelectError={setSelectedError}
                  onToggleStatus={handleToggleErrorStatus}
                />
              )}

              {currentLayer === 'ai' && (
                <AiView
                  currentSub={currentSub}
                  data={aiData}
                  runs={layerRuns}
                  errors={layerErrors}
                  onSelectError={setSelectedError}
                  onToggleStatus={handleToggleErrorStatus}
                />
              )}

              {currentLayer === 'webapp' && (
                <WebAppView
                  currentSub={currentSub}
                  data={webAppData}
                  runs={layerRuns}
                  errors={layerErrors}
                  onSelectError={setSelectedError}
                  onToggleStatus={handleToggleErrorStatus}
                />
              )}

              {currentLayer === 'infra' && (
                <InfrastructureView />
              )}

              {currentLayer === 'orchestration' && (
                <OrchestrationView authToken={authToken} />
              )}

              {currentLayer === 'admin_mlflow' && (
                <AdminMlflowTracker />
              )}

              {currentLayer === 'admin_sql' && (
                <AdminSqlRunner />
              )}

              {currentLayer === 'admin_jupyter' && (
                <AdminJupyterHub authToken={authToken} />
              )}

              {currentLayer === 'admin_ai_studio' && (
                <AdminAiStudio />
              )}

              {currentLayer === 'admin_terminal' && (
                <AdminTerminal />
              )}
            </>
          )}

          {/* GENERAL USER VIEWS */}
          {userRole === 'general' && (
            <>
              {currentLayer === 'bi_visualizer' && (
                <BiVisualizer />
              )}

              {currentLayer === 'market_chat' && (
                <MarketChatbot />
              )}
            </>
          )}
        </main>
      </div>

      {/* Inspect Error Traceback Modal */}
      {selectedError && (
        <ErrorModal
          error={selectedError}
          onClose={() => setSelectedError(null)}
          onToggleStatus={handleToggleErrorStatus}
        />
      )}
    </div>
  );
}
