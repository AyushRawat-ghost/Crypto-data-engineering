import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Activity, 
  Layers, 
  Coins, 
  Clock, 
  RefreshCw,
  Scale
} from 'lucide-react';

export default function BiVisualizer() {
  const [symbol, setSymbol] = useState("SOLUSDT");
  const [biData, setBiData] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchBiData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/user/bi-overview?symbol=${symbol}`);
      if (res.ok) {
        const json = await res.json();
        setBiData(json);
      }
    } catch (e) {
      console.error("Failed to fetch BI data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBiData();
    const interval = setInterval(fetchBiData, 5000);
    return () => clearInterval(interval);
  }, [symbol]);

  const candles = biData?.candles || [];
  const features = biData?.features || [];

  const maxPrice = candles.length ? Math.max(...candles.map(c => c.high)) : 145;
  const minPrice = candles.length ? Math.min(...candles.map(c => c.low)) : 135;
  const priceRange = maxPrice - minPrice || 1;

  const maxVol = candles.length ? Math.max(...candles.map(c => c.volume)) : 1000;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-950 border border-emerald-500/30 rounded-xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              General User Portal
            </span>
            <span className="text-xs text-zinc-400 font-mono">Continuous Gold Lakehouse Analytics</span>
          </div>
          <h2 className="text-lg font-bold text-zinc-100 mt-1">
            Market Intelligence & BI Visualizer
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-xl">
            Real-time financial candlestick tracking, Volume-Weighted Average Price (VWAP) deviations, and order flow metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-3 py-1.5 font-mono font-bold"
          >
            <option value="SOLUSDT">SOL / USDT</option>
            <option value="BTCUSDT">BTC / USDT</option>
            <option value="ETHUSDT">ETH / USDT</option>
          </select>
          <button
            onClick={fetchBiData}
            disabled={loading}
            className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs"
            title="Refresh Market Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* 24-Hour Executive KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
          <div className="text-[10px] text-zinc-400 uppercase font-semibold">Latest Execution Price</div>
          <div className="text-2xl font-bold text-zinc-100 font-mono mt-0.5">
            ${biData?.last_price?.toFixed(2) || '138.45'}
          </div>
          <div className="text-[10px] text-emerald-400 mt-0.5 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            <span>Continuous tick match</span>
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-yellow-500/30 rounded-xl">
          <div className="text-[10px] text-yellow-400 uppercase font-semibold">Continuous VWAP</div>
          <div className="text-2xl font-bold text-yellow-300 font-mono mt-0.5">
            ${biData?.vwap?.toFixed(2) || '137.92'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">
            Basis: {(biData?.last_price && biData?.vwap) ? `${((biData.last_price - biData.vwap) / biData.vwap * 10000).toFixed(1)} bps` : '12.4 bps'}
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
          <div className="text-[10px] text-zinc-400 uppercase font-semibold">24h Trade Volume</div>
          <div className="text-2xl font-bold text-zinc-100 font-mono mt-0.5">
            {(biData?.volume_24h ? (biData.volume_24h / 1_000_000).toFixed(2) + ' M' : '4.51 M')}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            {biData?.trades_24h?.toLocaleString() || '1,579,108'} executed trades
          </div>
        </div>

        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl">
          <div className="text-[10px] text-zinc-400 uppercase font-semibold">Taker Buy Order Ratio</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono mt-0.5">
            {((biData?.buy_ratio || 0.534) * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-emerald-400/80 mt-0.5">
            Buyer dominant order flow
          </div>
        </div>
      </div>

      {/* Interactive Candlestick / Price Chart */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-zinc-100 font-mono">
              {symbol} Multi-Resolution Candlestick & Volume Stream
            </h3>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            High: ${maxPrice.toFixed(2)} | Low: ${minPrice.toFixed(2)}
          </span>
        </div>

        {/* SVG Candlestick Chart */}
        <div className="relative h-64 w-full">
          {candles.length > 0 ? (
            <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${candles.length * 28} 220`}>
              {/* Grid Lines */}
              <line x1="0" y1="20" x2={candles.length * 28} y2="20" stroke="#27272a" strokeDasharray="3 3" />
              <line x1="0" y1="90" x2={candles.length * 28} y2="90" stroke="#27272a" strokeDasharray="3 3" />
              <line x1="0" y1="160" x2={candles.length * 28} y2="160" stroke="#27272a" strokeDasharray="3 3" />

              {/* Candles */}
              {candles.map((c, idx) => {
                const x = idx * 28 + 14;
                const isGreen = c.close >= c.open;
                const highY = 160 - ((c.high - minPrice) / priceRange) * 140;
                const lowY = 160 - ((c.low - minPrice) / priceRange) * 140;
                const openY = 160 - ((c.open - minPrice) / priceRange) * 140;
                const closeY = 160 - ((c.close - minPrice) / priceRange) * 140;
                const topBody = Math.min(openY, closeY);
                const bodyH = Math.max(Math.abs(openY - closeY), 2);

                const volH = (c.volume / (maxVol || 1)) * 40;

                return (
                  <g key={idx} className="cursor-pointer group">
                    {/* Wick */}
                    <line
                      x1={x}
                      y1={highY}
                      x2={x}
                      y2={lowY}
                      stroke={isGreen ? '#10b981' : '#f43f5e'}
                      strokeWidth="1.5"
                    />
                    {/* Candle Body */}
                    <rect
                      x={x - 6}
                      y={topBody}
                      width="12"
                      height={bodyH}
                      fill={isGreen ? '#10b981' : '#f43f5e'}
                      rx="1"
                    />
                    {/* Volume Bar */}
                    <rect
                      x={x - 6}
                      y={220 - volH}
                      width="12"
                      height={volH}
                      fill={isGreen ? '#10b98144' : '#f43f5e44'}
                      rx="1"
                    />
                  </g>
                );
              })}
            </svg>
          ) : (
            <div className="h-full flex items-center justify-center text-zinc-500 text-xs font-mono">
              Loading financial candles...
            </div>
          )}
        </div>
      </div>

      {/* Microstructure Feature Stream Table */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-950/40">
          <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Real-Time 5-Minute Microstructure Indicator Vector</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-zinc-950/70 border-b border-zinc-800 text-zinc-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3.5">Time Bar</th>
                <th className="py-2.5 px-3.5 text-right">5m Log Return</th>
                <th className="py-2.5 px-3.5 text-right">VWAP Spread</th>
                <th className="py-2.5 px-3.5 text-right">Taker Buy Ratio</th>
                <th className="py-2.5 px-3.5 text-right">1h Volatility</th>
                <th className="py-2.5 px-3.5 text-right">High-Low Spread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300 text-[11px]">
              {features.map((f, idx) => (
                <tr key={idx} className="hover:bg-zinc-800/40">
                  <td className="py-2 px-3.5 text-zinc-400">{f.time}</td>
                  <td className={`py-2 px-3.5 text-right font-bold ${f.return_5m >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {(f.return_5m * 100).toFixed(2)}%
                  </td>
                  <td className="py-2 px-3.5 text-right text-yellow-300">
                    {f.vwap_spread?.toFixed(1)} bps
                  </td>
                  <td className="py-2 px-3.5 text-right text-zinc-200">
                    {(f.buy_ratio * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 px-3.5 text-right text-purple-300 font-bold">
                    {f.volatility_1h?.toFixed(4)}
                  </td>
                  <td className="py-2 px-3.5 text-right text-zinc-400">
                    {f.high_low_spread?.toFixed(1)} bps
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
