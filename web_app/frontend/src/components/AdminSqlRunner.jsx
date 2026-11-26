import React, { useState } from 'react';
import { 
  Database, 
  Play, 
  Clock, 
  Code2, 
  Sparkles, 
  Layers, 
  CheckCircle2, 
  AlertCircle,
  Download,
  Copy,
  Check
} from 'lucide-react';

const PRESET_QUERIES = [
  {
    name: "Latest 1-Minute OHLCV & VWAP",
    db: "duckdb",
    sql: "SELECT symbol, bucket_time, open, high, low, close, volume, vwap, trade_count FROM fct_crypto_ohlcv_1m ORDER BY bucket_time DESC LIMIT 15;"
  },
  {
    name: "5-Minute AI Microstructure Feature Store",
    db: "duckdb",
    sql: "SELECT symbol, bucket_time, log_return_5m, vwap_spread_bps, buy_ratio, rolling_volatility_1h, high_low_spread_bps FROM fct_ml_crypto_features_5m ORDER BY bucket_time DESC LIMIT 15;"
  },
  {
    name: "Daily Executive Market Summaries",
    db: "duckdb",
    sql: "SELECT symbol, trade_date, open_price, high_price, low_price, close_price, daily_volume, daily_vwap, total_trades FROM fct_daily_market_summary ORDER BY trade_date DESC LIMIT 10;"
  },
  {
    name: "Recent Pipeline Execution Runs (Observability)",
    db: "postgres",
    sql: "SELECT run_id, pipeline_type, symbol, target_partition, status, records_ingested, duration_seconds, started_at FROM observability.bronze_pipeline_runs ORDER BY started_at DESC LIMIT 15;"
  },
  {
    name: "Active & Unresolved Incident Log",
    db: "postgres",
    sql: "SELECT error_id, severity, component, error_message, timestamp, is_resolved FROM observability.bronze_error_logs ORDER BY timestamp DESC LIMIT 15;"
  }
];

export default function AdminSqlRunner() {
  const [selectedDb, setSelectedDb] = useState("duckdb");
  const [sqlQuery, setSqlQuery] = useState(PRESET_QUERIES[0].sql);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleExecute = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/sql/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: sqlQuery,
          database: selectedDb,
          limit: 100
        })
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.detail || "Query execution failed.");
      }
      setResult(json);
    } catch (err) {
      setErrorMsg(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPreset = (preset) => {
    setSelectedDb(preset.db);
    setSqlQuery(preset.sql);
  };

  const handleCopyResults = () => {
    if (!result) return;
    const csv = [
      result.columns.join(','),
      ...result.rows.map(r => r.join(','))
    ].join('\n');
    navigator.clipboard.writeText(csv);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-amber-950/40 via-zinc-900 to-zinc-950 border border-amber-500/30 rounded-xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Admin SQL & Marts Console
            </span>
            <span className="text-xs text-zinc-400 font-mono">Live DuckDB & PostgreSQL Execution</span>
          </div>
          <h2 className="text-lg font-bold text-zinc-100 mt-1">
            Interactive Analytical Query & Mart Inspector
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-xl">
            Directly test and explore DuckDB dimensional marts, AI feature stores, and PostgreSQL observability metadata.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
            <button
              onClick={() => setSelectedDb("duckdb")}
              className={`px-3 py-1 text-xs font-mono font-bold rounded-md transition-all ${
                selectedDb === "duckdb"
                  ? 'bg-amber-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              DuckDB (Gold Marts)
            </button>
            <button
              onClick={() => setSelectedDb("postgres")}
              className={`px-3 py-1 text-xs font-mono font-bold rounded-md transition-all ${
                selectedDb === "postgres"
                  ? 'bg-sky-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              PostgreSQL (Observability)
            </button>
          </div>
        </div>
      </div>

      {/* Preset Queries Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-[10px] uppercase font-mono text-zinc-500 font-bold mr-1">Templates:</span>
        {PRESET_QUERIES.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleSelectPreset(p)}
            className="px-2.5 py-1 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-[11px] font-mono text-zinc-300 hover:text-white transition-colors"
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* SQL Editor Area */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 shadow-xl">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <Code2 className="w-4 h-4 text-amber-400" />
            <span>SQL Query Statement:</span>
          </div>
          <button
            onClick={handleExecute}
            disabled={loading}
            className="px-4 py-1.5 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-zinc-950 font-bold text-xs font-mono rounded-lg transition-all shadow-md shadow-amber-600/20 inline-flex items-center gap-1.5"
          >
            <Play className={`w-3.5 h-3.5 fill-zinc-950 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Executing...' : 'Run Query'}</span>
          </button>
        </div>

        <textarea
          value={sqlQuery}
          onChange={(e) => setSqlQuery(e.target.value)}
          rows={4}
          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500/60 leading-relaxed custom-scrollbar resize-y"
          placeholder="Enter SQL statement..."
        />
      </div>

      {/* Error Message Alert */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Query Error:</div>
            <div className="mt-0.5 text-rose-400/90">{errorMsg}</div>
          </div>
        </div>
      )}

      {/* Results Table */}
      {result && (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl animate-fade-in">
          <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-zinc-200">Query Results</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                {result.row_count} rows in {result.execution_time_ms} ms
              </span>
              <span className="text-[10px] font-mono text-zinc-500">
                Database: {result.database}
              </span>
            </div>

            <button
              onClick={handleCopyResults}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-xs font-mono transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied CSV' : 'Copy CSV'}</span>
            </button>
          </div>

          <div className="overflow-x-auto max-h-96 custom-scrollbar">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[10px] sticky top-0">
                <tr>
                  {result.columns.map((col, idx) => (
                    <th key={idx} className="py-2 px-3 whitespace-nowrap">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
                {result.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-zinc-800/40">
                    {row.map((val, cIdx) => (
                      <td key={cIdx} className="py-1.5 px-3 whitespace-nowrap">
                        {val === null || val === undefined ? (
                          <span className="text-zinc-600 italic">null</span>
                        ) : typeof val === 'number' ? (
                          <span className="text-amber-300">{val}</span>
                        ) : (
                          String(val)
                        )}
                      </td>
                    ))}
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
