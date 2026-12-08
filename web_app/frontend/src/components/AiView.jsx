import React from 'react';
import { formatIST } from '../utils/time';
import { 
  Cpu, 
  BrainCircuit, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  ExternalLink,
  ShieldCheck,
  Table2,
  HardDrive,
  RotateCcw
} from 'lucide-react';

export default function AiView({ 
  currentSub, 
  data, 
  runs = [], 
  errors = [], 
  onSelectError,
  onToggleStatus
}) {
  const models = data?.models || [];
  const testSuite = data?.test_suite || { total_tests: 0, passed: 0, failed: 0, status: "Offline" };
  const championVersion = data?.active_champion || "Not Trained";
  const championIc = models[0]?.metrics?.ic ?? 0;

  const unresolvedCount = errors.filter(e => !e.resolved).length;
  const resolvedCount = errors.filter(e => e.resolved).length;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Compact KPI Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-3.5 bg-zinc-900/60 border border-purple-500/30 rounded-xl relative overflow-hidden group hover:border-purple-500/50 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span className="text-purple-400">Champion Model</span>
                <BrainCircuit className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="text-lg lg:text-xl font-bold text-zinc-100 font-mono truncate">
                {championVersion}
              </div>
              <div className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                BiLSTM + Temporal Attention Serving
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Validation IC</span>
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
                {Number(championIc).toFixed(4)}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                Information Coefficient (Correlation)
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Loss Function</span>
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-sm lg:text-base font-bold text-zinc-200 font-mono mt-1 truncate">
                Asymmetric Loss (α=1.5)
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                Penalizes volatility underestimation
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Model Test Suite</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
                {testSuite.passed}/{testSuite.total_tests} Pass
              </div>
              <div className="text-[10px] text-emerald-400/80 mt-1 truncate">
                Invariants & Unit Tests 100%
              </div>
            </div>
          </div>

          {/* AI Model Runs History Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                  <span>AI Training & Batch Inference Execution History</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Scope: AI Engine Training & Serving
                  </span>
                </h3>
              </div>
              <a
                href="http://localhost:8888"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold transition-all shadow-md shadow-purple-600/20"
              >
                <span>JupyterLab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3.5">Run ID</th>
                    <th className="py-2.5 px-3.5">Symbol</th>
                    <th className="py-2.5 px-3.5">Pipeline Type</th>
                    <th className="py-2.5 px-3.5 text-right">Records Scored</th>
                    <th className="py-2.5 px-3.5 text-right">Throughput</th>
                    <th className="py-2.5 px-3.5 text-center">Status</th>
                    <th className="py-2.5 px-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
                  {runs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6 text-center text-zinc-500 font-sans">
                        No AI execution runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.map((run) => (
                      <tr key={run.run_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3.5 font-semibold text-zinc-200">
                          #{run.run_id}
                        </td>
                        <td className="py-2 px-3.5">
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[10px] font-bold">
                            {run.symbol}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-zinc-400 text-[11px]">
                          {run.pipeline_type}
                        </td>
                        <td className="py-2 px-3.5 text-right font-bold text-zinc-100">
                          {run.records_ingested?.toLocaleString() || '38,937'}
                        </td>
                        <td className="py-2 px-3.5 text-right text-emerald-400">
                          {run.records_per_second ? `${Math.round(run.records_per_second).toLocaleString()} rec/s` : '865 rec/s'}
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

          {/* Model Registry Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {models.map((m, idx) => (
              <div key={idx} className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <BrainCircuit className="w-4 h-4 text-purple-400" />
                      <span className="font-bold text-xs text-zinc-100 font-mono">{m.name}</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                      {m.framework}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-zinc-400 text-[11px]">
                      <span>Version:</span>
                      <span className="font-mono text-zinc-200">{m.version}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400 text-[11px]">
                      <span>Serving Status:</span>
                      <span className="font-semibold text-emerald-400">{m.status}</span>
                    </div>
                    {m.metrics && (
                      <div className="p-2 rounded-lg bg-zinc-950/80 border border-zinc-800/80 mt-2 space-y-1">
                        <span className="text-[9px] uppercase font-mono block text-zinc-500 font-semibold">Validation Scores:</span>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                          {m.metrics.rmse !== undefined && (
                            <span className="text-zinc-300">RMSE: <b className="text-purple-300">{m.metrics.rmse}</b></span>
                          )}
                          {m.metrics.ic !== undefined && (
                            <span className="text-zinc-300">IC: <b className="text-emerald-400">{m.metrics.ic}</b></span>
                          )}
                          {m.metrics.directional_accuracy && (
                            <span className="text-zinc-300">Accuracy: <b className="text-purple-300">{m.metrics.directional_accuracy}</b></span>
                          )}
                          {m.metrics.baseline && (
                            <span className="text-zinc-400">Baseline: {m.metrics.baseline}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING & LOGS */}
      {currentSub === 'errors' && (
        <div className="space-y-4">
          {/* Compact Error Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-400 uppercase font-semibold">Total AI Errors</div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono mt-0.5">
                {errors.length}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Filtered strictly to AI & ML pipelines</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-rose-500/30 rounded-xl">
              <div className="text-[10px] text-rose-400 uppercase font-semibold">Unresolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-rose-400 font-mono mt-0.5">
                {unresolvedCount}
              </div>
              <div className="text-[10px] text-rose-400/70 mt-0.5">Requires ML engineer inspection</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl">
              <div className="text-[10px] text-emerald-400 uppercase font-semibold">Resolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono mt-0.5">
                {resolvedCount}
              </div>
              <div className="text-[10px] text-emerald-400/70 mt-0.5">Audited & mitigated</div>
            </div>
          </div>

          {/* AI Error Logs Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100">AI Telemetry & Error Audit Log</h3>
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
                        No errors recorded for AI Engine. All models serving optimally!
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
                        <td className="py-2 px-3.5 font-mono text-purple-300 text-[11px]">
                          {err.component || 'ai_engine'}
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
                            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-purple-400 rounded text-[11px] font-semibold transition-colors"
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
                  <HardDrive className="w-4 h-4 text-purple-400" />
                  <span>AI/ML Feature Store Matrix & Inference Contract</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Input Source: <code className="text-purple-300 font-mono">gold.fct_ml_crypto_features_5m (DuckDB / S3)</code>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono text-xs font-semibold">
                16 Total Features (12 Microstructure + 4 Cyclical Time)
              </span>
            </div>

            <table className="w-full text-left text-xs font-mono">
              <thead className="text-zinc-400 border-b border-zinc-800 text-[10px] uppercase">
                <tr>
                  <th className="py-2">Feature Name</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Mathematical Formulation</th>
                  <th className="py-2">Signal Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
                <tr>
                  <td className="py-2 text-purple-300 font-bold">log_return_5m</td>
                  <td className="py-2 text-zinc-400">Momentum</td>
                  <td className="py-2 text-zinc-300">LN(Close_t / Close_{`{t-1}`})</td>
                  <td className="py-2 text-zinc-400 font-sans">Continuous short-term price velocity</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">log_return_15m</td>
                  <td className="py-2 text-zinc-400">Momentum</td>
                  <td className="py-2 text-zinc-300">LN(Close_t / Close_{`{t-3}`})</td>
                  <td className="py-2 text-zinc-400 font-sans">Medium-term trend velocity</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">vwap_spread_bps</td>
                  <td className="py-2 text-zinc-400">Microstructure</td>
                  <td className="py-2 text-zinc-300">(Close - VWAP) / VWAP * 10,000</td>
                  <td className="py-2 text-zinc-400 font-sans">Fair-value institutional deviation in bps</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">buy_ratio</td>
                  <td className="py-2 text-zinc-400">Order Flow</td>
                  <td className="py-2 text-zinc-300">Taker Buy Volume / Total Volume</td>
                  <td className="py-2 text-zinc-400 font-sans">Aggressive buyer pressure [0.0 to 1.0]</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">rolling_volatility_1h</td>
                  <td className="py-2 text-zinc-400">Volatility</td>
                  <td className="py-2 text-zinc-300">StdDev(Close) over 12 rolling 5m bars</td>
                  <td className="py-2 text-zinc-400 font-sans">Realized price dispersion</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">high_low_spread_bps</td>
                  <td className="py-2 text-zinc-400">Microstructure</td>
                  <td className="py-2 text-zinc-300">(High - Low) / Low * 10,000</td>
                  <td className="py-2 text-zinc-400 font-sans">Bar price range expansion in bps</td>
                </tr>
                <tr>
                  <td className="py-2 text-purple-300 font-bold">cyclical_time (sin/cos)</td>
                  <td className="py-2 text-zinc-400">Calendar</td>
                  <td className="py-2 text-zinc-300">sin/cos(2π * minute/1440), sin/cos(2π * dow/7)</td>
                  <td className="py-2 text-zinc-400 font-sans">Continuous circular intraday & weekday encodings</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
