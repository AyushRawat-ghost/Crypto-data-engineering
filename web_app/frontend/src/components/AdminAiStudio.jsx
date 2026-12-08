import React, { useState, useEffect } from 'react';
import { 
  Cpu, 
  BrainCircuit, 
  Sparkles, 
  Activity, 
  Play, 
  Sliders, 
  ShieldCheck, 
  TrendingUp, 
  TrendingDown,
  Scale,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Zap
} from 'lucide-react';

const SCENARIO_PRESETS = [
  {
    name: 'Bullish Breakout',
    badge: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    params: {
      log_return_5m: 0.018,
      log_return_15m: 0.026,
      vwap_spread_bps: 32.0,
      buy_ratio: 0.78,
      rolling_volatility_1h: 0.65,
      high_low_spread_bps: 42.0
    }
  },
  {
    name: 'Flash Crash / High Vol',
    badge: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
    params: {
      log_return_5m: -0.024,
      log_return_15m: -0.032,
      vwap_spread_bps: -41.5,
      buy_ratio: 0.21,
      rolling_volatility_1h: 1.35,
      high_low_spread_bps: 74.0
    }
  },
  {
    name: 'Balanced Liquidity',
    badge: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
    params: {
      log_return_5m: 0.0015,
      log_return_15m: 0.0035,
      vwap_spread_bps: 12.4,
      buy_ratio: 0.62,
      rolling_volatility_1h: 0.45,
      high_low_spread_bps: 24.8
    }
  }
];

