import React from 'react';
import { formatIST } from '../utils/time';
import { 
  Database, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ArrowUpRight, 
  HardDrive,
  ShieldCheck,
  Eye,
  RotateCcw,
  CheckCircle,
  Table2,
  Play,
  GitBranch
} from 'lucide-react';

export default function BronzeView({ 
  currentSub, 
  summary, 
  runs = [], 
  errors = [], 
  partitions = [], 
  onSelectError,
  onToggleStatus,
  onRunStep,
  onOpenOrchestration
}) {
  const formatNumber = (num) => {
    if (!num && num !== 0) return '0';
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' B';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(2) + ' M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + ' k';
    return num.toLocaleString();
  };

  const runsSummary = summary?.runs || {};
  const unresolvedCount = errors.filter(e => !e.resolved).length;
  const resolvedCount = errors.filter(e => e.resolved).length;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Compact KPI Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-3.5 bg-zinc-900/60 border border-amber-500/30 rounded-xl relative overflow-hidden group hover:border-amber-500/50 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span className="text-amber-400">Total Ingested</span>
                <Database className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {formatNumber(runsSummary.total_records_ingested ?? 0)}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                Raw trades in Delta Lake
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Bronze Runs</span>
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {runs.length || runsSummary.total_runs || 0}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5">
                <span className="text-emerald-400 font-medium">{runsSummary.successful_runs || runs.length} Success</span>
                <span className="text-zinc-600">·</span>
                <span className="text-amber-400 font-medium">{runsSummary.running_runs || 0} Active</span>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Delta Partitions</span>
                <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {partitions.length || summary?.partitions?.total_partitions || 0}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                Partitioned by trade_date
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Pipeline Health</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
                {runsSummary.total_runs ? `${Math.round(((runsSummary.successful_runs || 0) / runsSummary.total_runs) * 100)}%` : '0%'}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5">
                <span>{runsSummary.total_runs ? `${runsSummary.failed_runs || 0} Failed Runs` : 'No Ingestion Runs Yet'}</span>
              </div>
            </div>
          </div>

          {/* Bronze Runs History Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                  <span>Bronze Ingestion Execution History</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Scope: Bronze Streaming & Cold Loads
                  </span>
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {onRunStep && (
                  <button
                    onClick={() => onRunStep('detect_new_data', 'Bronze Sensor & Audit')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition-all"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Bronze Audit</span>
                  </button>
                )}
                {onOpenOrchestration && (
                  <button
                    onClick={onOpenOrchestration}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-[11px] font-bold transition-all"
                  >
                    <GitBranch className="w-3 h-3 text-orange-400" />
                    <span>Pipeline Runner</span>
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3.5">Run ID</th>
                    <th className="py-2.5 px-3.5">Symbol</th>
                    <th className="py-2.5 px-3.5">Pipeline Type</th>
                    <th className="py-2.5 px-3.5 text-right">Records</th>
                    <th className="py-2.5 px-3.5 text-right">Throughput</th>
                    <th className="py-2.5 px-3.5 text-center">Status</th>
                    <th className="py-2.5 px-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
                  {runs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6 text-center text-zinc-500 font-sans">
                        No Bronze pipeline runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.slice(0, 15).map((run) => (
                      <tr key={run.run_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3.5 font-semibold text-zinc-200">
                          #{run.run_id}
                        </td>
                        <td className="py-2 px-3.5">
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px] font-bold">
                            {run.symbol}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-zinc-400 text-[11px]">
                          {run.pipeline_type}
                        </td>
                        <td className="py-2 px-3.5 text-right font-bold text-zinc-100">
                          {run.records_ingested?.toLocaleString() || '0'}
                        </td>
                        <td className="py-2 px-3.5 text-right text-emerald-400">
                          {run.records_per_second ? `${Math.round(run.records_per_second).toLocaleString()} rec/s` : '—'}
                        </td>
                        <td className="py-2 px-3.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            run.status === 'SUCCESS' 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                              : run.status === 'RUNNING'
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          }`}>
                            {run.status}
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
        </>
      )}

      {/* Subcategory: ERROR HANDLING & LOGS */}
      {currentSub === 'errors' && (
        <div className="space-y-4">
          {/* Compact Error Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-400 uppercase font-semibold">Total Bronze Errors</div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono mt-0.5">
                {errors.length}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Filtered to Bronze pipeline components</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-rose-500/30 rounded-xl">
              <div className="text-[10px] text-rose-400 uppercase font-semibold">Unresolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-rose-400 font-mono mt-0.5">
                {unresolvedCount}
              </div>
              <div className="text-[10px] text-rose-400/70 mt-0.5">Requires engineer inspection</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl">
              <div className="text-[10px] text-emerald-400 uppercase font-semibold">Resolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono mt-0.5">
                {resolvedCount}
              </div>
              <div className="text-[10px] text-emerald-400/70 mt-0.5">Audited & mitigated</div>
            </div>
          </div>

          {/* Error Logs Table with Interactive Status Toggle */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100">Bronze Telemetry & Error Audit Log</h3>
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
                    <th className="py-2.5 px-3.5">Symbol</th>
                    <th className="py-2.5 px-3.5">Component</th>
                    <th className="py-2.5 px-3.5">Message</th>
                    <th className="py-2.5 px-3.5 text-center">Status (Click to Toggle)</th>
                    <th className="py-2.5 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  {errors.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6 text-center text-zinc-500 font-sans">
                        No errors recorded for Bronze layer.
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
                        <td className="py-2 px-3.5 font-mono text-[11px]">
                          {err.symbol || 'SYSTEM'}
                        </td>
                        <td className="py-2 px-3.5 font-mono text-zinc-400 text-[11px]">
                          {err.component || err.pipeline_step}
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
                            title="Click to toggle Active / Resolved"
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
                            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-amber-400 rounded text-[11px] font-semibold transition-colors"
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
          {/* Section: Storage Contract & Partition Spec */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-amber-400" />
                  <span>Raw Lakehouse Ingestion Contract & Storage Partition Spec</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Physical Storage Target: <code className="text-amber-300 font-mono">s3a://crypto-lakehouse/bronze/crypto_trades/</code>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-mono text-xs font-semibold">
                Format: Delta Lake / Parquet + Snappy
              </span>
            </div>

            {/* Partition Layout Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Partition Key Strategy</div>
                <div className="text-xs font-mono font-bold text-zinc-200 mt-1">trade_date=YYYY-MM-DD</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Derived from Binance event trade timestamp</div>
              </div>
              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Partition Granularity</div>
                <div className="text-xs font-mono font-bold text-zinc-200 mt-1">Daily Discrete Folders</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Eliminates whole-table directory scans</div>
              </div>
              <div className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Transaction Protocol</div>
                <div className="text-xs font-mono font-bold text-zinc-200 mt-1">ACID Delta Log (_delta_log)</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Atomic commits with append-only guarantees</div>
              </div>
            </div>

            {/* Partition Footprint Cards */}
            <div className="mt-4">
              <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2 font-mono">
                Active Delta Partition Footprints ({partitions.length} partitions)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto custom-scrollbar p-1">
                {partitions.map((p, idx) => (
                  <div key={idx} className="p-2.5 bg-zinc-950/60 border border-zinc-800/80 rounded-lg text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 font-mono text-[10px] font-bold">
                        {p.symbol}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">{p.trade_date}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span>Rows: <b className="text-zinc-200 font-mono">{p.row_count?.toLocaleString()}</b></span>
                      <span>Files: <b className="text-zinc-200 font-mono">{p.file_count}</b></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Raw Schema Definition Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/40">
              <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                <Table2 className="w-4 h-4 text-amber-400" />
                <span>Bronze Raw Trades Schema Contract</span>
              </h3>
            </div>
            <div className="p-4">
              <table className="w-full text-left text-xs font-mono">
                <thead className="text-zinc-400 border-b border-zinc-800 text-[10px] uppercase">
                  <tr>
                    <th className="py-2">Field</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Contract Constraint</th>
                    <th className="py-2">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
                  <tr>
                    <td className="py-2 text-amber-300 font-bold">raw_payload</td>
                    <td className="py-2 text-purple-300">STRING / JSON</td>
                    <td className="py-2 text-zinc-400">NOT NULL</td>
                    <td className="py-2 text-zinc-400 font-sans">Unmodified trade payload directly from Binance WebSocket / Archive</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-amber-300 font-bold">symbol</td>
                    <td className="py-2 text-purple-300">VARCHAR(16)</td>
                    <td className="py-2 text-zinc-400">NOT NULL</td>
                    <td className="py-2 text-zinc-400 font-sans">Crypto trading pair (BTCUSDT, ETHUSDT, SOLUSDT)</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-amber-300 font-bold">source</td>
                    <td className="py-2 text-purple-300">VARCHAR(32)</td>
                    <td className="py-2 text-zinc-400">IN ('binance_vision', 'binance_hot_ws')</td>
                    <td className="py-2 text-zinc-400 font-sans">Lineage provenance origin</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-amber-300 font-bold">ingested_at</td>
                    <td className="py-2 text-purple-300">TIMESTAMPTZ</td>
                    <td className="py-2 text-zinc-400">DEFAULT NOW()</td>
                    <td className="py-2 text-zinc-400 font-sans">UTC Lakehouse ingestion receipt timestamp</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-amber-300 font-bold">trade_date</td>
                    <td className="py-2 text-purple-300">DATE</td>
                    <td className="py-2 text-emerald-400 font-bold">PARTITION KEY</td>
                    <td className="py-2 text-zinc-400 font-sans">Discrete daily storage partition date (YYYY-MM-DD)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
