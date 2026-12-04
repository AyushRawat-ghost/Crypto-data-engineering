import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  Sparkles,
  Terminal,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CalendarClock,
  AlertCircle
} from 'lucide-react';

const CRON_OPTIONS = [
  { label: 'Every 15 Minutes (*/15 * * * *)', value: '*/15 * * * *' },
  { label: 'Hourly (@hourly)', value: '@hourly' },
  { label: 'Every 6 Hours (0 */6 * * *)', value: '0 */6 * * *' },
  { label: 'Daily Midnight (@daily)', value: '@daily' },
  { label: 'Manual Only (@once)', value: '@once' },
];

export default function OrchestrationView({ authToken = '' }) {
  const [dagStatus, setDagStatus] = useState(null);
  const [triggering, setTriggering] = useState(false);
  const [stepLoading, setStepLoading] = useState({});
  const [stepLogs, setStepLogs] = useState(null);
  const [activeStepId, setActiveStepId] = useState(null);
  const [showConsole, setShowConsole] = useState(true);
  const [scheduleInput, setScheduleInput] = useState('@hourly');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const authHeaders = authToken
    ? { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };

  const fetchDag = async () => {
    try {
      const res = await fetch('/api/orchestration/status');
      if (res.ok) {
        const json = await res.json();
        setDagStatus(json);
        if (json.schedule_interval) {
          setScheduleInput(json.schedule_interval);
        }
      }
    } catch (e) {
      console.error('Failed to fetch orchestration status:', e);
    }
  };

  useEffect(() => {
    fetchDag();
  }, []);

  const handleTogglePause = async () => {
    setSavingSchedule(true);
    try {
      const nextPaused = !dagStatus?.is_paused;
      const res = await fetch('/api/orchestration/schedule', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ is_paused: nextPaused }),
      });
      const json = await res.json();
      setStepLogs({
        title: 'DAG Schedule State Updated',
        logs: [`[SCHEDULE] ${json.message || json.detail || 'Updated DAG state'}`],
      });
      await fetchDag();
    } catch (e) {
      console.error('Failed to toggle DAG pause state:', e);
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    try {
      const res = await fetch('/api/orchestration/schedule', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ schedule_interval: scheduleInput }),
      });
      const json = await res.json();
      setStepLogs({
        title: 'DAG Cron Schedule Updated',
        logs: [`[SCHEDULE] ${json.message || json.detail || 'Updated schedule'}`],
      });
      await fetchDag();
    } catch (e) {
      console.error('Failed to update DAG schedule:', e);
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleTriggerFullDag = async () => {
    setTriggering(true);
    setShowConsole(true);
    try {
      const res = await fetch('/api/orchestration/trigger', {
        method: 'POST',
        headers: authHeaders,
      });
      const json = await res.json();
      if (res.ok) {
        setStepLogs({
          title: 'Full DAG Orchestration Triggered',
          logs: [
            `[SUCCESS] ${json.message}`,
            `[RUN] ID: ${json.run?.run_id} | State: ${json.run?.state} | Mode: ${json.mode}`,
            `[DATA] Trades Tracked: ${json.run?.trades_processed}`,
          ],
        });
        await fetchDag();
      } else {
        setStepLogs({
          title: 'Full DAG Trigger Error',
          logs: [`[ERROR] ${json.detail || 'Unauthorized or failed trigger'}`],
        });
      }
    } catch (e) {
      console.error('Failed to trigger full pipeline run:', e);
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
        method: 'POST',
        headers: authHeaders,
      });
      const json = await res.json();
      if (res.ok) {
        setStepLogs({
          title: `Independent Layer Execution: ${stepName}`,
          logs: json.logs || [],
        });
        await fetchDag();
      } else {
        setStepLogs({
          title: `Execution Error: ${stepName}`,
          logs: [`[ERROR] ${json.detail || 'Failed to execute step'}`],
        });
      }
    } catch (e) {
      console.error(`Failed to run step ${stepId}:`, e);
    } finally {
      setStepLoading(prev => ({ ...prev, [stepId]: false }));
    }
  };

  const tasks = dagStatus?.tasks || [];
  const runs = dagStatus?.recent_runs || [];
  const goldCounts = dagStatus?.gold_counts || { total_bars: 0, ml_rows: 0, total_trades: 0 };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Dynamic KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 bg-zinc-900/60 border border-orange-500/30 rounded-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-orange-400">Airflow Orchestrator</span>
            <GitBranch className="w-3.5 h-3.5 text-orange-400" />
          </div>
          <div className="text-sm lg:text-base font-bold text-zinc-100 font-mono truncate">
            {dagStatus?.dag_id || 'crypto_lakehouse_end_to_end_pipeline'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dagStatus?.airflow_connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            {dagStatus?.airflow_connected ? 'Airflow API Connected' : 'Standalone Runner Mode'}
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span className="text-emerald-400">Schedule & State</span>
            <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className={`text-lg lg:text-xl font-bold font-mono ${dagStatus?.is_paused ? 'text-amber-400' : 'text-emerald-400'}`}>
            {dagStatus?.is_paused ? 'PAUSED' : 'ACTIVE'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 font-mono truncate">
            Cron: {dagStatus?.schedule_interval || '@hourly'}
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>Last Run Duration</span>
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
            {runs[0]?.duration || '—'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            {runs[0]?.execution_date || 'No recent DB runs'}
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
            <span>Live Gold Bars</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-xl lg:text-2xl font-bold text-purple-300 font-mono">
            {goldCounts.total_bars.toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1 truncate">
            {goldCounts.total_trades.toLocaleString()} trades | {goldCounts.ml_rows.toLocaleString()} ML rows
          </div>
        </div>
      </div>

      {/* DAG Scheduler & Full Pipeline Controls */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleTogglePause}
            disabled={savingSchedule}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold border inline-flex items-center gap-2 transition-colors ${
              dagStatus?.is_paused
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            {dagStatus?.is_paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{dagStatus?.is_paused ? 'Resume DAG Schedule' : 'Pause DAG Schedule'}</span>
          </button>

          <div className="flex items-center gap-2">
            <select
              value={scheduleInput}
              onChange={(e) => setScheduleInput(e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-orange-500/50"
            >
              {CRON_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              onClick={handleSaveSchedule}
              disabled={savingSchedule}
              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-xs font-mono text-zinc-200 transition-colors"
            >
              Apply Cron
            </button>
          </div>
        </div>

        <button
          onClick={handleTriggerFullDag}
          disabled={triggering}
          className="px-4 py-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs rounded-lg transition-all shadow-lg shadow-orange-600/20 inline-flex items-center justify-center gap-2"
        >
          <Play className={`w-3.5 h-3.5 fill-white ${triggering ? 'animate-spin' : ''}`} />
          <span>{triggering ? 'Running Full Pipeline...' : 'Run Full End-to-End Pipeline'}</span>
        </button>
      </div>

      {/* Visual Pipeline Flow Graph */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
        <div className="mb-4 border-b border-zinc-800 pb-3">
          <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-orange-400" />
            <span>Visual Medallion Pipeline Graph (Run Full or Individual Layers)</span>
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Click <b>Run Step</b> on any node below to execute and audit that layer independently
          </p>
        </div>

        {/* Visual Connected Flow Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-4 border-b border-zinc-800/60">
          {tasks.map((task, idx) => {
            const isLoading = stepLoading[task.id];
            const isFailed = task.status === 'FAILED';
            const isDone = task.status === 'SUCCESS';
            return (
              <React.Fragment key={task.id}>
                <button
                  onClick={() => handleRunStep(task.id, task.name)}
                  disabled={isLoading}
                  className={`min-w-[140px] p-2.5 rounded-lg border text-left transition-all shrink-0 ${
                    isLoading
                      ? 'bg-orange-500/15 border-orange-500/60 animate-pulse'
                      : isFailed
                      ? 'bg-rose-500/10 border-rose-500/40'
                      : isDone
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-zinc-950/70 border-zinc-800 hover:border-orange-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-[9px] font-mono mb-1">
                    <span className="text-zinc-400">{task.layer}</span>
                    {isDone ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : isFailed ? (
                      <AlertCircle className="w-3 h-3 text-rose-400" />
                    ) : (
                      <Play className="w-2.5 h-2.5 text-orange-400" />
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-zinc-100 truncate">{task.name}</div>
                </button>
                {idx < tasks.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-zinc-600 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Task Nodes Detail Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {tasks.map((task) => {
            const isLoading = stepLoading[task.id];
            const isActive = activeStepId === task.id;
            const statusColor =
              task.status === 'SUCCESS'
                ? 'bg-emerald-500/20 text-emerald-400'
                : task.status === 'FAILED'
                ? 'bg-rose-500/20 text-rose-400'
                : 'bg-zinc-800 text-zinc-300';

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
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${statusColor}`}>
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
                    ) : log.includes('[ERROR]') ? (
                      <span className="text-rose-400">{log}</span>
                    ) : log.includes('[SENSOR]') || log.includes('[AI GATE]') || log.includes('[SCHEDULE]') ? (
                      <span className="text-yellow-300">{log}</span>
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
          <h3 className="text-xs font-bold text-zinc-100">Live Pipeline Execution Runs (PostgreSQL Telemetry)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3.5">Run ID</th>
                <th className="py-2.5 px-3.5">Execution Time</th>
                <th className="py-2.5 px-3.5">Duration</th>
                <th className="py-2.5 px-3.5">Records Processed</th>
                <th className="py-2.5 px-3.5">Gold OHLCV Bars</th>
                <th className="py-2.5 px-3.5 text-center">Status</th>
                <th className="py-2.5 px-3.5">Pipeline Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-zinc-500 font-sans">
                    No live runs recorded in PostgreSQL yet. Trigger a pipeline or step above to record a run.
                  </td>
                </tr>
              ) : (
                runs.map((r, idx) => (
                  <tr key={idx} className="hover:bg-zinc-800/40">
                    <td className="py-2 px-3.5 font-bold text-zinc-200">{r.run_id}</td>
                    <td className="py-2 px-3.5 text-zinc-400">{r.execution_date}</td>
                    <td className="py-2 px-3.5 text-emerald-400 font-bold">{r.duration}</td>
                    <td className="py-2 px-3.5">{r.trades_processed}</td>
                    <td className="py-2 px-3.5 text-yellow-300 font-bold">{r.gold_records}</td>
                    <td className="py-2 px-3.5 text-center">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                        r.state === 'FAILED'
                          ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {r.state}
                      </span>
                    </td>
                    <td className="py-2 px-3.5 text-zinc-400 text-[10px] font-sans">{r.triggered_by}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
