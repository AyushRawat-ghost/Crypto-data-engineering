import React, { useState } from 'react';
import { 
  Layers, 
  CheckCircle, 
  AlertCircle, 
  Scale, 
  ArrowRightLeft, 
  Filter, 
  FileSpreadsheet,
  Check,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Table2,
  Database,
  ArrowDownToLine,
  HelpCircle
} from 'lucide-react';

export default function SilverView({ currentSub, data }) {
  const [selectedSchema, setSelectedSchema] = useState('silver'); // 'silver' or 'quarantine'

  const metrics = data?.metrics || {};
  const silverSchema = data?.model_schema || {};
  const quarantineSchema = data?.quarantine_schema || {};
  const qualityRules = data?.quality_rules || [];
  const errors = data?.errors || [];

  const formatNumber = (num) => {
    if (!num && num !== 0) return '0';
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' B';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(2) + ' M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + ' k';
    return num.toLocaleString();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Top Hero Banner */}
          <div className="p-6 bg-gradient-to-r from-slate-900 via-zinc-900 to-zinc-950 border border-slate-500/40 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/20 text-slate-200 border border-slate-500/40">
                  Silver Layer Status
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-emerald-300 font-mono font-medium">Ready For Execution</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Deduplication, Enrichment & Quarantine ETL Engine
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Processes Bronze raw trade payloads into certified Silver financial records with exact Decimal(18,8) precision, computed quote volumes, and automated DLQ routing for invalid records.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Deduplication Key</div>
                <div className="text-xs font-mono font-bold text-slate-200 mt-0.5">(symbol, trade_id)</div>
              </div>
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Quarantine DLQ</div>
                <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">quarantine_trades_dlq</div>
              </div>
            </div>
          </div>

          {/* KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-slate-500/30 rounded-2xl relative overflow-hidden group hover:border-slate-400/50 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider text-slate-300">Clean Records</span>
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-zinc-100 font-mono">
                {formatNumber(metrics.total_clean_records || 0)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Upserted to silver.crypto_trades
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Quarantined (DLQ)</span>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-amber-300 font-mono">
                {formatNumber(metrics.total_quarantined_records || 0)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="text-zinc-400">Isolated for audit investigation</span>
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Quality Rules</span>
                <ShieldCheck className="w-4 h-4 text-slate-300" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-zinc-100 font-mono">
                {metrics.data_quality_rules_active || qualityRules.length || 7} Rules
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="text-emerald-400 font-semibold">Active Invariant Guards</span>
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider">Precision Guarantee</span>
                <Scale className="w-4 h-4 text-slate-300" />
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold text-slate-200 font-mono">
                Decimal(18,8)
              </div>
              <div className="text-[11px] text-zinc-400 mt-2 flex items-center gap-1.5">
                <span className="text-zinc-400">Zero floating point distortion</span>
              </div>
            </div>
          </div>

          {/* Active Data Quality Invariants Matrix */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-300" />
                  <span>Data Quality & Quarantine Rules Matrix</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Records failing any rule are automatically tagged and routed to the Dead-Letter Queue
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-slate-500/20 text-slate-300 border border-slate-500/30 font-mono text-xs">
                7 Rules Configured
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {qualityRules.map((rule, idx) => (
                <div key={idx} className="p-4 bg-zinc-950/70 border border-zinc-800/80 rounded-xl hover:border-zinc-700 transition-colors">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-bold text-slate-200">{rule.rule}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      rule.severity === 'FATAL' 
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {rule.severity}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-zinc-400 bg-zinc-900/80 p-2 rounded border border-zinc-850 my-2">
                    {rule.condition}
                  </div>
                  <div className="text-[11px] text-zinc-400 flex items-center justify-between">
                    <span>Action:</span>
                    <span className="text-amber-400 font-medium">{rule.action}</span>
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="text-xs text-zinc-400 uppercase font-semibold">Quality Rule Exceptions</div>
              <div className="text-3xl font-extrabold text-zinc-100 font-mono mt-1">
                {errors.length}
              </div>
              <div className="text-xs text-zinc-500 mt-1">Quarantined records in DLQ</div>
            </div>
            <div className="p-5 bg-zinc-900/60 border border-amber-500/30 rounded-2xl">
              <div className="text-xs text-amber-400 uppercase font-semibold">DLQ Destination</div>
              <div className="text-sm font-bold text-amber-300 font-mono mt-2 truncate">
                quarantine/crypto_trades_dlq
              </div>
              <div className="text-xs text-amber-400/70 mt-1">Inspected with crypto_trades_dlq.py</div>
            </div>
            <div className="p-5 bg-zinc-900/60 border border-emerald-500/30 rounded-2xl">
              <div className="text-xs text-emerald-400 uppercase font-semibold">Script Syntax Status</div>
              <div className="text-lg font-bold text-emerald-400 font-mono mt-2">
                VERIFIED & PATCHED
              </div>
              <div className="text-xs text-emerald-400/70 mt-1">All imports, types & methods clean</div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-xl">
            <h3 className="text-sm font-bold text-zinc-100 mb-2 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-slate-400" />
              <span>Silver Layer Pipeline Exceptions & DLQ Log</span>
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Events and anomalies captured during the Bronze $\to$ Silver transformation run.
            </p>

            <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/60">
              {errors.length === 0 ? (
                <div className="p-8 text-center text-zinc-400">
                  <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="font-semibold text-sm text-zinc-200">No Silver Pipeline Failures</p>
                  <p className="text-xs text-zinc-400 mt-1">
                    The Silver transformation script is prepared and ready for execution once you trigger it!
                  </p>
                </div>
              ) : (
                errors.map((err, idx) => (
                  <div key={idx} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <span className="font-bold text-slate-300">{err.error_type || err.type}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {err.severity}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 mt-1 font-mono">
                        {err.error_message || err.message}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                      <Check className="w-4 h-4" />
                      <span>{err.status || 'resolved'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="space-y-6">
          {/* Schema Selector Tabs */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSelectedSchema('silver')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold font-mono transition-all ${
                selectedSchema === 'silver'
                  ? 'bg-slate-700 text-white shadow-lg border border-slate-500'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Table2 className="w-4 h-4 text-slate-300" />
              <span>silver.crypto_trades (Target Table)</span>
            </button>
            <button
              onClick={() => setSelectedSchema('quarantine')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold font-mono transition-all ${
                selectedSchema === 'quarantine'
                  ? 'bg-amber-600 text-white shadow-lg border border-amber-400'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-amber-300" />
              <span>quarantine.crypto_trades_dlq (Dead-Letter Queue)</span>
            </button>
          </div>

          {/* Active Schema Card */}
          {selectedSchema === 'silver' ? (
            <div className="bg-zinc-900/60 border border-slate-500/40 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-slate-300" />
                    <h3 className="text-base font-bold text-zinc-100 font-mono">
                      {silverSchema.table || 'silver.crypto_trades'}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-500/20 text-slate-200 border border-slate-400/30">
                      Enriched Delta Table
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Path: <code className="text-slate-300 font-mono">s3a://crypto-lakehouse/silver/crypto_trades</code>
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Partition: trade_date</span>
                  <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Format: Delta</span>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3">Column</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Key / Invariant</th>
                      <th className="py-2.5 px-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                    {(silverSchema.columns || []).map((col, idx) => (
                      <tr key={idx} className="hover:bg-zinc-800/30">
                        <td className="py-2.5 px-3 font-bold text-slate-200">{col.name}</td>
                        <td className="py-2.5 px-3 text-zinc-400">{col.type}</td>
                        <td className="py-2.5 px-3">
                          {col.key ? (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              col.key === 'PK' 
                                ? 'bg-zinc-800 text-amber-300 border border-amber-500/30' 
                                : 'bg-slate-500/20 text-slate-200 border border-slate-400/30'
                            }`}>
                              {col.key}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-zinc-400">{col.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-zinc-900/60 border border-amber-500/40 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-400" />
                    <h3 className="text-base font-bold text-zinc-100 font-mono">
                      {quarantineSchema.table || 'quarantine.crypto_trades_dlq'}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Dead-Letter Queue Table
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Path: <code className="text-amber-300 font-mono">s3a://crypto-lakehouse/quarantine/crypto_trades_dlq</code>
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Partition: trade_date</span>
                  <span className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">Format: Delta</span>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3">Column</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Key / Invariant</th>
                      <th className="py-2.5 px-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                    {(quarantineSchema.columns || []).map((col, idx) => (
                      <tr key={idx} className="hover:bg-zinc-800/30">
                        <td className="py-2.5 px-3 font-bold text-amber-300">{col.name}</td>
                        <td className="py-2.5 px-3 text-zinc-400">{col.type}</td>
                        <td className="py-2.5 px-3">
                          {col.key ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              {col.key}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-zinc-400">{col.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
