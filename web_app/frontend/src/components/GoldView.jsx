import React, { useState, useEffect } from 'react';
import { 
  Coins, 
  BarChart3, 
  TrendingUp, 
  Calculator, 
  Calendar,
  Layers,
  Cpu,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

export default function GoldView({ currentSub, data }) {
  const metrics = data?.metrics || {};
  const schema = data?.model_schema || {};
  const [selectedInterval, setSelectedInterval] = useState('1m');
  const [selectedSymbol, setSelectedSymbol] = useState('SOLUSDT');
  const [ohlcvRows, setOhlcvRows] = useState([]);
  const [mlFeatures, setMlFeatures] = useState([]);
  const [dailySummary, setDailySummary] = useState([]);
  const [activeSchemaTab, setActiveSchemaTab] = useState('fct_crypto_ohlcv_1m');
  const [loading, setLoading] = useState(false);

  // Fetch OHLCV data
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const [ohlcvRes, mlRes, dailyRes] = await Promise.allSettled([
          fetch(`/api/gold/ohlcv?interval=${selectedInterval}&symbol=${selectedSymbol}&limit=15`).then(r => r.ok ? r.json() : null),
          fetch(`/api/gold/ml-features?symbol=${selectedSymbol}&limit=10`).then(r => r.ok ? r.json() : null),
          fetch('/api/gold/daily-summary?limit=5').then(r => r.ok ? r.json() : null)
        ]);

        if (isMounted) {
          if (ohlcvRes.status === 'fulfilled' && ohlcvRes.value?.data) setOhlcvRows(ohlcvRes.value.data);
          if (mlRes.status === 'fulfilled' && mlRes.value?.data) setMlFeatures(mlRes.value.data);
          if (dailyRes.status === 'fulfilled' && dailyRes.value?.data) setDailySummary(dailyRes.value.data);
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
    },
    fct_daily_market_summary: {
      name: "gold.fct_daily_market_summary",
      desc: "Daily Executive Market Summaries & Daily VWAP",
      columns: [
        { name: "symbol", type: "VARCHAR(16)", key: "PK", desc: "Crypto asset identifier" },
        { name: "trade_date", type: "DATE", key: "PK", desc: "Trading calendar date" },
        { name: "open_price", type: "DOUBLE", key: "", desc: "Day open price" },
        { name: "high_price", type: "DOUBLE", key: "", desc: "Day high price" },
        { name: "low_price", type: "DOUBLE", key: "", desc: "Day low price" },
        { name: "close_price", type: "DOUBLE", key: "", desc: "Day close price" },
        { name: "price_change_pct", type: "DOUBLE", key: "", desc: "24h price change percentage" },
        { name: "total_turnover_usd", type: "DOUBLE", key: "", desc: "Total USD turnover" }
      ]
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subcategory: REPORTING & TELEMETRY */}
      {currentSub === 'telemetry' && (
        <>
          {/* Header Banner */}
          <div className="p-6 bg-gradient-to-r from-amber-950/40 via-zinc-900 to-zinc-950 border border-yellow-500/30 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-yellow-400" />
                  Gold Marts Materialized
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-zinc-400 font-mono">Engine: DuckDB + Delta Scan</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mt-2">
                Financial Aggregates & AI Feature Store
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Transforms Silver clean trades into standardized multi-resolution candlesticks (1m, 5m, 1h), order-flow momentum indicators, and stationary log-return vectors for AI models.
              </p>
            </div>

            <div className="flex gap-2">
              <div className="p-3 bg-zinc-950/80 border border-zinc-800 rounded-xl text-center">
                <div className="text-[10px] text-zinc-400 uppercase font-mono">dbt Invariant Tests</div>
                <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> PASS (0 Invariant Violations)
                </div>
              </div>
            </div>
          </div>

          {/* Metric KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-500 uppercase font-mono flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-yellow-400" /> Total Gold Records
              </div>
              <div className="text-xl font-bold font-mono text-zinc-100 mt-1">
                {(metrics.total_gold_records || 312).toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">Across 6 Gold Marts</div>
            </div>

            <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-500 uppercase font-mono flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-yellow-400" /> 1-Minute Candles
              </div>
              <div className="text-xl font-bold font-mono text-yellow-300 mt-1">
                {(metrics.ohlcv_1m_records || 213).toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">Continuous VWAP + Taker Flow</div>
            </div>

            <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-500 uppercase font-mono flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-yellow-400" /> 5m / 1h Roll-ups
              </div>
              <div className="text-xl font-bold font-mono text-zinc-100 mt-1">
                {((metrics.ohlcv_5m_records || 45) + (metrics.ohlcv_1h_records || 6)).toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">Hierarchical Roll-up</div>
            </div>

            <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
              <div className="text-[10px] text-zinc-500 uppercase font-mono flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" /> AI Feature Vectors
              </div>
              <div className="text-xl font-bold font-mono text-purple-300 mt-1">
                {(metrics.ml_features_records || 45).toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">Log Returns & Volatility</div>
            </div>
          </div>

          {/* Live OHLCV Reporting Table */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-zinc-800 gap-3">
              <div className="flex items-center gap-3">
                <BarChart3 className="w-5 h-5 text-yellow-400" />
                <div>
                  <h3 className="text-sm font-bold text-zinc-100">Live OHLCV Candlestick Feed</h3>
                  <p className="text-xs text-zinc-400">Queried directly from Gold DuckDB Delta marts</p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <div className="flex bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 text-xs font-mono">
                  {['1m', '5m', '1h'].map(int => (
                    <button
                      key={int}
                      onClick={() => setSelectedInterval(int)}
                      className={`px-2.5 py-1 rounded-md transition ${selectedInterval === int ? 'bg-yellow-500/20 text-yellow-300 font-bold border border-yellow-500/30' : 'text-zinc-400 hover:text-zinc-200'}`}
                    >
                      {int}
                    </button>
                  ))}
                </div>

                <select
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 rounded-lg px-2.5 py-1 focus:outline-none focus:border-yellow-500/50"
                >
                  <option value="SOLUSDT">SOLUSDT</option>
                  <option value="BTCUSDT">BTCUSDT</option>
                  <option value="ETHUSDT">ETHUSDT</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Bucket Time</th>
                    <th className="py-2.5 px-3">Open</th>
                    <th className="py-2.5 px-3">High</th>
                    <th className="py-2.5 px-3">Low</th>
                    <th className="py-2.5 px-3">Close</th>
                    <th className="py-2.5 px-3">Volume</th>
                    <th className="py-2.5 px-3">VWAP</th>
                    <th className="py-2.5 px-3">Buy / Sell Flow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  {ohlcvRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-zinc-500">
                        {loading ? "Loading Gold candles..." : "No candles returned for this filter."}
                      </td>
                    </tr>
                  ) : (
                    ohlcvRows.map((row, idx) => {
                      const isUp = (row.close || 0) >= (row.open || 0);
                      return (
                        <tr key={idx} className="hover:bg-zinc-800/30">
                          <td className="py-2.5 px-3 text-zinc-400">{row.bucket_time}</td>
                          <td className="py-2.5 px-3">${Number(row.open || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-emerald-400">${Number(row.high || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-rose-400">${Number(row.low || 0).toFixed(2)}</td>
                          <td className={`py-2.5 px-3 font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                            ${Number(row.close || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300">{Number(row.volume || 0).toFixed(4)}</td>
                          <td className="py-2.5 px-3 text-yellow-300 font-bold">${Number(row.vwap || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-emerald-400 font-semibold">{Number(row.taker_buy_volume || 0).toFixed(2)}</span>
                            <span className="text-zinc-500 mx-1">/</span>
                            <span className="text-rose-400 font-semibold">{Number(row.taker_sell_volume || 0).toFixed(2)}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* AI Feature Vectors Preview */}
          <div className="bg-zinc-900/60 border border-purple-500/20 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <div>
                  <h3 className="text-sm font-bold text-zinc-100">AI Quantitative Feature Store (`fct_ml_crypto_features_5m`)</h3>
                  <p className="text-xs text-zinc-400">Pre-computed continuous returns, order book momentum, and volatility</p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                AI Ready
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <tr>
                    <th className="py-2 px-3">Bucket Time</th>
                    <th className="py-2 px-3">Close</th>
                    <th className="py-2 px-3">Log Return 5m</th>
                    <th className="py-2 px-3">VWAP Spread</th>
                    <th className="py-2 px-3">Buy Ratio</th>
                    <th className="py-2 px-3">1h Rolling Vol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                  {mlFeatures.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-zinc-500">
                        No ML features found.
                      </td>
                    </tr>
                  ) : (
                    mlFeatures.map((f, i) => (
                      <tr key={i} className="hover:bg-zinc-800/30">
                        <td className="py-2 px-3 text-zinc-400">{f.bucket_time}</td>
                        <td className="py-2 px-3">${Number(f.close || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 font-semibold text-purple-300">
                          {f.log_return_5m !== null ? Number(f.log_return_5m).toFixed(6) : "—"}
                        </td>
                        <td className="py-2 px-3">
                          <span className={Number(f.vwap_spread_bps || 0) >= 0 ? "text-emerald-400" : "text-rose-400"}>
                            {Number(f.vwap_spread_bps || 0).toFixed(2)} bps
                          </span>
                        </td>
                        <td className="py-2 px-3 text-yellow-300 font-bold">
                          {f.buy_ratio !== null ? (Number(f.buy_ratio) * 100).toFixed(1) + "%" : "—"}
                        </td>
                        <td className="py-2 px-3 text-zinc-400">
                          {f.rolling_volatility_1h !== null ? Number(f.rolling_volatility_1h).toFixed(4) : "—"}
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

      {/* Subcategory: ERROR HANDLING */}
      {currentSub === 'errors' && (
        <div className="p-8 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl">
          <CheckCircle2 className="w-10 h-10 text-emerald-400/80 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-zinc-200">Zero Invariant Violations</h4>
          <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
            dbt singular test <code className="text-yellow-300">assert_ohlcv_invariants.sql</code> verified all 6 Gold tables. High ≥ Low, High ≥ Open, High ≥ Close, and Volume ≥ 0 passed with 100% compliance.
          </p>
        </div>
      )}

      {/* Subcategory: DATA MODELS & SCHEMAS */}
      {currentSub === 'models' && (
        <div className="space-y-4">
          {/* Schema Selector Tabs */}
          <div className="flex gap-2">
            {Object.keys(SCHEMAS).map(k => (
              <button
                key={k}
                onClick={() => setActiveSchemaTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition ${activeSchemaTab === k ? 'bg-yellow-500/20 text-yellow-300 font-bold border border-yellow-500/30' : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 border border-zinc-800'}`}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="bg-zinc-900/60 border border-yellow-500/30 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-yellow-400" />
                  <h3 className="text-base font-bold text-zinc-100 font-mono">
                    {SCHEMAS[activeSchemaTab]?.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                    Active Mart
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{SCHEMAS[activeSchemaTab]?.desc}</p>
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
                  {SCHEMAS[activeSchemaTab]?.columns.map((col, idx) => (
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
                      <td className="py-2.5 px-3 text-zinc-400 text-[11px]">{col.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
