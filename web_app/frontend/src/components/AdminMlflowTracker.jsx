import React, { useState, useEffect } from 'react';
import { formatIST } from '../utils/time';
import { 
  GitBranch, 
  Layers, 
  CheckCircle2, 
  Clock, 
  ExternalLink, 
  RefreshCw, 
  Database, 
  Cpu, 
  Activity, 
  Sliders, 
  ChevronRight, 
  ChevronDown,
  Terminal,
  FileCode,
  Tag,
  AlertCircle
} from 'lucide-react';

export default function AdminMlflowTracker() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedExp, setSelectedExp] = useState('ALL');
  const [expandedRunId, setExpandedRunId] = useState(null);

  const fetchMlflow = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/mlflow/summary');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error('Failed to fetch MLflow summary:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMlflow();
  }, []);

  const runs = data?.runs || [];
  const experiments = data?.experiments || [];
  const stats = data?.stats || { total_experiments: 0, total_runs: 0, finished_runs: 0 };

  const filteredRuns = selectedExp === 'ALL' 
    ? runs 
    : runs.filter(r => r.experiment_name === selectedExp);

  return (
    <div className="space-y-6">
      {/* Top Banner & Hub Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-zinc-900/60 border border-purple-500/30 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 font-bold text-sm">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                MLflow Model Registry & Experiment Tracking
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase">
                  Continuous AI/ML
                </span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Tracks hyperparameter sweeps, per-epoch loss gradients, strategy backtest Sharpe ratios, and model artifacts.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchMlflow}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-700/80 transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-purple-400' : ''}`} />
            Refresh Runs
          </button>
          {data?.mlflow_ui_url ? (
            <a
              href={data.mlflow_ui_url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-500/20 transition-all"
            >
              <span>Open MLflow UI</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div
              title="Runs are read directly from ai_engine/registry/mlflow.db synced from S3"
              className="flex items-center gap-1.5 px-3 py-2 bg-purple-500/10 text-purple-300 text-xs font-mono font-semibold rounded-xl border border-purple-500/30"
            >
              <Database className="w-3.5 h-3.5 text-purple-400" />
              <span>Embedded Registry (S3 Synced)</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <span>Total Experiments</span>
            <Layers className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-zinc-100">{stats.total_experiments}</div>
          <div className="text-[10px] text-zinc-500 mt-1">BiLSTM & XGBoost categories</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <span>Total Model Runs</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-sky-400">{stats.total_runs}</div>
          <div className="text-[10px] text-zinc-500 mt-1">Tracked candidate models</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <span>Finished Runs</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400">{stats.finished_runs}</div>
          <div className="text-[10px] text-zinc-500 mt-1">Successfully evaluated</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
          <div className="flex items-center justify-between text-zinc-400 text-xs mb-1">
            <span>Registry Store</span>
            <Database className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xs font-bold font-mono text-amber-400 truncate mt-1">SQLite + Local</div>
          <div className="text-[10px] text-zinc-500 truncate mt-1">ai_engine/registry/mlflow.db</div>
        </div>
      </div>

      {/* Filter Tabs by Experiment */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedExp('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            selectedExp === 'ALL'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
          }`}
        >
          All Runs ({runs.length})
        </button>
        {experiments.filter(e => e.name !== 'Default').map(exp => (
          <button
            key={exp.experiment_id}
            onClick={() => setSelectedExp(exp.name)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              selectedExp === exp.name
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            {exp.name}
          </button>
        ))}
      </div>

      {/* Runs Table / Feed */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-zinc-800/80 bg-zinc-900/60 flex items-center justify-between">
          <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
            <span>MLflow Run Telemetry</span>
            <span className="text-[10px] font-mono font-normal text-zinc-500">
              Showing {filteredRuns.length} runs
            </span>
          </h3>
          <div className="text-xs text-zinc-500 font-mono">
            Tracking URI: sqlite:////workspace/ai_engine/registry/mlflow.db
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 space-y-2">
            <Cpu className="w-8 h-8 mx-auto text-zinc-600" />
            <div className="text-sm font-semibold text-zinc-400">No MLflow runs found</div>
            <div className="text-xs">Trigger model training in the Orchestration tab to log new experiment runs.</div>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {filteredRuns.map(run => {
              const isExpanded = expandedRunId === run.run_id;
              const isFinished = run.status === 'FINISHED';
              const isRunning = run.status === 'RUNNING';

              return (
                <div key={run.run_id} className="p-4 hover:bg-zinc-800/20 transition-all">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Run Identity & Status */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="pt-0.5">
                        <span className={`inline-block w-2.5 h-2.5 rounded-full ${
                          isFinished ? 'bg-emerald-400' : (isRunning ? 'bg-sky-400 animate-pulse' : 'bg-rose-400')
                        }`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-zinc-100">{run.name}</span>
                          <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                            isFinished 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                              : (isRunning 
                                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' 
                                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30')
                          }`}>
                            {run.status}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-purple-300 border border-zinc-700">
                            {run.experiment_name}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-500 font-mono mt-1 flex items-center gap-3 flex-wrap">
                          <span>Run ID: <span className="text-zinc-400">{run.run_id.slice(0, 12)}...</span></span>
                          {run.start_time_iso && (
                            <span>Started: <span className="text-zinc-400">{formatIST(run.start_time_iso)}</span></span>
                          )}
                          {run.duration_seconds > 0 && (
                            <span>Duration: <span className="text-amber-400">{run.duration_seconds}s</span></span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Metrics & Parameters Chips */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {run.metrics.directional_accuracy !== undefined && (
                        <div className="px-2.5 py-1 bg-zinc-800/70 border border-zinc-700/80 rounded-lg text-xs">
                          <span className="text-zinc-500 text-[10px] block">Accuracy</span>
                          <span className="font-mono font-bold text-emerald-400">
                            {(run.metrics.directional_accuracy * 100).toFixed(2)}%
                          </span>
                        </div>
                      )}
                      {run.metrics.rmse !== undefined && (
                        <div className="px-2.5 py-1 bg-zinc-800/70 border border-zinc-700/80 rounded-lg text-xs">
                          <span className="text-zinc-500 text-[10px] block">RMSE</span>
                          <span className="font-mono font-bold text-sky-400">
                            {run.metrics.rmse.toFixed(4)}
                          </span>
                        </div>
                      )}
                      {run.metrics.sharpe_ratio !== undefined && (
                        <div className="px-2.5 py-1 bg-zinc-800/70 border border-zinc-700/80 rounded-lg text-xs">
                          <span className="text-zinc-500 text-[10px] block">Sharpe</span>
                          <span className="font-mono font-bold text-amber-400">
                            {run.metrics.sharpe_ratio.toFixed(2)}
                          </span>
                        </div>
                      )}
                      {run.params.symbol && (
                        <div className="px-2.5 py-1 bg-zinc-800/70 border border-zinc-700/80 rounded-lg text-xs">
                          <span className="text-zinc-500 text-[10px] block">Asset</span>
                          <span className="font-mono font-bold text-zinc-200">
                            {run.params.symbol}
                          </span>
                        </div>
                      )}

                      <button
                        onClick={() => setExpandedRunId(isExpanded ? null : run.run_id)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-700 ml-2"
                        title="Toggle Full Run Details"
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Run Detail Drawer */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-zinc-800/60 grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Logged Parameters */}
                      <div className="p-3 bg-zinc-950/60 rounded-xl border border-zinc-800/80">
                        <div className="text-xs font-bold text-zinc-300 mb-2 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-purple-400" />
                          <span>Logged Parameters</span>
                        </div>
                        <div className="space-y-1 font-mono text-[11px]">
                          {Object.entries(run.params).map(([k, v]) => (
                            <div key={k} className="flex justify-between border-b border-zinc-900 pb-0.5">
                              <span className="text-zinc-500">{k}:</span>
                              <span className="text-zinc-300 font-semibold">{String(v)}</span>
                            </div>
                          ))}
                          {Object.keys(run.params).length === 0 && (
                            <div className="text-zinc-600">No parameters recorded</div>
                          )}
                        </div>
                      </div>

                      {/* Logged Metrics & Checkpoint */}
                      <div className="p-3 bg-zinc-950/60 rounded-xl border border-zinc-800/80 space-y-3">
                        <div>
                          <div className="text-xs font-bold text-zinc-300 mb-2 flex items-center gap-1.5">
                            <Activity className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Logged Metrics</span>
                          </div>
                          <div className="space-y-1 font-mono text-[11px]">
                            {Object.entries(run.metrics).map(([k, v]) => (
                              <div key={k} className="flex justify-between border-b border-zinc-900 pb-0.5">
                                <span className="text-zinc-500">{k}:</span>
                                <span className="text-emerald-400 font-semibold">{String(v)}</span>
                              </div>
                            ))}
                            {Object.keys(run.metrics).length === 0 && (
                              <div className="text-zinc-600">No metrics recorded</div>
                            )}
                          </div>
                        </div>

                        {run.tags.checkpoint_path && (
                          <div className="pt-2 border-t border-zinc-800">
                            <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider mb-1">
                              Registered Checkpoint Artifact
                            </div>
                            <div className="text-xs font-mono text-amber-300/90 truncate bg-amber-500/10 p-1.5 rounded border border-amber-500/20">
                              {run.tags.checkpoint_path}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
