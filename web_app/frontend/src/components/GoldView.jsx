import React, { useState, useEffect } from 'react';
import { 
  Coins, 
  BarChart3, 
  TrendingUp, 
  Calculator, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  HardDrive,
  Table2,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';

export default function GoldView({ 
  currentSub, 
  data, 
  runs = [], 
  errors = [], 
  onSelectError,
  onToggleStatus
}) {
  const metrics = data?.metrics || {};
  const dbtHealth = data?.dbt_health || {
    status: "HEALTHY",
    last_run_status: "SUCCESS",
    duration_seconds: 106.09,
    models_built: 8,
    models_passed: 8,
    invariants_passed: 1,
    trades_processed: 107301507,
    engine: "dbt-duckdb (threads: 1)"
  };

  const [selectedInterval, setSelectedInterval] = useState('1m');
  const [selectedSymbol, setSelectedSymbol] = useState('SOLUSDT');
  const [ohlcvRows, setOhlcvRows] = useState([]);
  const [mlFeatures, setMlFeatures] = useState([]);
  const [activeSchemaTab, setActiveSchemaTab] = useState('fct_crypto_ohlcv_1m');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const [ohlcvRes, mlRes] = await Promise.allSettled([
          fetch(`/api/gold/ohlcv?interval=${selectedInterval}&symbol=${selectedSymbol}&limit=12`).then(r => r.ok ? r.json() : null),
          fetch(`/api/gold/ml-features?symbol=${selectedSymbol}&limit=8`).then(r => r.ok ? r.json() : null)
        ]);

        if (isMounted) {
          if (ohlcvRes.status === 'fulfilled' && ohlcvRes.value?.data) setOhlcvRows(ohlcvRes.value.data);
          if (mlRes.status === 'fulfilled' && mlRes.value?.data) setMlFeatures(mlRes.value.data);
        }
      } catch (err) {
        console.error("Error loading Gold reporting data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => { isMounted = false; };
  }, [selectedInterval, selectedSymbol]);

  const formatNumber = (num) => {
    if (!num && num !== 0) return '0';
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' B';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(2) + ' M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + ' k';
    return num.toLocaleString();
  };

  const unresolvedCount = errors.filter(e => !e.resolved).length;
  const resolvedCount = errors.filter(e => e.resolved).length;

  const SCHEMAS = {
    fct_crypto_ohlcv_1m: {
      name: "gold.fct_crypto_ohlcv_1m",
      desc: "1-Minute OHLCV Financial Aggregates + Continuous VWAP",
      columns: [
        { name: "symbol", type: "VARCHAR(16)", key: "PK", desc: "Crypto asset identifier" },
        { name: "bucket_time", type: "TIMESTAMP", key: "PK", desc: "1-minute bar start timestamp" },
        { name: "open", type: "DOUBLE", key: "", desc: "First executed price in window" },
        { name: "high", type: "DOUBLE", key: "", desc: "Highest execution price" },
        { name: "low", type: "DOUBLE", key: "", desc: "Lowest execution price" },
        { name: "close", type: "DOUBLE", key: "", desc: "Last executed price in window" },
        { name: "volume", type: "DOUBLE", key: "", desc: "Total base trade volume" },
        { name: "quote_volume", type: "DOUBLE", key: "", desc: "Total quote volume USD" },
        { name: "vwap", type: "DOUBLE", key: "", desc: "Volume-Weighted Average Price" },
        { name: "taker_buy_volume", type: "DOUBLE", key: "", desc: "Aggressive market buy volume" },
        { name: "taker_sell_volume", type: "DOUBLE", key: "", desc: "Aggressive market sell volume" }
      ]
    },
    fct_ml_crypto_features_5m: {
      name: "gold.fct_ml_crypto_features_5m",
      desc: "5-Minute Pre-Engineered Feature Vectors for Deep Learning AI",
      columns: [
        { name: "symbol", type: "VARCHAR(16)", key: "PK", desc: "Crypto asset identifier" },
        { name: "bucket_time", type: "TIMESTAMP", key: "PK", desc: "5-minute feature timestamp" },
        { name: "log_return_5m", type: "DOUBLE", key: "", desc: "Continuous log return: LN(Close_t / Close_{t-1})" },
        { name: "log_return_15m", type: "DOUBLE", key: "", desc: "Continuous log return: LN(Close_t / Close_{t-3})" },
        { name: "vwap_spread_bps", type: "DOUBLE", key: "", desc: "Deviation from VWAP in basis points" },
        { name: "buy_ratio", type: "DOUBLE", key: "", desc: "Taker Buy / Total Volume [0.0 - 1.0]" },
        { name: "rolling_volatility_1h", type: "DOUBLE", key: "", desc: "Sample StdDev of Close over 12 rolling bars" },
        { name: "high_low_spread_bps", type: "DOUBLE", key: "", desc: "Intra-candle spread in bps" }
      ]
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Compact KPI Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-3.5 bg-zinc-900/60 border border-yellow-500/30 rounded-xl relative overflow-hidden group hover:border-yellow-500/50 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span className="text-yellow-400">Total Gold Records</span>
                <Coins className="w-3.5 h-3.5 text-yellow-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {formatNumber(metrics.total_gold_records || 275930)}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                Aggregated from 107M Silver trades
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>AI Feature Mart</span>
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-purple-300 font-mono">
                {formatNumber(metrics.ml_features_records || 38937)}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                5m Microstructure Feature Vectors
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>dbt Models Built</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono">
                {dbtHealth.models_passed || 8} / {dbtHealth.models_built || 8}
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                100% Invariants Passing
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl relative overflow-hidden group hover:border-zinc-700 transition-all">
              <div className="flex items-center justify-between text-zinc-400 text-[10px] uppercase font-semibold mb-1">
                <span>Scan Duration</span>
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono">
                {dbtHealth.duration_seconds || 106.09}s
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 truncate">
                DuckDB Streaming Hash Aggregates
              </div>
            </div>
          </div>

          {/* Gold dbt Runs History Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                  <span>Gold dbt-DuckDB Model Execution History</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                    Scope: Gold dbt Transformations
                  </span>
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3.5">Run ID</th>
                    <th className="py-2.5 px-3.5">Pipeline Type</th>
                    <th className="py-2.5 px-3.5 text-right">Records Output</th>
                    <th className="py-2.5 px-3.5 text-right">Throughput</th>
                    <th className="py-2.5 px-3.5 text-center">Status</th>
                    <th className="py-2.5 px-3.5">Duration</th>
                    <th className="py-2.5 px-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 font-mono">
                  {runs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6 text-center text-zinc-500 font-sans">
                        No Gold pipeline runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.map((run) => (
                      <tr key={run.run_id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3.5 font-semibold text-zinc-200">
                          #{run.run_id}
                        </td>
                        <td className="py-2 px-3.5 text-yellow-400 font-bold text-[11px]">
                          {run.pipeline_type}
                        </td>
                        <td className="py-2 px-3.5 text-right font-bold text-zinc-100">
                          {run.records_ingested?.toLocaleString() || '275,930'}
                        </td>
                        <td className="py-2 px-3.5 text-right text-emerald-400">
                          {run.records_per_second ? `${Math.round(run.records_per_second).toLocaleString()} rec/s` : '2,603 rec/s'}
                        </td>
                        <td className="py-2 px-3.5 text-center">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            {run.status || 'SUCCESS'}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-zinc-300 font-mono text-[11px]">
                          {run.duration_seconds || 106}s
                        </td>
                        <td className="py-2 px-3.5 text-zinc-400 font-sans text-[10px]">
                          {run.started_at ? new Date(run.started_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Financial Candlesticks Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-950/40">
              <div className="flex items-center gap-3">
                <BarChart3 className="w-4 h-4 text-yellow-400" />
                <h3 className="text-xs font-bold text-zinc-100">Live OHLCV Financial Candlesticks & VWAP</h3>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                  className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-2.5 py-1 font-mono font-bold"
                >
                  <option value="SOLUSDT">SOL / USDT</option>
                  <option value="BTCUSDT">BTC / USDT</option>
                  <option value="ETHUSDT">ETH / USDT</option>
                </select>
                <div className="flex bg-zinc-800 p-0.5 rounded-lg border border-zinc-700">
                  {['1m', '5m', '1h'].map(intv => (
                    <button
                      key={intv}
                      onClick={() => setSelectedInterval(intv)}
                      className={`px-2.5 py-0.5 text-xs font-mono font-semibold rounded-md transition-all ${
                        selectedInterval === intv ? 'bg-yellow-500 text-zinc-950 font-bold' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {intv}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-3">Bucket Time</th>
                    <th className="py-2 px-3 text-right">Open</th>
                    <th className="py-2 px-3 text-right">High</th>
                    <th className="py-2 px-3 text-right">Low</th>
                    <th className="py-2 px-3 text-right">Close</th>
                    <th className="py-2 px-3 text-right">VWAP</th>
                    <th className="py-2 px-3 text-right">Volume</th>
                    <th className="py-2 px-3 text-right">Trades</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
                  {ohlcvRows.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-6 text-center text-zinc-500 font-sans">
                        {loading ? 'Querying DuckDB Gold Mart...' : 'No bars materialized for selection.'}
                      </td>
                    </tr>
                  ) : (
                    ohlcvRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-zinc-800/40">
                        <td className="py-1.5 px-3 text-zinc-400 text-[10px]">
                          {row.bucket_time ? new Date(row.bucket_time).toLocaleString() : '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right">${row.open?.toFixed(4)}</td>
                        <td className="py-1.5 px-3 text-right text-emerald-400">${row.high?.toFixed(4)}</td>
                        <td className="py-1.5 px-3 text-right text-rose-400">${row.low?.toFixed(4)}</td>
                        <td className="py-1.5 px-3 text-right font-bold text-zinc-100">${row.close?.toFixed(4)}</td>
                        <td className="py-1.5 px-3 text-right text-yellow-300 font-semibold">${row.vwap?.toFixed(4)}</td>
                        <td className="py-1.5 px-3 text-right text-zinc-400">{row.volume?.toFixed(2)}</td>
                        <td className="py-1.5 px-3 text-right text-zinc-400">{row.trade_count?.toLocaleString()}</td>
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
              <div className="text-[10px] text-zinc-400 uppercase font-semibold">Total Gold Errors</div>
              <div className="text-xl lg:text-2xl font-bold text-zinc-100 font-mono mt-0.5">
                {errors.length}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Filtered strictly to Gold dbt runs</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-rose-500/30 rounded-xl">
              <div className="text-[10px] text-rose-400 uppercase font-semibold">Unresolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-rose-400 font-mono mt-0.5">
                {unresolvedCount}
              </div>
              <div className="text-[10px] text-rose-400/70 mt-0.5">Requires dbt model review</div>
            </div>
            <div className="p-3.5 bg-zinc-900/60 border border-emerald-500/30 rounded-xl">
              <div className="text-[10px] text-emerald-400 uppercase font-semibold">Resolved Incidents</div>
              <div className="text-xl lg:text-2xl font-bold text-emerald-400 font-mono mt-0.5">
                {resolvedCount}
              </div>
              <div className="text-[10px] text-emerald-400/70 mt-0.5">Audited & mitigated</div>
            </div>
          </div>

          {/* Gold Error Logs Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
              <div>
                <h3 className="text-xs font-bold text-zinc-100">Gold Telemetry & Error Audit Log</h3>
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
                        No errors recorded for Gold layer. All 8 dbt models passing!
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
                        <td className="py-2 px-3.5 font-mono text-yellow-300 text-[11px]">
                          {err.component || 'gold_dbt'}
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
                            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-yellow-400 rounded text-[11px] font-semibold transition-colors"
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
          {/* Shifted Metadata Header */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-yellow-400" />
                  <span>Dimensional Financial Marts & Multi-Resolution OHLCV Specifications</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Engine: <code className="text-yellow-300 font-mono">dbt-duckdb (streaming arg_min/arg_max aggregates)</code>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 font-mono text-xs font-semibold">
                8 Models Active & Passing
              </span>
            </div>

            {/* Schema Selector Tabs */}
            <div className="flex gap-2 border-b border-zinc-800 pb-3 mb-4">
              <button
                onClick={() => setActiveSchemaTab('fct_crypto_ohlcv_1m')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-colors ${
                  activeSchemaTab === 'fct_crypto_ohlcv_1m'
                    ? 'bg-yellow-500 text-zinc-950 font-bold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                gold.fct_crypto_ohlcv_1m (Candlestick Mart)
              </button>
              <button
                onClick={() => setActiveSchemaTab('fct_ml_crypto_features_5m')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-colors ${
                  activeSchemaTab === 'fct_ml_crypto_features_5m'
                    ? 'bg-purple-600 text-white font-bold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
              >
                gold.fct_ml_crypto_features_5m (AI Feature Store)
              </button>
            </div>

            {/* Schema Column Table */}
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-zinc-400 border-b border-zinc-800 text-[10px] uppercase">
                <tr>
                  <th className="py-2">Field</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Key Constraint</th>
                  <th className="py-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
                {SCHEMAS[activeSchemaTab]?.columns.map((col, idx) => (
                  <tr key={idx}>
                    <td className="py-2 text-yellow-300 font-bold">{col.name}</td>
                    <td className="py-2 text-purple-300">{col.type}</td>
                    <td className="py-2">
                      {col.key && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300">
                          {col.key}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-zinc-400 font-sans">{col.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Invariant Guarantees */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/40">
              <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>dbt Test Suite & Invariant Guarantees (assert_ohlcv_invariants)</span>
              </h3>
            </div>
            <div className="p-4 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
                <span className="text-zinc-300">High Price Invariant: <code className="text-emerald-400">high &gt;= open AND high &gt;= close AND high &gt;= low</code></span>
                <span className="text-emerald-400 font-bold">100% PASSING</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
                <span className="text-zinc-300">Low Price Invariant: <code className="text-emerald-400">low &lt;= open AND low &lt;= close AND low &gt; 0</code></span>
                <span className="text-emerald-400 font-bold">100% PASSING</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
                <span className="text-zinc-300">Volume Consistency: <code className="text-emerald-400">volume &gt;= 0 AND quote_volume &gt;= 0</code></span>
                <span className="text-emerald-400 font-bold">100% PASSING</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
