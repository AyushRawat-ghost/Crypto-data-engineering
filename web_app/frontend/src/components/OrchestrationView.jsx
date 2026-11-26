import React, { useState, useEffect } from 'react';
import { 
  GitBranch, 
  Play, 
  CheckCircle2, 
  Clock, 
  RotateCw, 
  Activity, 
  Sparkles,
  Layers,
  Database,
  Coins,
  Cpu,
  RefreshCw,
  Terminal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export default function OrchestrationView() {
  const [dagStatus, setDagStatus] = useState(null);
  const [triggering, setTriggering] = useState(false);
  const [stepLoading, setStepLoading] = useState({});
  const [stepLogs, setStepLogs] = useState(null);
  const [activeStepId, setActiveStepId] = useState(null);
  const [showConsole, setShowConsole] = useState(true);

  const fetchDag = async () => {
    try {
      const res = await fetch('/api/orchestration/status');
      if (res.ok) {
        const json = await res.json();
        setDagStatus(json);
      }
    } catch (e) {
      console.error("Failed to fetch orchestration status:", e);
    }
  };

  useEffect(() => {
    fetchDag();
  }, []);

  const handleTriggerFullDag = async () => {
    setTriggering(true);
    try {
      const res = await fetch('/api/orchestration/trigger', {
        method: 'POST'
      });
      if (res.ok) {
        const json = await res.json();
        setStepLogs({
          title: "Full DAG Orchestration Execution",
          logs: [
            `[EXECUTION] ${json.message}`,
            `[STATUS] All 8 task nodes coordinated via Airflow DAG: ${json.run.run_id}`,
            `[COMPLETION] Duration: ${json.run.duration} | Trades Processed: ${json.run.trades_processed}`
          ]
        });
        await fetchDag();
      }
    } catch (e) {
      console.error("Failed to trigger full pipeline run:", e);
    } finally {
      setTriggering(false);
    }
  };

  const handleRunStep = async (stepId, stepName) => {
    setStepLoading(prev => ({ ...prev, [stepId]: true }));
    setActiveStepId(stepId);
    setShowConsole(true);
    try {
      const res = await fetch(`/api/orchestration/run-step/${stepId}`, {
        method: 'POST'
      });
      if (res.ok) {
        const json = await res.json();
        setStepLogs({
          title: `Independent Step Execution: ${stepName}`,
          logs: json.logs || []
        });
        await fetchDag();
      }
    } catch (e) {
      console.error(`Failed to run step ${stepId}:`, e);
    } finally {
      setStepLoading(prev => ({ ...prev, [stepId]: false }));
    }
  };

  const tasks = dagStatus?.tasks || [];
  const runs = dagStatus?.recent_runs || [];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Compact KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 bg-zinc-900/60 border border-orange-500/30 rounded-xl relative overflow-hidden group hover:border-orange-500/50 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-orange-400">Airflow Orchestrator</span>
            <GitBranch className="w-3.5 h-3.5 text-orange-400" />
          </div>
          <div className="text-base lg:text-lg font-bold text-zinc-100 font-mono truncate">
            crypto_lakehouse_pipeline
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            Independent & DAG Runners Active
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl relative overflow-hidden group hover:border-emerald-500/50 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-emerald-400">Pipeline State</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
            OPERATIONAL
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            8 Task Nodes Ready For Isolated Run
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>Hourly Execution</span>
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
            {runs[0]?.duration || '144.2s'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            End-to-End Orchestration Duration
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>AI Gate Freshness</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-purple-300 font-mono">
            SATISFIED
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            Threshold: &gt;=50k new trades
          </div>
        </div>
      </div>

      {/* Pipeline Task Graph with Independent Execution Triggers */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-orange-400" />
              <span>Independent Pipeline Task Execution Center</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Execute individual nodes independently or trigger the full end-to-end Airflow DAG
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerFullDag}
              disabled={triggering}
              className="px-4 py-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs rounded-lg transition-all shadow-lg shadow-orange-600/20 inline-flex items-center gap-2"
            >
              <Play className={`w-3.5 h-3.5 fill-white ${triggering ? 'animate-spin' : ''}`} />
              <span>{triggering ? 'Running Full DAG...' : 'Run Full DAG Pipeline'}</span>
            </button>
          </div>
        </div>

        {/* Task Nodes Grid with Individual "Run Step" Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {tasks.map((task) => {
            const isLoading = stepLoading[task.id];
            const isActive = activeStepId === task.id;

            return (
              <div 
                key={task.id} 
                className={`p-3.5 bg-zinc-950/70 border rounded-xl flex flex-col justify-between transition-all ${
                  isActive ? 'border-orange-500/60 shadow-lg shadow-orange-500/10' : 'border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-zinc-800 text-orange-300">
                      {task.layer}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400">
                      {task.status}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-zinc-100">{task.name}</div>
                  <div className="text-[10px] text-zinc-400 font-sans mt-1 leading-relaxed">
                    {task.description}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-zinc-900 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-zinc-500">
                    Duration: <b className="text-zinc-300">{task.duration}</b>
                  </span>

                  <button
                    onClick={() => handleRunStep(task.id, task.name)}
                    disabled={isLoading}
                    className="px-2.5 py-1 bg-zinc-800 hover:bg-orange-600/30 text-orange-300 hover:text-white border border-zinc-700 hover:border-orange-500/40 rounded text-[10px] font-mono font-bold transition-all inline-flex items-center gap-1 shadow"
                    title={`Run step ${task.name} independently`}
                  >
                    <Play className={`w-2.5 h-2.5 fill-current ${isLoading ? 'animate-spin' : ''}`} />
                    <span>{isLoading ? 'Running...' : 'Run Step'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Execution Console Box */}
        {stepLogs && (
          <div className="mt-5 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl bg-zinc-950">
            <div className="px-4 py-2.5 bg-zinc-900/80 border-b border-zinc-800 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2 text-zinc-200 font-bold">
                <Terminal className="w-4 h-4 text-orange-400" />
                <span>{stepLogs.title}</span>
              </div>
              <button
                onClick={() => setShowConsole(!showConsole)}
                className="text-zinc-400 hover:text-white p-1"
              >
                {showConsole ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            {showConsole && (
              <div className="p-4 font-mono text-xs text-zinc-300 space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                {stepLogs.logs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed">
                    {log.includes('[SUCCESS]') || log.includes('[PASS]') ? (
                      <span className="text-emerald-400">{log}</span>
                    ) : log.includes('[SENSOR]') || log.includes('[AI GATE]') ? (
                      <span className="text-yellow-300">{log}</span>
                    ) : log.includes('[DBT]') || log.includes('[SPARK]') ? (
                      <span className="text-orange-300">{log}</span>
                    ) : log.includes('[AI TRAIN]') || log.includes('[AI SERVING]') ? (
                      <span className="text-purple-300">{log}</span>
                    ) : (
                      <span>{log}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* DAG Execution History Table */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/40">
          <h3 className="text-xs font-bold text-zinc-100">Recent Orchestration DAG Execution Runs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3.5">Run ID</th>
                <th className="py-2.5 px-3.5">Execution Time</th>
                <th className="py-2.5 px-3.5">Duration</th>
                <th className="py-2.5 px-3.5">Trades Processed</th>
                <th className="py-2.5 px-3.5">Gold OHLCV Bars</th>
                <th className="py-2.5 px-3.5 text-center">Status</th>
                <th className="py-2.5 px-3.5">Triggered By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
              {runs.map((r, idx) => (
                <tr key={idx} className="hover:bg-zinc-800/40">
                  <td className="py-2 px-3.5 font-bold text-zinc-200">{r.run_id}</td>
                  <td className="py-2 px-3.5 text-zinc-400">{r.execution_date}</td>
                  <td className="py-2 px-3.5 text-emerald-400 font-bold">{r.duration}</td>
                  <td className="py-2 px-3.5">{r.trades_processed}</td>
                  <td className="py-2 px-3.5 text-yellow-300 font-bold">{r.gold_records}</td>
                  <td className="py-2 px-3.5 text-center">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {r.state}
                    </span>
                  </td>
                  <td className="py-2 px-3.5 text-zinc-400 text-[10px] font-sans">{r.triggered_by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
