import React from 'react';
import { 
  Coins, 
  BarChart3, 
  TrendingUp, 
  Calculator, 
  Calendar,
  Layers
} from 'lucide-react';

export default function GoldView({ currentSub, data }) {
  const metrics = data?.metrics || {};
  const schema = data?.model_schema || {};

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          <div className="p-6 bg-gradient-to-r from-yellow-950/40 via-zinc-900 to-zinc-950 border border-yellow-500/30 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                  Gold Layer Architecture
                </span>
                <span className="w-2 h-2 rounded-full bg-zinc-500" />
                <span className="text-xs text-zinc-400 font-mono">Planned / Scaffolded</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Real-Time Financial Aggregates & OHLCV Engine
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Transforms Silver trade streams into multi-resolution candlestick bars (1m, 5m, 1h) and volume-weighted indicators for analytical querying and AI model training.
              </p>
            </div>

            <div className="flex gap-2">
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">Aggregation Windows</div>
                <div className="text-xs font-mono font-bold text-yellow-400 mt-0.5">1m · 5m · 15m · 1h</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-yellow-400 text-xs font-semibold uppercase mb-3">
                <BarChart3 className="w-4 h-4" />
                OHLCV Candlesticks
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Calculates <code className="text-yellow-300 font-mono">Open, High, Low, Close, Volume</code> per interval with tumbling and sliding watermark windows.
              </p>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-yellow-400 text-xs font-semibold uppercase mb-3">
                <Calculator className="w-4 h-4" />
                Continuous VWAP
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Computes <code className="text-yellow-300 font-mono">∑(Price * Qty) / ∑Qty</code> over rolling intraday intervals to benchmark price efficiency.
              </p>
            </div>

            <div className="p-5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
              <div className="flex items-center gap-2 text-yellow-400 text-xs font-semibold uppercase mb-3">
                <TrendingUp className="w-4 h-4" />
                AI Feature Feeds
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Serves low-latency feature vectors to the AI training pipeline without reprocessing raw tick-by-tick records.
              </p>
            </div>
          </div>
        </>
      )}

      {/* Subcategory: ERROR HANDLING */}
      {currentSub === 'errors' && (
        <div className="p-8 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl">
          <Coins className="w-8 h-8 text-yellow-400/60 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-zinc-200">No Gold Layer Incidents</h4>
          <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
            Gold layer aggregations are staged to begin once the Silver layer tables are populated.
          </p>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="bg-zinc-900/60 border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-yellow-400" />
                <h3 className="text-base font-bold text-zinc-100 font-mono">
                  {schema.table || 'gold.crypto_ohlcv_1m'}
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                  Gold Summary Table
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">Column</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Key</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                {(schema.columns || []).map((col, idx) => (
                  <tr key={idx} className="hover:bg-zinc-800/30">
                    <td className="py-2.5 px-3 font-bold text-yellow-300">{col.name}</td>
                    <td className="py-2.5 px-3 text-zinc-400">{col.type}</td>
                    <td className="py-2.5 px-3">
                      {col.key ? (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-yellow-300 text-[10px]">
                          {col.key}
                        </span>
                      ) : '—'}
                    </td>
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
