import React, { useState, useEffect } from 'react';
import {
  Database,
  Layers,
  Coins,
  Cpu,
  Radio,
  ArrowRight,
  GitBranch,
  Terminal,
  Sliders,
  Code2,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Clock
} from 'lucide-react';
import { formatISTTimeOnly } from '../utils/time';

export default function OverviewView({
  bronzeSummary,
  silverData,
  goldData,
  aiData,
  statsByLayer,
  onNavigate
}) {
  const [speed, setSpeed] = useState({});
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    let active = true;
    const fetchPulse = async () => {
      try {
        const res = await fetch('/api/observability/live-logs?source=webapp&limit=10');
        if (res.ok && active) {
          const json = await res.json();
          setSpeed(json.speed_layer || {});
          setLastUpdated(new Date());
        }
      } catch {
        // ignore transient network errors
      }
    };
    fetchPulse();
    const timer = setInterval(fetchPulse, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const totalUnresolvedErrors = Object.values(statsByLayer || {}).reduce(
    (acc, s) => acc + (s?.unresolved_errors || 0),
    0
  );

  const bronzeRecords = bronzeSummary?.total_records ?? 0;
  const silverRecords = silverData?.total_records ?? silverData?.row_count ?? 0;
  const goldBars = goldData?.total_1m_bars ?? goldData?.total_bars ?? 0;
  const championModel = aiData?.active_champion || 'Not Trained';
  const prices = speed?.latest_prices || {};

  const pipelineCards = [
    {
      id: 'bronze',
      title: '1. Bronze Raw Lake',
      subtitle: 'Coinbase Hot + Cold Parquet/Delta',
      metric: `${Number(bronzeRecords).toLocaleString()} rows`,
      status: bronzeSummary?.status || 'READY',
      errors: statsByLayer?.bronze?.unresolved_errors || 0,
      color: 'border-amber-500/40 bg-amber-500/5 hover:border-amber-400',
      iconColor: 'text-amber-400',
      icon: Database
    },
    {
      id: 'silver',
      title: '2. Silver Enriched',
      subtitle: 'Spark Deduplicated Trades',
      metric: `${Number(silverRecords).toLocaleString()} rows`,
      status: silverData?.status || 'READY',
      errors: statsByLayer?.silver?.unresolved_errors || 0,
      color: 'border-slate-400/40 bg-slate-500/5 hover:border-slate-300',
      iconColor: 'text-slate-300',
      icon: Layers
    },
    {
      id: 'gold',
      title: '3. Gold Marts (DuckDB)',
      subtitle: '1m / 5m / 1h OHLCV & VWAP',
      metric: `${Number(goldBars).toLocaleString()} bars`,
      status: goldData?.status || 'LIVE',
      errors: statsByLayer?.gold?.unresolved_errors || 0,
      color: 'border-yellow-400/40 bg-yellow-500/5 hover:border-yellow-300',
      iconColor: 'text-yellow-400',
      icon: Coins
    },
    {
      id: 'ai',
      title: '4. AI Engine',
      subtitle: 'BiLSTM Vol + XGBoost Direction',
      metric: championModel,
      status: aiData?.status || 'READY',
      errors: statsByLayer?.ai?.unresolved_errors || 0,
      color: 'border-purple-500/40 bg-purple-500/5 hover:border-purple-400',
      iconColor: 'text-purple-400',
      icon: Cpu
    }
  ];

  const quickActions = [
    {
      id: 'orchestration',
      sub: 'dag',
      label: 'Run Pipeline / Cold Path',
      desc: 'Trigger Bronze ingestion, Spark ETL, or dbt marts',
      icon: GitBranch,
      color: 'text-orange-400 border-orange-500/30 bg-orange-500/10'
    },
    {
      id: 'admin_terminal',
      sub: 'default',
      label: 'Live Telemetry Terminal',
      desc: 'Stream AWS de-worker CloudWatch & backend logs',
      icon: Terminal,
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
    },
    {
      id: 'admin_ai_studio',
      sub: 'default',
      label: 'AI Testing Studio',
      desc: 'Stress-test BiLSTM & XGBoost with presets',
      icon: Sliders,
      color: 'text-pink-400 border-pink-500/30 bg-pink-500/10'
    },
    {
      id: 'admin_sql',
      sub: 'default',
      label: 'SQL & dbt Runner',
      desc: 'Query live DuckDB Gold marts directly',
      icon: Code2,
      color: 'text-amber-400 border-amber-500/30 bg-amber-500/10'
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner */}
      <div className="p-5 bg-gradient-to-r from-zinc-900 via-zinc-900 to-amber-950/20 border border-zinc-800 rounded-xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-amber-400 uppercase tracking-wider">
            <Activity className="w-3.5 h-3.5" />
            <span>Unified Lakehouse Command Center</span>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 mt-1">
            End-to-End Platform Health & Data Flow
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Monitor live WebSocket ticks, Medallion layer counts, active AI champion models, and jump straight to any operational console.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono flex items-center gap-2 text-zinc-300">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>{formatISTTimeOnly(lastUpdated)}</span>
          </div>
          <div
            className={`px-3 py-2 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 ${
              totalUnresolvedErrors > 0
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {totalUnresolvedErrors > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>
              {totalUnresolvedErrors > 0
                ? `${totalUnresolvedErrors} Active Errors`
                : 'All Systems Nominal'}
            </span>
          </div>
        </div>
      </div>

      {/* Live Lambda Speed Layer Strip */}
      <div className="p-4 bg-zinc-900/60 border border-emerald-500/30 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <Radio className={`w-5 h-5 ${speed.speed_active ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'}`} />
          </div>
          <div>
            <div className="text-xs font-bold text-zinc-100 flex items-center gap-2">
              <span>Lambda Speed Layer (Real-Time Stream)</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                  speed.speed_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {speed.speed_active ? 'LIVE' : 'STANDBY'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
              Ticks Buffered: <span className="text-zinc-200">{(speed.total_ticks_ingested || 0).toLocaleString()}</span> ·
              S3 Hot Flushes: <span className="text-zinc-200">{speed.s3_hot_flushes || 0}</span> ·
              Lag: <span className="text-zinc-200">{speed.lag_ms !== null && speed.lag_ms !== undefined ? `${speed.lag_ms} ms` : '—'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
          {['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map(sym => (
            <div key={sym} className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center gap-2">
              <span className="text-zinc-400">{sym}</span>
              <span className="text-amber-300 font-bold">
                {prices[sym] ? `$${Number(prices[sym]).toLocaleString()}` : '—'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Medallion Data Flow Cards */}
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
          Medallion Architecture Pipeline (Click any layer to inspect)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {pipelineCards.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => onNavigate(card.id, 'telemetry')}
                className={`p-4 rounded-xl border text-left transition-all group ${card.color}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="text-sm font-bold text-zinc-100">{card.title}</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">{card.subtitle}</div>
                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                  <span className="text-sm font-mono font-bold text-zinc-100">{card.metric}</span>
                  {card.errors > 0 ? (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      {card.errors} err
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                      {card.status}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
          Quick Operational Consoles
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {quickActions.map(act => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                onClick={() => onNavigate(act.id, act.sub)}
                className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-600 text-left transition-all group"
              >
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center mb-3 ${act.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="text-xs font-bold text-zinc-100 group-hover:text-white flex items-center justify-between">
                  <span>{act.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200" />
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{act.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
