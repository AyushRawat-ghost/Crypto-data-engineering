import React from 'react';
import { 
  Layers, 
  CheckCircle, 
  AlertCircle, 
  Scale, 
  ArrowRightLeft, 
  Filter, 
  FileSpreadsheet,
  Check
} from 'lucide-react';

export default function SilverView({ currentSub, data }) {
  const metrics = data?.metrics || {};
  const schema = data?.model_schema || {};
  const errors = data?.errors || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Top Banner */}
          <div className="p-6 bg-gradient-to-r from-slate-900 via-zinc-900 to-zinc-950 border border-slate-500/30 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/20 text-slate-200 border border-slate-500/40">
                  Silver Layer Status
                </span>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs text-amber-300 font-mono font-medium">Ready to Build & Transform</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Deduplication & Financial Enrichment Pipeline
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Normalizes raw Bronze trades into pristine financial records with exact Decimal(18,8) precision, calculated quote volumes, and strict quality checks.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Deduplication Key</div>
                <div className="text-xs font-mono font-bold text-slate-200 mt-0.5">(symbol, trade_id)</div>
              </div>
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Target Path</div>
                <div className="text-xs font-mono font-bold text-slate-300 mt-0.5">silver/crypto_trades</div>
              </div>
            </div>
          </div>

          {/* Technical Invariants & Rules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold uppercase mb-3">
                <Scale className="w-4 h-4 text-slate-400" />
                Decimal Precision
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Prevents IEEE-754 floating point distortion by casting all trade prices and quantities to <code className="text-slate-200 font-mono">Decimal(18, 8)</code>.
              </p>
              <div className="mt-3 p-2 bg-zinc-950 rounded border border-zinc-800 font-mono text-[11px] text-slate-300">
                col("price").cast(DecimalType(18, 8))
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold uppercase mb-3">
                <ArrowRightLeft className="w-4 h-4 text-slate-400" />
                Financial Enrichments
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Computes <code className="text-slate-200 font-mono">quote_volume = price * qty</code> and evaluates <code className="text-slate-200 font-mono">taker_side</code> (BUY / SELL) based on liquidity maker flag.
              </p>
              <div className="mt-3 p-2 bg-zinc-950 rounded border border-zinc-800 font-mono text-[11px] text-slate-300">
                when(is_buyer_maker, "SELL").otherwise("BUY")
              </div>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold uppercase mb-3">
                <Filter className="w-4 h-4 text-slate-400" />
                Data Quality Audits
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Drops and logs corrupted payloads where price ≤ 0, quantity ≤ 0, or timestamps are outside acceptable exchange limits.
              </p>
              <div className="mt-3 p-2 bg-zinc-950 rounded border border-zinc-800 font-mono text-[11px] text-emerald-400">
                5 Data Quality Rules Configured
              </div>
            </div>
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING & LOGS */}
      {currentSub === 'errors' && (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-xl">
          <h3 className="text-sm font-bold text-zinc-100 mb-2 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-slate-400" />
            <span>Silver Layer Data Quality Exception Logs</span>
          </h3>
          <p className="text-xs text-zinc-400 mb-4">
            Corrupt records filtered during Silver transformation are quarantined and logged to Postgres.
          </p>

          <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/60">
            {errors.map((err, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-slate-300">{err.type}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {err.severity}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-1 font-mono">
                    {err.message}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span>{err.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="bg-zinc-900/60 border border-slate-500/30 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-slate-400" />
                <h3 className="text-base font-bold text-zinc-100 font-mono">
                  {schema.table || 'silver.crypto_trades'}
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-500/20 text-slate-200 border border-slate-400/30">
                  Enriched Delta Table
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Target: <code className="text-slate-300 font-mono">s3a://crypto-lakehouse/silver/crypto_trades</code>
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">Column</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Key</th>
                  <th className="py-2.5 px-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                {(schema.columns || []).map((col, idx) => (
                  <tr key={idx} className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-slate-200">{col.name}</td>
                    <td className="py-2.5 px-3 text-zinc-400">{col.type}</td>
                    <td className="py-2.5 px-3">
                      {col.key ? (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                          col.key === 'PK' ? 'bg-zinc-800 text-amber-300' : 'bg-slate-500/20 text-slate-300'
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
      )}
    </div>
  );
}
