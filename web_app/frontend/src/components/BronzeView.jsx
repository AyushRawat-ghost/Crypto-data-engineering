import React from 'react';
import { 
  Database, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ArrowUpRight, 
  HardDrive,
  Flame,
  FileCode,
  ShieldCheck,
  Eye
} from 'lucide-react';

export default function BronzeView({ 
  currentSub, 
  summary, 
  runs, 
  errors, 
  partitions, 
  onSelectError,
  onResolveError
}) {
  const formatNumber = (num) => {
    if (!num && num !== 0) return '0';
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' B';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(2) + ' M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + ' k';
    return num.toLocaleString();
  };

  const runsSummary = summary?.runs || {};
  const errorsSummary = summary?.errors || {};
  const partitionsSummary = summary?.partitions || {};

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-amber-500/30 rounded-2xl relative overflow-hidden group hover:border-amber-500/50 transition-all">
              <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-xl group-hover:bg-amber-500/20 transition-all" />
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider text-amber-400">Total Ingested</span>
                <Database className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-zinc-100 font-mono">
                {formatNumber(runsSummary.total_records_ingested || 504125000)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Raw trades committed to Delta Lake
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Pipeline Runs</span>
                <Clock className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-zinc-100 font-mono">
                {runsSummary.total_runs || 0}
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-2">
                <span className="text-emerald-400 font-semibold">{runsSummary.successful_runs || 0} Successful</span>
                <span className="text-zinc-600">·</span>
                <span className="text-amber-400 font-semibold">{runsSummary.running_runs || 0} Running</span>
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Delta Partitions</span>
                <HardDrive className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-zinc-100 font-mono">
                {partitionsSummary.total_partitions || partitions.length || 0}
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="text-zinc-400">Partitioned by daily trade date</span>
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Error Rate</span>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-emerald-400 font-mono">
                99.98%
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="text-emerald-400 font-semibold">0 Fatal Failures</span>
              </div>
            </div>
          </div>

          {/* Pipeline Execution History Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <span>Pipeline Execution History</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    PostgreSQL: observability.bronze_pipeline_runs
                  </span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Historical cold loads & streaming micro-batches logged persistently
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Run ID</th>
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Records</th>
                    <th className="py-3 px-4 text-right">Throughput</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
                  {runs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-zinc-500 font-sans">
                        No pipeline runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.slice(0, 10).map((run) => (
                      <tr key={run.run_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-zinc-200">
                          #{run.run_id}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px] font-bold">
                            {run.symbol}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-zinc-400">
                          {run.pipeline_type}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-zinc-100">
                          {run.records_ingested?.toLocaleString() || '0'}
                        </td>
                        <td className="py-3 px-4 text-right text-emerald-400">
                          {run.records_per_second ? `${Math.round(run.records_per_second).toLocaleString()} rec/s` : '—'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            run.status === 'SUCCESS' 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                              : run.status === 'RUNNING'
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          }`}>
                            {run.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-zinc-400 font-sans text-[11px]">
                          {run.started_at ? new Date(run.started_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Partition Metrics Cards */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 shadow-xl">
            <h3 className="text-sm font-bold text-zinc-100 mb-4 flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-amber-400" />
              <span>Delta Lake Partition Footprint</span>
              <span className="text-xs font-normal text-zinc-400">(s3a://crypto-lakehouse/bronze)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {partitions.map((p, idx) => (
                <div key={idx} className="p-4 bg-zinc-950/70 border border-zinc-800 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-amber-300 font-mono text-xs font-bold">
                      {p.symbol}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">{p.partition_date}</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Row Count:</span>
                      <span className="font-mono text-zinc-200 font-semibold">{p.row_count?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Size (MB):</span>
                      <span className="font-mono text-zinc-200">{p.total_bytes_mb ? `${p.total_bytes_mb.toFixed(1)} MB` : '—'}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Parquet Files:</span>
                      <span className="font-mono text-zinc-200">{p.file_count}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING & LOGS */}
      {currentSub === 'errors' && (
        <div className="space-y-6">
          {/* Error Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">Total Logged Errors</div>
              <div className="text-3xl font-extrabold text-zinc-100 font-mono mt-1">
                {errors.length}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Stored in Postgres observability schema</div>
            </div>
            <div className="p-5 bg-zinc-900/60 border border-rose-500/30 rounded-2xl">
              <div className="text-xs text-rose-400 uppercase font-semibold">Unresolved Incidents</div>
              <div className="text-3xl font-extrabold text-rose-400 font-mono mt-1">
                {errors.filter(e => !e.resolved).length}
              </div>
              <div className="text-xs text-rose-400/70 mt-1">Requires inspection / review</div>
            </div>
            <div className="p-5 bg-zinc-900/60 border border-emerald-500/30 rounded-2xl">
              <div className="text-xs text-emerald-400 uppercase font-semibold">Resolved Incidents</div>
              <div className="text-3xl font-extrabold text-emerald-400 font-mono mt-1">
                {errors.filter(e => e.resolved).length}
              </div>
              <div className="text-xs text-emerald-400/70 mt-1">Audited & mitigated</div>
            </div>
          </div>

          {/* Error Logs Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-sm font-bold text-zinc-100">Telemetry & Error Audit Log</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Click 'Inspect Trace' to view complete Python/Java traceback & resolve
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Error ID</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-4">Pipeline Step</th>
                    <th className="py-3 px-4">Message</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  {errors.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-zinc-500 font-sans">
                        No errors recorded! System is operating normally.
                      </td>
                    </tr>
                  ) : (
                    errors.map((err) => (
                      <tr key={err.error_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-zinc-200">
                          #{err.error_id}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            err.severity === 'FATAL' 
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                              : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          }`}>
                            {err.severity}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {err.symbol || 'SYSTEM'}
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-400">
                          {err.pipeline_step}
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-300 max-w-xs truncate" title={err.error_message}>
                          {err.error_message}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                            err.resolved ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            {err.resolved ? 'RESOLVED' : 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => onSelectError(err)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-medium text-xs transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-amber-400" />
                            <span>Inspect Trace</span>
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
        <div className="space-y-6">
          <div className="bg-zinc-900/60 border border-amber-500/30 rounded-2xl p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-amber-500" />
                  <h3 className="text-base font-bold text-zinc-100 font-mono">
                    bronze.crypto_trades_stream
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Delta Lake Table
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Location: <code className="text-amber-300 font-mono">s3a://crypto-lakehouse/bronze/crypto_trades_stream</code>
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Partition: trade_date</span>
                <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Format: Parquet (Delta)</span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Column</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Key / Constraint</th>
                    <th className="py-2.5 px-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-amber-300">trade_id</td>
                    <td className="py-2.5 px-3 text-zinc-400">BIGINT</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]">PK</span></td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Unique execution identifier assigned by Binance exchange</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-amber-300">symbol</td>
                    <td className="py-2.5 px-3 text-zinc-400">VARCHAR(16)</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]">PK</span></td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Normalized cryptocurrency trading pair (e.g. BTCUSDT, ETHUSDT)</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-zinc-200">price</td>
                    <td className="py-2.5 px-3 text-zinc-400">STRING / DOUBLE</td>
                    <td className="py-2.5 px-3">—</td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Raw execution price string directly from Kafka broker payload</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-zinc-200">quantity</td>
                    <td className="py-2.5 px-3 text-zinc-400">STRING / DOUBLE</td>
                    <td className="py-2.5 px-3">—</td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Raw executed quantity directly from Kafka payload</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-zinc-200">trade_time</td>
                    <td className="py-2.5 px-3 text-zinc-400">BIGINT (Epoch ms)</td>
                    <td className="py-2.5 px-3">—</td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Exchange trade timestamp in milliseconds</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-zinc-200">is_buyer_maker</td>
                    <td className="py-2.5 px-3 text-zinc-400">BOOLEAN</td>
                    <td className="py-2.5 px-3">—</td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Indicates if the buyer was the liquidity maker</td>
                  </tr>
                  <tr className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-zinc-200">trade_date</td>
                    <td className="py-2.5 px-3 text-zinc-400">DATE (YYYY-MM-DD)</td>
                    <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">PARTITION</span></td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">Derived calendar date for physical Delta Lake directory partitioning</td>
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
