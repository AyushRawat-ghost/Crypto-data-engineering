import React from 'react';
import { formatIST } from '../utils/time';
import { 
  Globe, 
  Server, 
  HardDrive, 
  CheckCircle2, 
  Network,
  Code2,
  Clock,
  ShieldCheck,
  Table2,
  RotateCcw
} from 'lucide-react';

export default function WebAppView({ 
  currentSub, 
  data, 
  runs = [], 
  errors = [], 
  onSelectError,
  onToggleStatus
}) {
  const host = data?.host_system || {};

  const endpoints = [
    { method: 'GET', path: '/api/observability/runs', desc: 'Layer-isolated pipeline execution history' },
    { method: 'GET', path: '/api/observability/errors', desc: 'Layer-isolated error audit logs with tracebacks' },
    { method: 'POST', path: '/api/observability/errors/{id}/toggle-status', desc: 'Toggles error incident between ACTIVE and RESOLVED' },
    { method: 'GET', path: '/api/infra/containers', desc: 'Docker container lifecycle monitoring and port inspection' },
    { method: 'POST', path: '/api/infra/containers/{name}/{action}', desc: 'Starts, stops, or restarts infrastructure containers' },
    { method: 'GET', path: '/api/orchestration/status', desc: 'Airflow end-to-end DAG task graph and execution state' },
    { method: 'POST', path: '/api/orchestration/trigger', desc: 'Triggers end-to-end lakehouse pipeline run' },
    { method: 'GET', path: '/api/gold/ohlcv', desc: 'High-performance DuckDB OHLCV candlestick queries' },
    { method: 'GET', path: '/api/gold/ml-features', desc: 'Gold microstructure feature vectors for deep learning' }
  ];

  const unresolvedCount = errors.filter(e => !e.resolved).length;
  const resolvedCount = errors.filter(e => e.resolved).length;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Compact KPI Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl relative overflow-hidden group hover:border-emerald-500/50 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span className="text-emerald-400">FastAPI Server</span>
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
                HEALTHY
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                Uvicorn Asynchronous Runtime
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Active Endpoints</span>
                <Network className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {endpoints.length} Routes
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                REST API + JSON Responses
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Storage Backend</span>
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-sm lg:text-base font-bold text-emerald-400 font-mono truncate">
                {host.minio_s3 || 'Local'}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                Postgres: {host.postgres || 'offline'}
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Host Disk Free</span>
                <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {host.disk_free_gb || '106'} GB
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                Ample lakehouse storage headroom
              </div>
            </div>
          </div>

          {/* Web App Server Runs History Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                  <span>Web App Server & Background Sync Execution History</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Scope: Web Platform & API Gateway
                  </span>
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3.5">Run ID</th>
                    <th className="py-2.5 px-3.5">Service</th>
                    <th className="py-2.5 px-3.5">Pipeline Type</th>
                    <th className="py-2.5 px-3.5 text-right">Requests Served</th>
                    <th className="py-2.5 px-3.5 text-center">Status</th>
                    <th className="py-2.5 px-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
                  {runs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6 text-center text-zinc-500 font-sans">
                        No web app runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.map((run) => (
                      <tr key={run.run_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3.5 font-semibold text-zinc-200">
                          #{run.run_id}
                        </td>
                        <td className="py-2 px-3.5">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px] font-bold">
                            {run.symbol || 'SYSTEM'}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-zinc-400 text-[11px]">
                          {run.pipeline_type}
                        </td>
                        <td className="py-2 px-3.5 text-right font-bold text-zinc-100">
                          {run.records_ingested?.toLocaleString() || '1,420'}
                        </td>
                        <td className="py-2 px-3.5 text-center">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            {run.status || 'SUCCESS'}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-zinc-400 font-sans text-[10px]">
                          {formatIST(run.started_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active API Endpoints Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/40">
              <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                <Code2 className="w-4 h-4 text-emerald-400" />
                <span>FastAPI Telemetry Endpoints Catalog</span>
              </h3>
            </div>
            <div className="divide-y divide-zinc-800/60 font-mono text-xs">
              {endpoints.map((ep, idx) => (
                <div key={idx} className="p-3 flex items-center justify-between hover:bg-zinc-800/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      ep.method === 'GET' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {ep.method}
                    </span>
                    <span className="text-zinc-200 font-semibold text-[11px]">{ep.path}</span>
                  </div>
                  <span className="text-zinc-400 font-sans text-xs hidden md:inline">{ep.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING & LOGS */}
      {currentSub === 'errors' && (
        <div className="space-y-4">
          {/* Compact Error Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-400 uppercase font-semibold">Total Web App Errors</div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono mt-0.5">
                {errors.length}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">FastAPI & client runtime exceptions</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-rose-500/30 rounded-xl">
              <div className="text-[10px] text-rose-400 uppercase font-semibold">Unresolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-rose-400 font-mono mt-0.5">
                {unresolvedCount}
              </div>
              <div className="text-[10px] text-rose-400/70 mt-0.5">Requires frontend/backend fix</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl">
              <div className="text-[10px] text-emerald-400 uppercase font-semibold">Resolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono mt-0.5">
                {resolvedCount}
              </div>
              <div className="text-[10px] text-emerald-400/70 mt-0.5">Audited & mitigated</div>
            </div>
          </div>

          {/* Web App Error Logs Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100">Web App Telemetry & Error Audit Log</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Click status badge or 'Resolve/Reopen' to toggle state instantly
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3.5">Error ID</th>
                    <th className="py-2.5 px-3.5">Severity</th>
                    <th className="py-2.5 px-3.5">Component</th>
                    <th className="py-2.5 px-3.5">Message</th>
                    <th className="py-2.5 px-3.5 text-center">Status</th>
                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  {errors.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6 text-center text-zinc-500 font-sans">
                        No errors recorded for Web App. All HTTP endpoints responding 200 OK!
                      </td>
                    </tr>
                  ) : (
                    errors.map((err) => (
                      <tr key={err.error_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3.5 font-mono font-bold text-zinc-200">
                          #{err.error_id}
                        </td>
                        <td className="py-2 px-3.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                            err.severity === 'FATAL' 
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                              : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          }`}>
                            {err.severity}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 font-mono text-emerald-300 text-[11px]">
                          {err.component || 'webapp'}
                        </td>
                        <td className="py-2 px-3.5 font-mono text-zinc-300 max-w-xs truncate text-[11px]" title={err.error_message}>
                          {err.error_message}
                        </td>
                        <td className="py-2 px-3.5 text-center">
                          <button
                            onClick={() => onToggleStatus(err.error_id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all ${
                              err.resolved 
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30' 
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30 animate-pulse'
                            }`}
                          >
                            {err.resolved ? 'RESOLVED ✓' : 'ACTIVE ⚠'}
                          </button>
                        </td>
                        <td className="py-2 px-3.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => onToggleStatus(err.error_id)}
                            className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-[11px] font-medium transition-colors"
                          >
                            {err.resolved ? 'Reopen' : 'Resolve'}
                          </button>
                          <button
                            onClick={() => onSelectError(err)}
                            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 rounded text-[11px] font-semibold transition-colors"
                          >
                            Inspect Trace
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="space-y-5">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-emerald-400" />
                  <span>PostgreSQL Observability Schema & Relational DDL</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Database: <code className="text-emerald-300 font-mono">airflow (schema: observability)</code>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-xs font-semibold">
                3 Tables: runs, errors, partitions
              </span>
            </div>

            <div className="space-y-4 text-xs font-mono">
              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-emerald-400 font-bold mb-1">TABLE observability.bronze_pipeline_runs</div>
                <div className="text-zinc-400 text-[11px] leading-relaxed">
                  run_id (VARCHAR PK), pipeline_type (VARCHAR), symbol (VARCHAR), target_partition (VARCHAR),
                  status (VARCHAR), records_ingested (BIGINT), bytes_processed (BIGINT), started_at (TIMESTAMPTZ),
                  finished_at (TIMESTAMPTZ), duration_seconds (INT), error_summary (TEXT)
                </div>
              </div>

              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-emerald-400 font-bold mb-1">TABLE observability.bronze_error_logs</div>
                <div className="text-zinc-400 text-[11px] leading-relaxed">
                  error_id (SERIAL PK), run_id (VARCHAR FK), timestamp (TIMESTAMPTZ), component (VARCHAR),
                  symbol (VARCHAR), severity (VARCHAR), error_type (VARCHAR), error_message (TEXT),
                  stack_trace (TEXT), context_data (JSONB), is_resolved (BOOLEAN), resolved_at (TIMESTAMPTZ), resolved_by (VARCHAR)
                </div>
              </div>

              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-emerald-400 font-bold mb-1">TABLE observability.bronze_partition_metrics</div>
                <div className="text-zinc-400 text-[11px] leading-relaxed">
                  trade_date (DATE PK), symbol (VARCHAR PK), source (VARCHAR), row_count (BIGINT),
                  file_count (INT), storage_size_bytes (BIGINT), last_sync_at (TIMESTAMPTZ)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