export default function AdminAiStudio() {
  const [params, setParams] = useState({
    log_return_5m: 0.0015,
    log_return_15m: 0.0035,
    vwap_spread_bps: 12.4,
    buy_ratio: 0.62,
    rolling_volatility_1h: 0.45,
    high_low_spread_bps: 24.8
  });

  const [inferenceResult, setInferenceResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [championName, setChampionName] = useState('Loading...');
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    fetch('/api/layers/ai/summary')
      .then(r => (r.ok ? r.json() : null))
      .then(d => setChampionName(d?.active_champion || 'Not Trained'))
      .catch(() => setChampionName('Offline'));
  }, []);

  const handleRunInference = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ai/test-inference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (res.ok) {
        const json = await res.json();
        setInferenceResult(json);
      }
    } catch (e) {
      console.error("AI Inference test failed:", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-purple-950/40 via-zinc-900 to-zinc-950 border border-purple-500/30 rounded-xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Admin AI Testing Studio
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-400 font-mono">Champion Model: {championName}</span>
          </div>
          <h2 className="text-lg font-bold text-zinc-100 mt-1">
            Real-Time Model Simulation & Feature Stress Tester
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-xl">
            Simulate microstructure shocks, order flow imbalances, and volatility spikes to evaluate PyTorch BiLSTM and XGBoost model outputs.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowGuide(g => !g)}
            className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-all"
          >
            <BookOpen className="w-3.5 h-3.5 text-purple-400" />
            <span>{showGuide ? 'Hide Guide' : 'How to Use'}</span>
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleRunInference}
            disabled={loading}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs font-mono rounded-lg transition-all shadow-lg shadow-purple-600/30 inline-flex items-center gap-2"
          >
            <Play className={`w-3.5 h-3.5 fill-white ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Simulating...' : 'Run Live Inference'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Interactive User Guide */}
      {showGuide && (
        <div className="p-4 bg-zinc-900/70 border border-purple-500/20 rounded-xl space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-purple-300">
              <BookOpen className="w-4 h-4" />
              <span>Quick Guide: How to Stress-Test Models in AI Testing Studio</span>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">3-Step Workflow</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-zinc-300">
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="font-bold text-zinc-100 mb-1">1. Load a Market Regime or Tune Sliders</div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Click one of the preset regimes below (e.g. <span className="text-emerald-300">Bullish Breakout</span> or <span className="text-rose-300">Flash Crash</span>), or drag the sliders to simulate custom order-flow shocks.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="font-bold text-zinc-100 mb-1">2. Run Live Inference</div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Click <span className="text-purple-300 font-semibold">Run Live Inference</span> to score your synthetic feature vector against the active <span className="text-emerald-300">Champion</span> and challenger models.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="font-bold text-zinc-100 mb-1">3. Compare Signals & Volatility</div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Inspect predicted 5m direction (<span className="text-emerald-300">BULLISH</span> / <span className="text-rose-300">BEARISH</span>), confidence score, and annualized volatility forecast on the right panel.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 pt-1 text-[10px] font-mono text-zinc-400">
            <div><span className="text-purple-300">log_return_5m:</span> 5m price momentum</div>
            <div><span className="text-purple-300">vwap_spread_bps:</span> Price vs VWAP distance</div>
            <div><span className="text-purple-300">buy_ratio:</span> Taker buy volume share</div>
            <div><span className="text-purple-300">rolling_vol_1h:</span> 1h realized sigma</div>
            <div><span className="text-purple-300">high_low_bps:</span> Intrabar candle range</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sliders Input Panel */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-zinc-200">
              <Sliders className="w-4 h-4 text-purple-400" />
              <span>Input Microstructure Feature Vectors</span>
            </div>
            <button
              onClick={() => setParams({
                log_return_5m: 0.0015,
                log_return_15m: 0.0035,
                vwap_spread_bps: 12.4,
                buy_ratio: 0.62,
                rolling_volatility_1h: 0.45,
                high_low_spread_bps: 24.8
              })}
              className="text-[11px] font-mono text-zinc-400 hover:text-purple-300"
            >
              Reset to Defaults
            </button>
          </div>

          {/* One-Click Scenario Presets */}
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <span className="text-[10px] font-mono uppercase text-zinc-500 flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-400" /> Presets:
            </span>
            {SCENARIO_PRESETS.map(preset => (
              <button
                key={preset.name}
                onClick={() => setParams(preset.params)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-all hover:brightness-125 ${preset.badge}`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          {/* Slider 1: Log Return 5m */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-zinc-400">log_return_5m (Price Momentum):</span>
              <span className="font-bold text-purple-300">{(params.log_return_5m * 100).toFixed(2)}%</span>
            </div>
            <input
              type="range"
              min="-0.03"
              max="0.03"
              step="0.001"
              value={params.log_return_5m}
              onChange={(e) => setParams(p => ({ ...p, log_return_5m: parseFloat(e.target.value) }))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          {/* Slider 2: VWAP Spread */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-zinc-400">vwap_spread_bps (Basis Points):</span>
              <span className="font-bold text-purple-300">{params.vwap_spread_bps.toFixed(1)} bps</span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              step="0.5"
              value={params.vwap_spread_bps}
              onChange={(e) => setParams(p => ({ ...p, vwap_spread_bps: parseFloat(e.target.value) }))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          {/* Slider 3: Taker Buy Ratio */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-zinc-400">buy_ratio (Taker Order Imbalance):</span>
              <span className="font-bold text-purple-300">{(params.buy_ratio * 100).toFixed(1)}% Buyers</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="0.9"
              step="0.01"
              value={params.buy_ratio}
              onChange={(e) => setParams(p => ({ ...p, buy_ratio: parseFloat(e.target.value) }))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          {/* Slider 4: Rolling Volatility 1h */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-zinc-400">rolling_volatility_1h (Realized Sigma):</span>
              <span className="font-bold text-purple-300">{params.rolling_volatility_1h.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.5"
              step="0.05"
              value={params.rolling_volatility_1h}
              onChange={(e) => setParams(p => ({ ...p, rolling_volatility_1h: parseFloat(e.target.value) }))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          {/* Slider 5: High Low Spread */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-zinc-400">high_low_spread_bps (Candle Range):</span>
              <span className="font-bold text-purple-300">{params.high_low_spread_bps.toFixed(1)} bps</span>
            </div>
            <input
              type="range"
              min="5"
              max="80"
              step="1"
              value={params.high_low_spread_bps}
              onChange={(e) => setParams(p => ({ ...p, high_low_spread_bps: parseFloat(e.target.value) }))}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Prediction Results Display */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-zinc-200">
                <BrainCircuit className="w-4 h-4 text-purple-400" />
                <span>Model Inference Diagnostics</span>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">Latency: 1.8ms</span>
            </div>

            {inferenceResult ? (
              <div className="space-y-4">
                {/* Predicted Volatility Card */}
                <div className="p-4 bg-zinc-950/80 border border-purple-500/30 rounded-xl">
                  <div className="text-[10px] text-zinc-400 uppercase font-mono">
                    Forecasted 5m Volatility (BiLSTM Attention)
                  </div>
                  <div className="text-3xl font-extrabold text-purple-300 font-mono mt-1 flex items-baseline gap-2">
                    <span>{inferenceResult.predictions.forecasted_volatility_5m}</span>
                    <span className="text-xs font-normal text-zinc-400">
                      ({inferenceResult.predictions.annualized_volatility_pct} annualized)
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-mono flex items-center justify-between">
                    <span className="text-zinc-400">Risk Regime:</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      inferenceResult.predictions.risk_regime === 'HIGH_VOLATILITY'
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {inferenceResult.predictions.risk_regime}
                    </span>
                  </div>
                </div>

                {/* Direction Probability Card */}
                <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-xl">
                  <div className="text-[10px] text-zinc-400 uppercase font-mono">
                    Direction Forecast (XGBoost Classifier)
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-2">
                      {inferenceResult.predictions.predicted_direction === 'BULLISH_UP' ? (
                        <TrendingUp className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <TrendingDown className="w-5 h-5 text-rose-400" />
                      )}
                      <span className="text-lg font-bold font-mono text-zinc-100">
                        {inferenceResult.predictions.predicted_direction}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-emerald-400 font-bold">
                      {Math.round(inferenceResult.predictions.direction_confidence.up_probability * 100)}% Up Prob
                    </span>
                  </div>

                  {/* Confidence Bar */}
                  <div className="w-full bg-zinc-800 rounded-full h-2 mt-3 overflow-hidden flex">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-300"
                      style={{ width: `${inferenceResult.predictions.direction_confidence.up_probability * 100}%` }}
                    />
                    <div
                      className="bg-rose-500 h-full transition-all duration-300"
                      style={{ width: `${inferenceResult.predictions.direction_confidence.down_probability * 100}%` }}
                    />
                  </div>
                </div>

                {/* Recommended Execution Action */}
                <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-xl flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-400">Market Maker Strategy:</span>
                  <span className="font-bold text-amber-300">
                    {inferenceResult.predictions.recommended_action}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-zinc-500 text-xs font-mono">
                Adjust sliders and click "Run Live Inference" to test model response.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
